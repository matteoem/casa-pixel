"""Cut her fishing poses (4 back views with the rod) at the walk's exact pixel size.

    python tools/cut_rod.py [sheet] [out]
    (defaults: reference/nuovi/pesca/lei-canna.png -> src/assets/player-rod.png)

The sheet is the generated one of reference/prompts/pesca-in-scena.md: 4 poses in a row, her
body 23 game pixels tall like the walk. The scale comes from her height (hair top to feet), so
every pose keeps her size; each pose lands in a 32x32 cell with her legs where the walk's back
view has them and her feet on the walk's baseline (last row of the feet: 30). The rod may stick
out of her silhouette. Output: one strip of 4 cells (128x32), plus a magnified check in
tools/_shots/cut-rod.png next to the walk's back view.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
import slice_glow  # noqa: E402
from slice_islands import shrink  # noqa: E402

# the generator's dark glow has the colour of her hair: only a perfectly smooth gradient is background
slice_glow.SMOOTH_EDGE = 6
POSES = 4
CELL = 32
BODY_H = 23  # the walk's frame height (src/assets/player.json)


def main() -> None:
    sheet = Path(sys.argv[1] if len(sys.argv) > 1 else 'reference/nuovi/pesca/lei-canna.png')
    out = Path(sys.argv[2] if len(sys.argv) > 2 else 'src/assets/player-rod.png')
    rgb = np.asarray(Image.open(sheet).convert('RGB')).astype(float)
    fg = ndimage.binary_fill_holes(slice_glow.foreground(rgb))
    _, W = fg.shape
    cells = []
    for k in range(POSES):
        m = np.zeros_like(fg)
        m[:, k * W // POSES:(k + 1) * W // POSES] = fg[:, k * W // POSES:(k + 1) * W // POSES]
        lab, n = ndimage.label(ndimage.binary_dilation(m, iterations=2))
        sizes = ndimage.sum(m, lab, range(1, n + 1))
        m = m & (lab == 1 + int(np.argmax(sizes)))
        widths = m.sum(1)
        ys = np.where(widths > 0)[0]
        hair = ys[np.argmax(widths[ys] > 60)]  # the first wide row: her hair, not the thin rod
        cells.append((m, hair, ys.max()))
    b = float(np.median([(bot + 1 - top) / BODY_H for _, top, bot in cells]))
    print(f'pixel del foglio per pixel di gioco: {b:.2f}')

    walk = np.asarray(Image.open('src/assets/player.png').convert('RGBA'))[:, 6 * 16:7 * 16]  # up-0
    legs = np.where(walk[18:, :, 3].any(0))[0]
    legs_c = (legs.min() + legs.max() + 1) / 2 + (CELL - 16) / 2
    strip = np.zeros((CELL, CELL * POSES, 4), dtype=np.uint8)
    for k, (m, _, bot) in enumerate(cells):
        ys, xs = np.where(m)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        ow, oh = round((x1 - x0) / b), round((y1 - y0) / b)
        spr = shrink(rgb, m, ow, oh, 'x')
        lx = np.where(m[bot - int(3 * b):bot + 1].any(0))[0]
        lc = ((lx.min() + lx.max() + 1) / 2 - x0) / b
        ox, oy = int(round(legs_c - lc)), CELL - 1 - oh
        for j in range(oh):
            for i in range(ow):
                if spr[j, i, 3] and 0 <= oy + j < CELL and 0 <= ox + i < CELL:
                    strip[oy + j, k * CELL + ox + i] = spr[j, i]
        print(f'posa {k + 1}: {ow}x{oh} a x={ox} y={oy}')
    Image.fromarray(strip).save(out)

    # check by eye: the walk's back view, then the poses, on grass
    check = Image.new('RGBA', (CELL * (POSES + 1) + 8, CELL + 2), (120, 150, 110, 255))
    cell = Image.new('RGBA', (CELL, CELL))
    cell.alpha_composite(Image.fromarray(walk), ((CELL - 16) // 2, CELL - 1 - BODY_H))
    check.alpha_composite(cell, (1, 1))
    check.alpha_composite(Image.fromarray(strip), (CELL + 7, 1))
    Path('tools/_shots').mkdir(exist_ok=True)
    check.resize((check.width * 8, check.height * 8), Image.NEAREST).save('tools/_shots/cut-rod.png')
    print(f'{out} · controllo: tools/_shots/cut-rod.png')


if __name__ == '__main__':
    main()
