"""Extract walking sprites from an AI-generated sheet ("fake" pixel art) into a clean spritesheet.

The sheet is a table: columns = facings, rows = poses. For each cell:
  1. key out the flat background colour,
  2. find the pixel boundaries: cut at the real colour edges (the AI's 'pixels' vary from about 8
     to 11 source pixels, so no regular grid fits), with the number of pixels fixed by the figure
     size / block size (8.9 for the reference sheet),
  3. sample each block's centre (median),
then all frames are quantized together to one shared palette, so colours never flicker between
frames, and packed bottom-aligned into equal frames.

    python tools/extract_sheet.py <sheet.png> <out_dir> [block_size|-] [merge_distance|-] [layout: lei|lui|amica]

Cell bounds are measured on the sheet in reference/stile/gpt (see CELLS below).
Writes <out_dir>/player.png (the sheet), player.json (frame names) and preview_x8.png.
"""

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

LAYOUTS = {
    # cell bounds measured on each reference sheet (columns = facings, rows = idle, walk 1, walk 2; run row unused)
    "lei": ({"down": (641, 847), "left": (855, 1063), "up": (1071, 1295), "right": (1303, 1526)}, {"0": (108, 340), "1": (348, 566), "2": (574, 789)}),
    "lui": ({"down": (640, 848), "left": (857, 1066), "up": (1075, 1301), "right": (1309, 1527)}, {"0": (111, 344), "1": (352, 568), "2": (576, 789)}),
    # the friend's sheet: a different grid (golden lines at x 785/973/1156/1332/1520, y 88/300/512/722)
    "amica": ({"down": (791, 971), "left": (980, 1154), "up": (1162, 1330), "right": (1338, 1518)}, {"0": (95, 298), "1": (307, 510), "2": (519, 720)}),
}
COLS, ROWS = LAYOUTS["lei"]
INSET = 5


def cell_images(sheet: np.ndarray) -> dict[str, np.ndarray]:
    out = {}
    for facing, (x0, x1) in COLS.items():
        for pose, (y0, y1) in ROWS.items():
            # small bottom margin: the feet reach almost down to the table line
            out[f"{facing}-{pose}"] = sheet[y0 + INSET : y1 - 1, x0 + INSET : x1 - INSET].astype(np.float32)
    return out


def background_of(cell: np.ndarray) -> np.ndarray:
    border = np.concatenate([cell[0], cell[-1], cell[:, 0], cell[:, -1]])
    return np.median(border, axis=0)


def edge_offsets(cell: np.ndarray, size: float) -> tuple[float, float]:
    """Grid offsets (x, y) that put the most colour edges on block boundaries."""
    c = cell.astype(np.int32)
    ex = np.where(np.abs(np.diff(c, axis=1)).sum(axis=2) > 50)[1] + 0.5
    ey = np.where(np.abs(np.diff(c, axis=0)).sum(axis=2) > 50)[0] + 0.5

    def best(pos: np.ndarray) -> float:
        scores = []
        for o in np.arange(0, size, 0.25):
            d = np.abs(((pos - o) / size) - np.round((pos - o) / size)) * size
            scores.append(((d < 1.0).mean(), o))
        return max(scores)[1]

    return best(ex), best(ey)


def estimate_size(cells: list[np.ndarray]) -> float:
    """Block size whose boundaries line up with the colour edges, beyond chance."""
    best = (-1.0, 8.0)
    for s in np.arange(6.0, 12.01, 0.05):
        total = 0.0
        for cell in cells:
            c = cell.astype(np.int32)
            for axis, pos_axis in ((1, 1), (0, 0)):
                pos = np.where(np.abs(np.diff(c, axis=axis)).sum(axis=2) > 50)[pos_axis] + 0.5
                al = max(
                    (np.abs(((pos - o) / s) - np.round((pos - o) / s)) * s < 1.0).mean() for o in np.arange(0, s, 0.5)
                )
                total += al - 2.0 / s
        if total > best[0]:
            best = (total, float(s))
    return best[1]


def background_mask(cell: np.ndarray, bg: np.ndarray, tol: float = 18) -> np.ndarray:
    """Background = pixels close to the bg colour AND connected to the cell border (flood fill),
    so dark-blue jeans inside the outlined figure are never mistaken for the purple background."""
    h, w, _ = cell.shape
    near = np.abs(cell - bg).sum(axis=2) < tol
    mask = np.zeros((h, w), dtype=bool)
    stack = [(0, x) for x in range(w)] + [(h - 1, x) for x in range(w)] + [(y, 0) for y in range(h)] + [(y, w - 1) for y in range(h)]
    while stack:
        y, x = stack.pop()
        if 0 <= y < h and 0 <= x < w and near[y, x] and not mask[y, x]:
            mask[y, x] = True
            stack.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    return mask


def sample(cell: np.ndarray, size: float, ox: float, oy: float, bg_mask: np.ndarray) -> np.ndarray:
    h, w, _ = cell.shape
    rows = int((h - oy) // size)
    cols = int((w - ox) // size)
    out = np.zeros((rows, cols, 4), dtype=np.uint8)
    # AI sheets are not on a perfectly regular grid: snap every block boundary to the nearest
    # real colour edge, otherwise a boundary falls inside a block and the in-between blend
    # becomes an extra row (that is what made the neck one row too long).
    fig_rows = np.where((~bg_mask).sum(axis=1) > 2)[0]
    fig_cols = np.where((~bg_mask).sum(axis=0) > 2)[0]
    by = fitted_bounds(edge_profile(cell, bg_mask, axis=0), size, int(fig_rows.min()), int(fig_rows.max()) + 1)
    bx = fitted_bounds(edge_profile(cell, bg_mask, axis=1), size, int(fig_cols.min()), int(fig_cols.max()) + 1)
    rows, cols = len(by) - 1, len(bx) - 1
    out = np.zeros((rows, cols, 4), dtype=np.uint8)
    for j in range(rows):
        for i in range(cols):
            cy = int((by[j] + by[j + 1]) / 2)
            cx = int((bx[i] + bx[i + 1]) / 2)
            if not (1 <= cy < h - 1 and 1 <= cx < w - 1):
                continue  # chained boundaries can run past the cell edge
            ys, xs = slice(max(0, cy - 1), cy + 2), slice(max(0, cx - 1), cx + 2)
            if bg_mask[ys, xs].mean() > 0.5:
                continue
            out[j, i, :3] = np.median(cell[ys, xs].reshape(-1, 3), axis=0)
            out[j, i, 3] = 255
    return out


def edge_profile(cell: np.ndarray, bg_mask: np.ndarray, axis: int) -> np.ndarray:
    """Edge strength between consecutive rows (axis=0) or columns (axis=1), figure only.
    Value k = strength of the edge between position k and k+1."""
    c = cell.astype(np.int32)
    d = np.abs(np.diff(c, axis=axis)).sum(axis=2)
    fig = ~bg_mask
    both = fig[1:, :] & fig[:-1, :] if axis == 0 else fig[:, 1:] & fig[:, :-1]
    return (d * both).sum(axis=1 - axis).astype(np.float64)


def edge_bounds(profile: np.ndarray, size: float) -> list[float]:
    """Block boundaries defined by the image itself: every strong local edge is a boundary;
    a stretch longer than a block between two edges holds several same-coloured pixels and is
    split evenly. Works on AI sheets whose 'pixels' vary in size (about 8-11 source pixels)."""
    n = len(profile)
    positive = profile[profile > 0]
    strong = max(1500.0, float(np.percentile(positive, 55)) if positive.size else 0.0)
    peaks = [k for k in range(n) if profile[k] >= strong and profile[k] >= profile[max(0, k - 1)] and profile[k] >= profile[min(n - 1, k + 1)]]
    edges: list[int] = []
    for k in peaks:  # merge edges closer than half a block, keeping the stronger one
        if edges and k - edges[-1] < size * 0.5:
            if profile[k] > profile[edges[-1]]:
                edges[-1] = k
            continue
        edges.append(k)
    return edges


def fitted_bounds(profile: np.ndarray, size: float, start: int, end: int) -> list[float]:
    """Boundaries over the figure extent [start, end): cut at the real edges, but with the total
    number of pixels fixed by the extent (extent / size). Low-contrast areas have too few edges,
    so the longest stretches get extra splits; stretches that are too short get merged."""
    edges = [k + 1 for k in edge_bounds(profile, size) if start < k + 1 < end]
    cuts = [float(start)] + [float(e) for e in edges] + [float(end)]
    target = max(1, round((end - start) / size))
    lengths = [b - a for a, b in zip(cuts, cuts[1:])]
    parts = [max(1, round(length / size)) for length in lengths]
    while sum(parts) < target:
        k = max(range(len(parts)), key=lambda i: lengths[i] / parts[i])
        parts[k] += 1
    while sum(parts) > target:
        candidates = [i for i in range(len(parts)) if parts[i] > 1]
        if candidates:
            k = min(candidates, key=lambda i: lengths[i] / parts[i])
            parts[k] -= 1
        else:  # every stretch is a single pixel: merge the shortest one into its neighbour
            k = min(range(len(lengths)), key=lambda i: lengths[i])
            j = k + 1 if k + 1 < len(lengths) else k - 1
            lo, hi = min(j, k), max(j, k)
            lengths[lo:hi + 1] = [lengths[lo] + lengths[hi]]
            parts[lo:hi + 1] = [1]
            cuts.pop(hi)
    bounds: list[float] = []
    for (a, b), n in zip(zip(cuts, cuts[1:]), parts):
        bounds.extend(a + (b - a) * p / n for p in range(n))
    bounds.append(cuts[-1])
    return bounds


def merge_palette(img: np.ndarray, dist: float = 22) -> np.ndarray:
    """Merge near-identical colours (most frequent first) but keep rare distinct ones (gold, teal)."""
    alpha = img[:, :, 3] > 0
    colours, counts = np.unique(img[alpha][:, :3], axis=0, return_counts=True)
    order = np.argsort(-counts)
    palette: list[np.ndarray] = []
    mapping = {}
    for k in order:
        c = colours[k].astype(np.int32)
        match = next((p for p in palette if np.abs(p - c).sum() < dist), None)
        if match is None:
            palette.append(c)
            match = c
        mapping[tuple(colours[k])] = match
    out = img.copy()
    ys, xs = np.where(alpha)
    for y, x in zip(ys, xs):
        out[y, x, :3] = mapping[tuple(img[y, x, :3])]
    print(f"palette: {len(palette)} colours")
    return out

def clean_fringe(img: np.ndarray, keep_below: float = 0.7) -> np.ndarray:
    """Drop bluish-purple pixels on the silhouette edge: leftovers of the background blended
    into the hair by the AI image. The lower part (legs, dark-blue jeans) is left alone."""
    out = img.copy()
    h, w, _ = img.shape
    for _ in range(2):
        alpha = out[:, :, 3] > 0
        for y in range(int(h * keep_below)):
            for x in range(w):
                if not alpha[y, x]:
                    continue
                edge = any(not (0 <= y + dy < h and 0 <= x + dx < w and alpha[y + dy, x + dx]) for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)))
                r, g, b = (int(v) for v in out[y, x, :3])
                if edge and b > r + 6 and r + g + b < 260:
                    out[y, x] = 0
    return out


def trim(img: np.ndarray) -> np.ndarray:
    alpha = img[:, :, 3] > 0
    ys, xs = np.where(alpha)
    return img[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def main() -> None:
    global COLS, ROWS
    sheet_path, out_dir = sys.argv[1], Path(sys.argv[2])
    COLS, ROWS = LAYOUTS[sys.argv[5] if len(sys.argv) > 5 else "lei"]
    out_dir.mkdir(parents=True, exist_ok=True)
    sheet = np.array(Image.open(sheet_path).convert("RGB"))
    cells = cell_images(sheet)

    # 1) one block size for the whole sheet
    size = float(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3] not in ("", "-") else estimate_size([cells["down-0"], cells["left-0"], cells["up-0"]])
    print(f"block size {size:.2f}px")

    # 2) sample every cell on its own grid offset, background keyed by flood fill
    frames = {}
    for name, cell in cells.items():
        ox, oy = edge_offsets(cell, size)
        frames[name] = trim(clean_fringe(sample(cell, size, ox, oy, background_mask(cell, background_of(cell)))))
        print(f"  {name}: {frames[name].shape[1]}x{frames[name].shape[0]}")

    # 3) pack bottom-aligned, then one shared palette for all frames
    fw = max(f.shape[1] for f in frames.values())
    fh = max(f.shape[0] for f in frames.values())
    fw += fw % 2
    names = list(frames)
    atlas = np.zeros((fh, fw * len(names), 4), dtype=np.uint8)
    for k, name in enumerate(names):
        f = frames[name]
        x = k * fw + (fw - f.shape[1]) // 2
        y = fh - f.shape[0]
        atlas[y : y + f.shape[0], x : x + f.shape[1]] = f
    final = merge_palette(atlas, float(sys.argv[4]) if len(sys.argv) > 4 and sys.argv[4] not in ("", "-") else 34)
    Image.fromarray(final, "RGBA").save(out_dir / "player.png")
    (out_dir / "player.json").write_text(json.dumps({"frameWidth": fw, "frameHeight": fh, "frames": names}, indent=2))
    preview = Image.new("RGBA", (final.shape[1] * 8, final.shape[0] * 8), (44, 38, 50, 255))
    preview.alpha_composite(Image.fromarray(final, "RGBA").resize((final.shape[1] * 8, final.shape[0] * 8), Image.NEAREST))
    preview.save(out_dir / "preview_x8.png")
    print(f"frames {fw}x{fh}, {len(names)} frames -> {out_dir / 'player.png'}")


if __name__ == "__main__":
    main()
