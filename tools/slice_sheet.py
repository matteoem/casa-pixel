"""Cut an AI-generated sprite sheet (regular grid, flat magenta background) into clean sprites.

    python tools/slice_sheet.py <sheet> <cols> <rows> <size> <out_dir> <name1,name2,...>

For every cell: key the magenta background (tolerant: the sheets are often JPEG), crop to the
sprite, then shrink it so its longest side is <size> px by taking the median colour of each
block (robust to compression noise and to the slightly irregular "fake pixels" of AI art), and
merge near-identical colours. Empty names ("" or "-") skip a cell. Writes <out_dir>/<name>.png
and a magnified contact sheet <out_dir>/_preview.png to check the result by eye.
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

INSET = 6  # px trimmed from every cell edge: the sheets have darker grid lines between cells


def is_background(rgb: np.ndarray) -> np.ndarray:
    r, g, b = rgb[..., 0].astype(int), rgb[..., 1].astype(int), rgb[..., 2].astype(int)
    return (r > 110) & (b > 110) & (g < 110) & ((r + b) // 2 - g > 80)


def shrink(cell: np.ndarray, size: int) -> np.ndarray | None:
    fg = ~is_background(cell)
    ys, xs = np.where(fg)
    if len(xs) < 20:
        return None
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    crop, mask = cell[y0:y1, x0:x1], fg[y0:y1, x0:x1]
    h, w = mask.shape
    scale = max(w, h) / size
    ow, oh = max(1, round(w / scale)), max(1, round(h / scale))
    out = np.zeros((oh, ow, 4), dtype=np.uint8)
    for j in range(oh):
        for i in range(ow):
            bx0, bx1 = int(i * w / ow), max(int(i * w / ow) + 1, int((i + 1) * w / ow))
            by0, by1 = int(j * h / oh), max(int(j * h / oh) + 1, int((j + 1) * h / oh))
            block, bmask = crop[by0:by1, bx0:bx1], mask[by0:by1, bx0:bx1]
            if bmask.mean() < 0.5:
                continue
            # centre of the block: the edges of AI "pixels" are blurred
            cy0, cy1 = by0 + (by1 - by0) // 4, by1 - (by1 - by0) // 4
            cx0, cx1 = bx0 + (bx1 - bx0) // 4, bx1 - (bx1 - bx0) // 4
            core, cmask = crop[cy0:max(cy1, cy0 + 1), cx0:max(cx1, cx0 + 1)], mask[cy0:max(cy1, cy0 + 1), cx0:max(cx1, cx0 + 1)]
            pixels = core[cmask] if cmask.any() else block[bmask]
            out[j, i, :3] = np.median(pixels, axis=0)
            out[j, i, 3] = 255
    return merge_palette(out)


def merge_palette(img: np.ndarray, dist: float = 20) -> np.ndarray:
    """Snap near-identical colours to one (JPEG noise makes many almost-equal shades)."""
    opaque = img[..., 3] > 0
    colours = img[opaque][:, :3].astype(int)
    if not len(colours):
        return img
    uniq, counts = np.unique(colours, axis=0, return_counts=True)
    order = np.argsort(-counts)
    palette: list[np.ndarray] = []
    for k in order:
        c = uniq[k]
        if not any(np.abs(c - p).sum() < dist for p in palette):
            palette.append(c)
    pal = np.array(palette)
    flat = img[..., :3].reshape(-1, 3).astype(int)
    nearest = pal[np.abs(flat[:, None, :] - pal[None, :, :]).sum(axis=2).argmin(axis=1)]
    res = img.copy()
    res[..., :3] = nearest.reshape(img.shape[0], img.shape[1], 3)
    res[~opaque] = 0
    return res


def main() -> None:
    sheet_path, cols, rows, size, out_dir, names = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]), Path(sys.argv[5]), sys.argv[6].split(",")
    out_dir.mkdir(parents=True, exist_ok=True)
    sheet = np.array(Image.open(sheet_path).convert("RGB"))
    H, W = sheet.shape[:2]
    cw, ch = W / cols, H / rows
    done: list[tuple[str, Image.Image]] = []
    for k, name in enumerate(names):
        name = name.strip()
        if k >= cols * rows or name in ("", "-"):
            continue
        c, r = k % cols, k // cols
        cell = sheet[int(r * ch) + INSET : int((r + 1) * ch) - INSET, int(c * cw) + INSET : int((c + 1) * cw) - INSET]
        sprite = shrink(cell, size)
        if sprite is None:
            print(f"  ! {name}: empty cell")
            continue
        im = Image.fromarray(sprite, "RGBA")
        im.save(out_dir / f"{name}.png")
        done.append((name, im))
    # contact sheet, x4, on a neutral background
    z = 4
    tile = size * z + 8
    pc = 8
    prev = Image.new("RGBA", (tile * pc, tile * ((len(done) + pc - 1) // pc)), (200, 150, 100, 255))
    for k, (_, im) in enumerate(done):
        big = im.resize((im.width * z, im.height * z), Image.NEAREST)
        prev.alpha_composite(big, ((k % pc) * tile + (tile - big.width) // 2, (k // pc) * tile + (tile - big.height) // 2))
    prev.save(out_dir / "_preview.png")
    print(f"{len(done)} sprites -> {out_dir}")


if __name__ == "__main__":
    main()
