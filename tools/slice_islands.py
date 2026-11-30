"""Cut a generated sheet whose objects are NOT on a regular grid and whose background may be
plain white or magenta (exports sometimes lose the magenta), or dark with a glow.

    python tools/slice_islands.py <sheet> <out_dir> name:WxH[:top][:w] ...   ("-" skips an object; :top for things hung on a wall; :w exactly W wide; :x exactly W x H)

The background is what is close to the corner colour AND connected to the border, so white
inside an object (a snowman, a cushion) is kept. Every remaining "island" is one object
(pieces closer than MERGE px are merged), taken in reading order (rows top to bottom, left to
right). Each one is shrunk to fit WxH game pixels with the median colour of each block and
placed bottom-centred on a WxH transparent canvas. Writes <out_dir>/_preview.png too.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

MERGE = int(__import__("os").environ.get("SLICE_MERGE", "16"))  # px: gaps smaller than this belong to the same object
ROW = 0.55  # two objects are on the same row when their vertical centres are closer than this x the taller one
TOL = 34  # colour distance from the background colour


def background(rgb: np.ndarray) -> np.ndarray:
    corners = np.array([rgb[2, 2], rgb[2, -3], rgb[-3, 2], rgb[-3, -3]], dtype=float)
    bg = np.median(corners, axis=0)
    near = np.sqrt(((rgb.astype(float) - bg) ** 2).sum(-1)) < TOL
    labels, _ = ndimage.label(near)
    border = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
    return np.isin(labels, list(border))


def dark_foreground(rgb: np.ndarray) -> np.ndarray:
    """A sheet on a dark, glowing background: the objects are the light pixels plus their dark
    brown outline (warm and saturated, unlike the grey-green glow); holes inside are filled."""
    r, g, b = (rgb[..., i].astype(int) for i in range(3))
    lum = 0.3 * r + 0.59 * g + 0.11 * b
    outline = (r > 40) & (b < 0.5 * r) & (r - g > 12)
    fg = outline | (lum > 95)
    fg = ndimage.binary_closing(fg, iterations=2)
    fg = ndimage.binary_fill_holes(fg)
    return ndimage.binary_opening(fg, iterations=2)


def islands(fg: np.ndarray) -> list[tuple[slice, slice, np.ndarray]]:
    grown = ndimage.binary_dilation(fg, iterations=MERGE // 2)
    labels, _ = ndimage.label(grown)
    found = []
    for i, sl in enumerate(ndimage.find_objects(labels), start=1):
        if sl is None:
            continue
        own = (labels[sl] == i) & fg[sl]
        if own.sum() < 150:
            continue
        found.append((sl[0], sl[1], own))
    found.sort(key=lambda t: (t[0].start + t[0].stop) / 2)
    rows: list[list] = []
    for t in found:
        cy = (t[0].start + t[0].stop) / 2
        hgt = t[0].stop - t[0].start
        if rows and abs(cy - rows[-1][0]) < ROW * max(hgt, rows[-1][2]):
            rows[-1][1].append(t)
        else:
            rows.append([cy, [t], hgt])
    return [t for _, r, _ in rows for t in sorted(r, key=lambda t: t[1].start)]


def shrink(rgb: np.ndarray, mask: np.ndarray, W: int, H: int, fill: str = '') -> np.ndarray:
    ys, xs = np.where(mask)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    crop, m = rgb[y0:y1, x0:x1], mask[y0:y1, x0:x1]
    h, w = m.shape
    # furniture must fill its tiles: 'w' exactly W wide (height in proportion), 'x' exactly W x H
    # (stretched: generators rarely keep the proportions asked)
    scale = w / W if fill == 'w' else max(w / W, h / H)
    ow, oh = (W, H) if fill == 'x' else (max(1, round(w / scale)), max(1, round(h / scale)))
    out = np.zeros((oh, ow, 4), dtype=np.uint8)
    for j in range(oh):
        for i in range(ow):
            bx0, bx1 = int(i * w / ow), max(int(i * w / ow) + 1, int((i + 1) * w / ow))
            by0, by1 = int(j * h / oh), max(int(j * h / oh) + 1, int((j + 1) * h / oh))
            bm = m[by0:by1, bx0:bx1]
            if bm.mean() < 0.5:
                continue
            px = crop[by0:by1, bx0:bx1][bm]
            out[j, i, :3] = np.median(px, axis=0)
            out[j, i, 3] = 255
    return out


def main() -> None:
    sheet, out_dir, specs = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3:]
    img = Image.open(sheet)
    rgb = np.asarray(img.convert('RGB'))
    alpha = np.asarray(img.convert('RGBA'))[..., 3]
    # a transparent PNG: the objects are the (almost) opaque pixels; soft glows around them are dropped
    corner = np.median(np.array([rgb[2, 2], rgb[2, -3], rgb[-3, 2], rgb[-3, -3]], dtype=float), axis=0)
    if (alpha == 0).mean() > 0.2:
        fg = alpha >= 200
    elif corner.mean() < 60:
        fg = dark_foreground(rgb)  # dark background with a glow around the objects
    else:
        fg = ~background(rgb)
    found = islands(fg)
    if len(found) != len(specs):
        for ys, xs, _ in found:
            print('  island', xs.start, ys.start, xs.stop - xs.start, ys.stop - ys.start)
        sys.exit(f'{len(found)} objects found, {len(specs)} names given')
    out_dir.mkdir(parents=True, exist_ok=True)
    made = []
    for (ys, xs, own), spec in zip(found, specs):
        if spec == '-':
            continue
        name, size, *opts = spec.split(':')
        W, H = (int(v) for v in size.split('x'))
        top = 'top' in opts  # things hung on a wall: aligned to the top of their box
        small = shrink(rgb[ys, xs], own, W, H, fill='x' if 'x' in opts else 'w' if 'w' in opts else '')
        sh, sw = small.shape[:2]
        H = max(H, sh)
        canvas = np.zeros((H, W, 4), dtype=np.uint8)
        x0 = (W - sw) // 2
        if top:
            canvas[:sh, x0:x0 + sw] = small
        else:
            canvas[H - sh:, x0:x0 + sw] = small
        Image.fromarray(canvas).save(out_dir / f'{name}.png')
        made.append((name, canvas))
        print(f'{name:22} {xs.stop - xs.start}x{ys.stop - ys.start} -> {sw}x{sh} in {W}x{H}')
    S = 5
    cw = max(c.shape[1] for _, c in made) * S + 8
    ch = max(c.shape[0] for _, c in made) * S + 8
    cols = 8
    prev = Image.new('RGBA', (cw * cols, ch * ((len(made) + cols - 1) // cols)), (222, 200, 170, 255))
    for i, (_, c) in enumerate(made):
        im = Image.fromarray(c).resize((c.shape[1] * S, c.shape[0] * S), Image.NEAREST)
        prev.alpha_composite(im, ((i % cols) * cw + 4, (i // cols) * ch + ch - 4 - im.height))
    prev.save(out_dir / f'_preview-{sheet.stem[-3:]}.png')


if __name__ == '__main__':
    main()
