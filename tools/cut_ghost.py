"""Cut the lake ghost's sheet (reference/pacchetti/fantasma/01, 4 x 2 cells on a flat purple
background with golden lines) into one strip of equal frames at ONE scale for every pose, so the
seated one stays shorter than the standing ones and nothing grows or shrinks between frames.

    python tools/cut_ghost.py [sheet] [out.png] [height of the standing pose, game px]

Frames, left to right (src/assets/ghost.png): front, front-2 (the breeze), back, left, sit,
sit-back, hands, bowed. Bottom-aligned (feet on the same line), centred. Preview x8 in
tools/_shots/cut-ghost.png.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
from slice_glow import foreground  # noqa: E402
from slice_islands import shrink  # noqa: E402

ROOT = Path(__file__).parent.parent
SHEET = ROOT / 'reference/pacchetti/fantasma/01 - Il Cuoco del lago/RISULTATO.png'
OUT = ROOT / 'src/assets/ghost.png'
NAMES = ['front', 'front-2', 'back', 'left', 'sit', 'sit-back', 'hands', 'bowed']
MARGIN = 12  # px inside each cell: past the golden lines
BG_DIST = 40  # colour distance from the background below which a pixel is background


def figure(cell: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    # the flat purple of the sheet, and every pixel close to it, is background (the soft edge of
    # the generator left purple specks along the cloak)
    bg = np.median(np.concatenate([cell[:6].reshape(-1, 3), cell[-6:].reshape(-1, 3)]), axis=0)
    fg = foreground(cell) & (np.abs(cell - bg).sum(axis=2) > BG_DIST)
    lab, n = ndimage.label(fg)
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    mask = lab == (int(np.argmax(sizes)) + 1)
    mask = ndimage.binary_fill_holes(mask)
    ys, xs = np.where(mask)
    sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    return cell[sl], mask[sl]


# the two faint eyes in the dark of the hood: at 27 px they fall between two blocks and the median
# loses them, so they go back by hand (frame -> row, the two columns; measured on this sheet)
EYES = {0: (5, 7, 9), 1: (5, 6, 8), 4: (10, 7, 9), 6: (5, 7, 9)}
EYE = (226, 220, 196, 255)
COLORS = 14  # one palette for every frame, so nothing flickers between them


def tidy(frames: list[np.ndarray]) -> list[np.ndarray]:
    """One shared palette (k-means), then the lone dark specks on the edge go: the generator's soft
    outline, shrunk, leaves single dark pixels sticking out of the cloak."""
    px = np.concatenate([f[f[..., 3] > 0][:, :3] for f in frames]).astype(np.float64)
    rng = np.random.default_rng(1)
    centres = px[rng.choice(len(px), COLORS, replace=False)]
    for _ in range(30):
        near = np.argmin(((px[:, None] - centres[None]) ** 2).sum(2), axis=1)
        centres = np.array([px[near == k].mean(0) if (near == k).any() else centres[k] for k in range(COLORS)])
    out = []
    for f in frames:
        g = f.copy()
        on = g[..., 3] > 0
        rgb = g[..., :3][on].astype(np.float64)
        g[..., :3][on] = centres[np.argmin(((rgb[:, None] - centres[None]) ** 2).sum(2), axis=1)].round().astype(np.uint8)
        lum = g[..., :3].astype(np.float64).mean(2)
        n = ndimage.convolve(on.astype(int), np.array([[0, 1, 0], [1, 0, 1], [0, 1, 0]]), mode='constant')
        speck = on & (lum < 60) & (n <= 2)
        g[speck] = 0
        out.append(g)
    return out


def main() -> None:
    sheet = Path(sys.argv[1]) if len(sys.argv) > 1 else SHEET
    out = Path(sys.argv[2]) if len(sys.argv) > 2 else OUT
    target = int(sys.argv[3]) if len(sys.argv) > 3 else 27
    rgb = np.asarray(Image.open(sheet).convert('RGB')).astype(np.float64)
    H, W = rgb.shape[:2]
    figs = []
    for k in range(8):
        r, c = divmod(k, 4)
        y0, y1 = r * H // 2 + MARGIN, (r + 1) * H // 2 - MARGIN
        x0, x1 = c * W // 4 + MARGIN, (c + 1) * W // 4 - MARGIN
        figs.append(figure(rgb[y0:y1, x0:x1]))
    scale = figs[0][1].shape[0] / target  # source px per game px, from the standing front pose
    small = []
    for crop, mask in figs:
        h, w = mask.shape
        small.append(shrink(crop.astype(np.uint8), mask, max(1, round(w / scale)), max(1, round(h / scale))))
    small = tidy(small)
    fw = max(s.shape[1] for s in small)
    fh = max(s.shape[0] for s in small)
    strip = np.zeros((fh, fw * len(small), 4), dtype=np.uint8)
    for i, s in enumerate(small):
        h, w = s.shape[:2]
        x = i * fw + (fw - w) // 2
        strip[fh - h:fh, x:x + w] = s
    if target == 27:  # frame coordinates (after centring)
        for f, (y, *xs) in EYES.items():
            for x in xs:
                strip[y, f * fw + x] = EYE
    Image.fromarray(strip).save(out)
    prev = Image.new('RGBA', (strip.shape[1], fh), (120, 170, 90, 255))
    prev.alpha_composite(Image.fromarray(strip))
    prev.resize((prev.width * 8, prev.height * 8), Image.NEAREST).save(ROOT / 'tools/_shots/cut-ghost.png')
    print(f'{out}: {len(small)} frames {fw}x{fh}, scale {scale:.1f} px/game px; ' + ', '.join(NAMES))


if __name__ == '__main__':
    main()
