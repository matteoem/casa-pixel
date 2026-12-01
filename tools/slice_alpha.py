"""Cuts a generated sheet with a TRANSPARENT background, laid out on a regular grid, into sprites
at game scale. For each cell: the object's bounding box, then the size of the sheet's "pixel" (given:
the outline's thickness; the offset that rebuilds it best is searched), sampled at the block centers.

    python tools/slice_alpha.py <sheet.png> <cols> <rows> <block> <group/name> ... [--preview out.png]

<block>: how many sheet pixels make one game pixel (the thickness of the dark outline, e.g. 7.5).

Names go in reading order (`-` skips a cell); each is written to src/assets/sprites/<group>/<name>.png.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path('src/assets/sprites')


def block_sample(a: np.ndarray, blk: float, ox: float, oy: float) -> np.ndarray:
    ys = np.arange(oy + blk / 2, a.shape[0], blk).astype(int)
    xs = np.arange(ox + blk / 2, a.shape[1], blk).astype(int)
    return a[np.ix_(ys, xs)]


def rebuild_error(a: np.ndarray, blk: float, ox: float, oy: float) -> float:
    s = block_sample(a, blk, ox, oy)
    ys = np.minimum(((np.arange(a.shape[0]) - oy) // blk).astype(int).clip(0), s.shape[0] - 1)
    xs = np.minimum(((np.arange(a.shape[1]) - ox) // blk).astype(int).clip(0), s.shape[1] - 1)
    return float(np.abs(s[np.ix_(ys, xs)] - a).mean())


def to_game(cell: np.ndarray, blk: float) -> np.ndarray:
    """`blk`: the size of one game pixel on the sheet (the thickness of the outline)."""
    alpha = cell[..., 3]
    ys, xs = np.nonzero(alpha > 128)
    a = cell[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(float)
    best = None
    for i in range(6):
        for j in range(6):
            ox, oy = blk * i / 6, blk * j / 6
            e = rebuild_error(a, blk, ox, oy)
            if best is None or e < best[0]:
                best = (e, ox, oy)
    _, ox, oy = best
    s = block_sample(a, blk, ox, oy).astype(np.uint8)
    s[..., 3] = np.where(s[..., 3] > 128, 255, 0)
    s[s[..., 3] == 0] = 0
    ys, xs = np.nonzero(s[..., 3])
    return s[ys.min():ys.max() + 1, xs.min():xs.max() + 1]


def main() -> None:
    args = sys.argv[1:]
    preview = None
    if '--preview' in args:
        i = args.index('--preview')
        preview = args[i + 1]
        args = args[:i] + args[i + 2:]
    sheet, cols, rows, blk, names = args[0], int(args[1]), int(args[2]), float(args[3]), args[4:]
    im = np.array(Image.open(sheet).convert('RGBA'))
    ch, cw = im.shape[0] // rows, im.shape[1] // cols
    outs = []
    for k, name in enumerate(names):
        if name == '-':
            continue
        r, c = divmod(k, cols)
        s = to_game(im[r * ch:(r + 1) * ch, c * cw:(c + 1) * cw], blk)
        path = OUT / f'{name}.png'
        path.parent.mkdir(parents=True, exist_ok=True)
        Image.fromarray(s).save(path)
        outs.append(s)
        print(f'{name}: {s.shape[1]}x{s.shape[0]}')
    if preview:
        S = 6
        W = sum(o.shape[1] + 4 for o in outs) * S
        H = max(o.shape[0] for o in outs) * S
        canvas = Image.new('RGBA', (W, H), (60, 60, 70, 255))
        x = 0
        for o in outs:
            b = Image.fromarray(o).resize((o.shape[1] * S, o.shape[0] * S), Image.NEAREST)
            canvas.alpha_composite(b, (x, 0))
            x += (o.shape[1] + 4) * S
        canvas.save(preview)


if __name__ == '__main__':
    main()
