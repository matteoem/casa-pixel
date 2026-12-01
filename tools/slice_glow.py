"""Cut a generated sheet laid out as a grid whose background is dark with a soft glow (or flat).

    python tools/slice_glow.py <sheet> <cols> <rows> <out_dir> name:WxH ...   ("-" skips a cell)

The background is whatever is reached from the border through smooth colour (a glow fades, an
object's outline is a sharp edge), so dark vignettes and halos go away with it. Objects are the
remaining islands in reading order; a row with fewer islands than `cols` has its widest island
split where the two touching objects are thinnest. Each object is shrunk to fit WxH game pixels
(median colour of each block, slice_islands.shrink) and saved as <out_dir>/<name>.png, plus
tools/_shots/slice-<sheet>.png to check by eye. Names may hold a folder (dishes/ramen).
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
from slice_islands import shrink  # noqa: E402

SMOOTH_EDGE = 30  # colour gradient below this is background (glow), above it an outline
MIN_AREA = 1500  # px: smaller islands are specks of glow or sparkles


def foreground(rgb: np.ndarray) -> np.ndarray:
    sm = ndimage.gaussian_filter(rgb, (1.2, 1.2, 0))
    grad = sum(np.hypot(ndimage.sobel(sm[..., k], 0), ndimage.sobel(sm[..., k], 1)) for k in range(3)) / 3
    lab, _ = ndimage.label(grad < SMOOTH_EDGE)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    return ndimage.binary_opening(~np.isin(lab, list(border)), iterations=2)


def islands(fg: np.ndarray) -> list[tuple[int, int, int, int]]:
    """Bounding boxes (y0, y1, x0, x1) of the objects."""
    lab, _ = ndimage.label(ndimage.binary_dilation(fg, iterations=2))
    out = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        if ((lab[sl] == i + 1) & fg[sl]).sum() >= MIN_AREA:
            out.append((sl[0].start, sl[0].stop, sl[1].start, sl[1].stop))
    return out


def rows_of(boxes: list[tuple[int, int, int, int]], n_rows: int) -> list[list[tuple[int, int, int, int]]]:
    boxes = sorted(boxes, key=lambda b: (b[0] + b[1]) / 2)
    rows: list[list[tuple[int, int, int, int]]] = [[boxes[0]]]
    for b in boxes[1:]:
        last = rows[-1][-1]
        if abs((b[0] + b[1]) / 2 - (last[0] + last[1]) / 2) < 0.5 * (last[1] - last[0]):
            rows[-1].append(b)
        else:
            rows.append([b])
    if len(rows) != n_rows:
        raise SystemExit(f'{len(rows)} rows found, {n_rows} expected')
    return [sorted(r, key=lambda b: b[2]) for r in rows]


def split_widest(row: list[tuple[int, int, int, int]], fg: np.ndarray) -> list[tuple[int, int, int, int]]:
    i = max(range(len(row)), key=lambda k: row[k][3] - row[k][2])
    y0, y1, x0, x1 = row[i]
    cols = fg[y0:y1, x0:x1].sum(axis=0)
    w = x1 - x0
    cut = x0 + w // 4 + int(np.argmin(cols[w // 4 : 3 * w // 4]))
    halves = []
    for a, b in ((x0, cut), (cut, x1)):
        ys = np.where(fg[y0:y1, a:b].any(axis=1))[0]
        halves.append((y0 + ys.min(), y0 + ys.max() + 1, a, b))
    return row[:i] + halves + row[i + 1 :]


def merge_by_column(row: list[tuple[int, int, int, int]], n_cols: int, width: int) -> list[tuple[int, int, int, int]]:
    """Pieces of one object (scattered sprinkles, a sparkle, flying pages): one box per grid column."""
    bins: dict[int, list[tuple[int, int, int, int]]] = {}
    for b in row:
        bins.setdefault(min(n_cols - 1, int((b[2] + b[3]) / 2 / (width / n_cols))), []).append(b)
    return [(min(b[0] for b in g), max(b[1] for b in g), min(b[2] for b in g), max(b[3] for b in g)) for _, g in sorted(bins.items())]


def main() -> None:
    sheet, n_cols, n_rows, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), Path(sys.argv[4])
    specs = sys.argv[5:]
    out.mkdir(parents=True, exist_ok=True)
    rgb = np.asarray(Image.open(sheet).convert('RGB')).astype(np.float32)
    fg = foreground(rgb)
    rows = rows_of(islands(fg), n_rows)
    for r, row in enumerate(rows):
        if len(row) > n_cols:
            row = merge_by_column(row, n_cols, fg.shape[1])
        while len(row) < n_cols:
            row = split_widest(row, fg)
        if len(row) != n_cols:
            raise SystemExit(f'row {r}: {len(row)} objects, {n_cols} expected')
        rows[r] = row
    boxes = [b for row in rows for b in row]
    made = []
    for spec, (y0, y1, x0, x1) in zip(specs, boxes):
        if spec == '-':
            continue
        name, size = spec.split(':')[:2]
        W, H = (int(v) for v in size.split('x'))
        mask = ndimage.binary_fill_holes(fg[y0:y1, x0:x1])
        sprite = shrink(rgb[y0:y1, x0:x1].astype(np.uint8), mask, W, H)
        (out / f'{name}.png').parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(sprite).save(out / f'{name}.png')
        made.append(sprite)
    scale = 5
    cell = max(max(s.shape[:2]) for s in made) * scale + 8
    prev = Image.new('RGBA', (n_cols * cell, ((len(made) + n_cols - 1) // n_cols) * cell), (190, 190, 190, 255))
    for i, s in enumerate(made):
        im = Image.fromarray(s).resize((s.shape[1] * scale, s.shape[0] * scale), Image.NEAREST)
        prev.alpha_composite(im, ((i % n_cols) * cell, (i // n_cols) * cell))
    preview = Path('tools/_shots') / f'slice-{Path(sheet).stem}.png'
    preview.parent.mkdir(parents=True, exist_ok=True)
    prev.save(preview)
    print(f'{len(made)} sprites -> {out}')


if __name__ == '__main__':
    main()
