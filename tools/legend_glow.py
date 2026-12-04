"""The golden look of the legendary fish in the Bestiary: a gold rim round the outline and a few
four-point sparkles around, on a drawing cut from the museum sheets (so the four legendaries keep
the museum's style and still look special).
    python tools/legend_glow.py <in.png> <out.png> [seed]
"""
import random
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

GOLD = (238, 176, 78, 255)
PALE = (255, 236, 160, 255)
PAD = 5


def glow(src: np.ndarray, seed: int = 1) -> np.ndarray:
    h, w = src.shape[:2]
    out = np.zeros((h + 2 * PAD, w + 2 * PAD, 4), np.uint8)
    out[PAD:PAD + h, PAD:PAD + w] = src
    body = out[..., 3] > 0
    ring = ndimage.binary_dilation(body) & ~body
    out[ring] = GOLD
    # sparkles: in the empty band 2-4 px from the drawing, never touching it or each other
    near = ndimage.binary_dilation(body, iterations=4) & ~ndimage.binary_dilation(body, iterations=2)
    ys, xs = np.where(near)
    rng = random.Random(seed)
    placed: list[tuple[int, int]] = []
    for i in rng.sample(range(len(ys)), len(ys)):
        y, x = int(ys[i]), int(xs[i])
        if not (1 <= y < out.shape[0] - 1 and 1 <= x < out.shape[1] - 1):
            continue
        if any(abs(y - py) + abs(x - px) < 14 for py, px in placed):
            continue
        cells = [(y, x), (y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)]
        if any(out[cy, cx, 3] for cy, cx in cells):
            continue
        out[y, x] = PALE
        for cy, cx in cells[1:]:
            out[cy, cx] = GOLD
        placed.append((y, x))
        if len(placed) == 6:
            break
    return out


if __name__ == '__main__':
    src = np.array(Image.open(sys.argv[1]).convert('RGBA'))
    Image.fromarray(glow(src, int(sys.argv[3]) if len(sys.argv) > 3 else 1)).save(sys.argv[2])
