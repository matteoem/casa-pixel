"""Cut a generated sheet of creatures in two poses (or of objects), dark-glow or flat background.

    python tools/slice_pairs.py [--grabcut] <sheet> <per-row counts, e.g. 4,4,2> <out_dir> spec ...

A sheet with a transparent background is cut with its own alpha as the mask (the right one: it
keeps the outline). Only opaque sheets guess the mask from the colours:
--grabcut: the mask of slice_grabcut.py (dark glow that ate outlines and dark bodies).

Objects are found as in slice_glow.py (islands in reading order). Specs, one per object or pair:
    group/a,group/b@N   two cells, the two poses of one creature: ONE scale for both, so that the
                        larger of the two is N game pixels on its longest side (the poses stay
                        the same size even when one lifts a leg)
    group/name@N        one cell, N px on its longest side
    group/name:W        one cell, exactly W px wide (furniture that must fill its tiles)
    group/name:WxH      one cell, fitted inside W x H
    -                   skip a cell
Writes src/assets/sprites/<group>/<name>.png (out_dir is the sprites folder) and a preview in
tools/_shots/pairs-<sheet>.png.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
from slice_glow import foreground, islands, merge_by_column, split_widest  # noqa: E402
from slice_islands import shrink  # noqa: E402


ORIGINS = Path('reference/grafica/origini.json')


def record_origins(sheet, origins):
    """Where each sprite comes from (sheet and box, in sheet pixels): the graphics cockpit
    (/grafica.html) shows that piece of the sheet next to the sprite while it is retouched."""
    data = json.loads(ORIGINS.read_text(encoding='utf-8')) if ORIGINS.exists() else {}
    for name, (y0, y1, x0, x1) in origins.items():
        data[f'{name}.png'] = {'sheet': Path(sheet).as_posix(), 'box': [int(x0), int(y0), int(x1), int(y1)]}
    ORIGINS.parent.mkdir(parents=True, exist_ok=True)
    ORIGINS.write_text(json.dumps(data, indent=1, sort_keys=True) + '\n', encoding='utf-8')


def rows_by_count(boxes, counts, height):
    """The rows of the grid: each piece goes to the band of the sheet its centre falls in."""
    rows = [[] for _ in counts]
    for b in boxes:
        rows[min(len(counts) - 1, int((b[0] + b[1]) / 2 / (height / len(counts))))].append(b)
    if any(not r for r in rows):
        raise SystemExit(f'an empty row: {[len(r) for r in rows]}')
    return [sorted(r, key=lambda b: b[2]) for r in rows]


def main() -> None:
    args = sys.argv[1:]
    grabcut = '--grabcut' in args
    args = [a for a in args if a != '--grabcut']
    sheet, counts, out = args[0], [int(c) for c in args[1].split(',')], Path(args[2])
    specs = args[3:]
    rgba = np.asarray(Image.open(sheet).convert('RGBA'))
    rgb = rgba[..., :3].astype(np.float32)
    if (rgba[..., 3] < 128).mean() > 0.1:
        # the sheet is already cut out (transparent background): its alpha IS the mask. Guessing it
        # from the colours instead took the outline for background (under the transparent pixels
        # the RGB is a dark brown, the same as the outline)
        fg = rgba[..., 3] >= 128
    elif grabcut:
        from slice_grabcut import objects

        fg = objects(rgb)
    else:
        fg = foreground(rgb)
    rows = rows_by_count(islands(fg), counts, fg.shape[0])
    width = fg.shape[1]
    for r, n in enumerate(counts):
        row = rows[r]
        if len(row) > n:
            # pieces of one object (sparkles, a trail): merge by grid column of this row
            bins = {}
            for b in row:
                bins.setdefault(min(n - 1, int((b[2] + b[3]) / 2 / (width / max(counts)))), []).append(b)
            row = [(min(b[0] for b in g), max(b[1] for b in g), min(b[2] for b in g), max(b[3] for b in g)) for _, g in sorted(bins.items())]
            if len(row) > n:
                row = merge_by_column(row, n, width)
        while len(row) < n:
            row = split_widest(row, fg)
        if len(row) != n:
            raise SystemExit(f'row {r}: {len(row)} objects, {n} expected')
        rows[r] = row
    boxes = [b for row in rows for b in row]

    def cut(box, W, H, fill=''):
        y0, y1, x0, x1 = box
        mask = ndimage.binary_fill_holes(fg[y0:y1, x0:x1])
        return shrink(rgb[y0:y1, x0:x1].astype(np.uint8), mask, W, H, fill)

    def extent(box):
        y0, y1, x0, x1 = box
        ys, xs = np.where(fg[y0:y1, x0:x1])
        return xs.max() - xs.min() + 1, ys.max() - ys.min() + 1

    made = []
    origins = {}
    k = 0
    for spec in specs:
        if spec == '-':
            k += 1
            continue
        if '@' in spec:
            names, n = spec.split('@')
            names = names.split(',')
            group = boxes[k : k + len(names)]
            dims = [extent(b) for b in group]
            scale = max(max(w, h) for w, h in dims) / int(n)
            for name, b, (w, h) in zip(names, group, dims):
                sprite = cut(b, max(1, round(w / scale)), max(1, round(h / scale)))
                made.append((name, sprite))
                origins[name] = b
            k += len(names)
        else:
            name, size = spec.split(':')
            if 'x' in size:
                W, H = (int(v) for v in size.split('x'))
                sprite = cut(boxes[k], W, H)
            else:
                sprite = cut(boxes[k], int(size), 10_000, 'w')
            made.append((name, sprite))
            origins[name] = boxes[k]
            k += 1
    if k != len(boxes):
        print(f'warning: {len(boxes)} objects on the sheet, {k} used')
    record_origins(sheet, origins)
    for name, sprite in made:
        # a flat magenta background leaves a pink fringe on the outline: drop it. Only on the rim
        # (next to the transparent): inside, the same colour is a purple creature (the kraken)
        r, g, b = (sprite[..., k].astype(int) for k in range(3))
        pink = (r > 140) & (b > 140) & (g < 0.6 * np.minimum(r, b))
        for _ in range(4):  # peeled from the outside, a layer at a time: the fringe can be 2-3 px
            rim = (sprite[..., 3] > 0) & ndimage.binary_dilation(sprite[..., 3] == 0, border_value=1)
            if not (rim & pink).any():
                break
            sprite[rim & pink] = 0
        rim = (sprite[..., 3] > 0) & ndimage.binary_dilation(sprite[..., 3] == 0, border_value=1)
        # ...and a darker magenta where it mixed into the outline: make it the outline brown
        dark = rim & (sprite[..., 3] > 0) & (r > 80) & (b > 70) & (g < 0.15 * np.minimum(r, b))
        sprite[dark] = (58, 34, 30, 255)
        path = out / f'{name}.png'
        path.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(sprite).save(path)
    scale = 4
    cell = max(max(s.shape[:2]) for _, s in made) * scale + 8
    cols = max(counts)
    prev = Image.new('RGBA', (cols * cell, ((len(made) + cols - 1) // cols) * cell), (190, 190, 190, 255))
    for i, (_, s) in enumerate(made):
        im = Image.fromarray(s).resize((s.shape[1] * scale, s.shape[0] * scale), Image.NEAREST)
        prev.alpha_composite(im, ((i % cols) * cell, (i // cols) * cell + cell - im.height - 4))
    preview = Path('tools/_shots') / f'pairs-{Path(sheet).parent.name[:2]}.png'
    preview.parent.mkdir(parents=True, exist_ok=True)
    prev.save(preview)
    print(f'{len(made)} sprites -> {out}: ' + ', '.join(f'{n} {s.shape[1]}x{s.shape[0]}' for n, s in made))


if __name__ == '__main__':
    main()
