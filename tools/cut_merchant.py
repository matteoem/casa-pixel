"""Cut the weekend merchant's sheet (reference/pacchetti/mercante/01, 4 x 2 cells on a flat purple
background with golden lines) into one strip of equal frames at ONE scale, feet on the same line.

    python tools/cut_merchant.py [sheet] [out.png] [height of the standing pose, game px]

Frames, left to right (src/assets/merchant.png): front, front-2 (breathing), wave, gift,
walk-1, walk-2, left, back. Preview x8 in tools/_shots/cut-merchant.png.
Same method as tools/cut_ghost.py, but the lantern hanging off the backpack is a piece of its own
in some cells, so every big enough piece of the figure is kept, not only the largest.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
from slice_glow import foreground  # noqa: E402

ROOT = Path(__file__).parent.parent
SHEET = ROOT / 'reference/pacchetti/mercante/01 - Il mercante/RISULTATO.png'
OUT = ROOT / 'src/assets/merchant.png'
NAMES = ['front', 'front-2', 'wave', 'gift', 'walk-1', 'walk-2', 'left', 'back']
MARGIN = 12
BG_DIST = 40


def figure(cell: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    bg = np.median(np.concatenate([cell[:6].reshape(-1, 3), cell[-6:].reshape(-1, 3)]), axis=0)
    fg = foreground(cell) & (np.abs(cell - bg).sum(axis=2) > BG_DIST)
    lab, n = ndimage.label(fg)
    sizes = ndimage.sum(fg, lab, range(1, n + 1))
    keep = [i + 1 for i, s in enumerate(sizes) if s >= 0.01 * sizes.max()]
    mask = ndimage.binary_fill_holes(np.isin(lab, keep))
    ys, xs = np.where(mask)
    sl = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
    return cell[sl], mask[sl]


COLORS = 22  # browns, green, mustard, red, skin, the lantern's light
OUTLINE = 0.3  # share of a block that is outline: from here on the block is outline


def palette(pixels: list[np.ndarray]) -> np.ndarray:
    """One palette for every frame (k-means on the full-size drawing), so nothing flickers."""
    px = np.concatenate(pixels).astype(np.float64)
    rng = np.random.default_rng(1)
    px = px[rng.choice(len(px), min(len(px), 60000), replace=False)]
    # start from the most different colours, not at random: the red ribbon and the lantern are few
    centres = [px[0]]
    for _ in range(COLORS - 1):
        d = np.min([((px - c) ** 2).sum(1) for c in centres], axis=0)
        centres.append(px[int(np.argmax(d))])
    centres = np.array(centres)
    for _ in range(25):
        near = np.argmin(((px[:, None] - centres[None]) ** 2).sum(2), axis=1)
        centres = np.array([px[near == k].mean(0) if (near == k).any() else centres[k] for k in range(COLORS)])
    return centres


def block_mode(crop: np.ndarray, mask: np.ndarray, pal: np.ndarray, scale: float) -> np.ndarray:
    """Every pixel to its palette colour first, then each game pixel takes the colour most of its
    block has; the dark outline wins as soon as it covers a good part of the block (thin lines
    would otherwise vanish, and the figure would lose its contour)."""
    h, w = mask.shape
    idx = np.argmin(((crop[..., None, :] - pal[None, None]) ** 2).sum(3), axis=2)
    lum = pal.mean(1)
    dark = lum < np.sort(lum)[1] + 1  # the two darkest colours are the outline
    oh, ow = max(1, round(h / scale)), max(1, round(w / scale))
    out = np.zeros((oh, ow, 4), dtype=np.uint8)
    for j in range(oh):
        for i in range(ow):
            ys = slice(int(j * h / oh), max(int(j * h / oh) + 1, int((j + 1) * h / oh)))
            xs = slice(int(i * w / ow), max(int(i * w / ow) + 1, int((i + 1) * w / ow)))
            bm = mask[ys, xs]
            if bm.mean() < 0.5:
                continue
            ids = idx[ys, xs][bm]
            counts = np.bincount(ids, minlength=len(pal))
            k = int(np.argmax(counts))
            d = counts * dark
            if d.sum() >= OUTLINE * len(ids):
                k = int(np.argmax(d))
            out[j, i, :3] = pal[k].round().astype(np.uint8)
            out[j, i, 3] = 255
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
    pal = palette([c[m] for c, m in figs])
    small = [block_mode(crop, mask, pal, scale) for crop, mask in figs]
    fw = max(s.shape[1] for s in small)
    fh = max(s.shape[0] for s in small)
    strip = np.zeros((fh, fw * len(small), 4), dtype=np.uint8)
    for i, s in enumerate(small):
        h, w = s.shape[:2]
        x = i * fw + (fw - w) // 2
        strip[fh - h:fh, x:x + w] = s
    Image.fromarray(strip).save(out)
    prev = Image.new('RGBA', (strip.shape[1], fh), (120, 170, 90, 255))
    prev.alpha_composite(Image.fromarray(strip))
    prev.resize((prev.width * 8, prev.height * 8), Image.NEAREST).save(ROOT / 'tools/_shots/cut-merchant.png')
    print(f'{out}: {len(small)} frames {fw}x{fh}, scale {scale:.1f} px/game px; ' + ', '.join(NAMES))


if __name__ == '__main__':
    main()
