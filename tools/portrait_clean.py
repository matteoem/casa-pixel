"""Clean a de-gridded portrait: trim the frame remains, make the background transparent
(flood fill from the edges over light beige pixels), and merge near-identical colours.

    python tools/portrait_clean.py <in.png> <out.png> [trim=1] [colors=28]

Also writes <out>_x8.png on a checkerboard so transparency is visible.
"""

import sys
from collections import deque

from PIL import Image


def is_background(rgb: tuple[int, int, int]) -> bool:
    r, g, b = rgb
    return r > 200 and g > 160 and b > 100 and r - b < 140


def main() -> None:
    src, out = sys.argv[1], sys.argv[2]
    trim = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    colors = int(sys.argv[4]) if len(sys.argv) > 4 else 28
    im = Image.open(src).convert("RGB")
    im = im.crop((trim, trim, im.width - trim, im.height - trim))
    im = im.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).convert("RGBA")
    w, h = im.size
    px = im.load()

    seen = set()
    queue = deque((x, y) for x in range(w) for y in (0, h - 1)) + deque((x, y) for y in range(h) for x in (0, w - 1))
    while queue:
        x, y = queue.popleft()
        if (x, y) in seen or not (0 <= x < w and 0 <= y < h):
            continue
        seen.add((x, y))
        if not is_background(px[x, y][:3]):
            continue
        px[x, y] = (0, 0, 0, 0)
        queue.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))

    im.save(out)
    big = Image.new("RGBA", (w * 8, h * 8))
    for y in range(h * 8):
        for x in range(w * 8):
            big.putpixel((x, y), (60, 52, 66, 255) if ((x // 16) + (y // 16)) % 2 else (44, 38, 50, 255))
    big.alpha_composite(im.resize((w * 8, h * 8), Image.NEAREST))
    big.save(out.replace(".png", "_x8.png"))
    print(f"{w}x{h} -> {out}")


if __name__ == "__main__":
    main()
