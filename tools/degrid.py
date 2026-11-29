"""Turn "fake pixel art" (an AI image where each art pixel is a fuzzy ~N x N block) into a
true pixel grid: estimate the block size, sample the centre of every block, reduce colours.

    python tools/degrid.py <image> <left> <top> <right> <bottom> <out_prefix> [cell] [colors]

Without `cell` it estimates the block size from where colours change. Writes <out>.png (1:1)
and <out>_x8.png (magnified). The result is a starting point to clean by hand, not final art.
"""

import sys

from PIL import Image


def estimate_cell(im: Image.Image) -> float:
    """Average distance between strong colour edges along rows and columns."""
    px = im.load()
    w, h = im.size
    gaps: list[int] = []
    for horizontal in (True, False):
        lines = range(0, h, 3) if horizontal else range(0, w, 3)
        for line in lines:
            last = None
            n = w if horizontal else h
            for k in range(1, n):
                a = px[k - 1, line] if horizontal else px[line, k - 1]
                b = px[k, line] if horizontal else px[line, k]
                if sum(abs(a[i] - b[i]) for i in range(3)) > 60:
                    if last is not None and 3 <= k - last <= 20:
                        gaps.append(k - last)
                    last = k
    gaps.sort()
    # the smallest common gap is one cell; take the median of the lower half
    lower = gaps[: max(1, len(gaps) // 2)]
    return lower[len(lower) // 2] if lower else 8


def main() -> None:
    path, l, t, r, b, out = sys.argv[1], *map(int, sys.argv[2:6]), sys.argv[6]
    im = Image.open(path).convert("RGB").crop((l, t, r, b))
    cell = float(sys.argv[7]) if len(sys.argv) > 7 else float(estimate_cell(im))
    colors = int(sys.argv[8]) if len(sys.argv) > 8 else 32
    cols = round(im.width / cell)
    rows = round(im.height / cell)
    small = Image.new("RGB", (cols, rows))
    sp = small.load()
    src = im.load()
    for y in range(rows):
        for x in range(cols):
            # median of the block's central 3x3 avoids the blurry block borders
            cx = int((x + 0.5) * im.width / cols)
            cy = int((y + 0.5) * im.height / rows)
            samples = [src[min(im.width - 1, max(0, cx + dx)), min(im.height - 1, max(0, cy + dy))] for dx in (-1, 0, 1) for dy in (-1, 0, 1)]
            sp[x, y] = tuple(sorted(c[i] for c in samples)[4] for i in range(3))
    small = small.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGB")
    small.save(f"{out}.png")
    small.resize((cols * 8, rows * 8), Image.NEAREST).save(f"{out}_x8.png")
    print(f"cell={cell:.2f}px grid={cols}x{rows} -> {out}.png")


if __name__ == "__main__":
    main()
