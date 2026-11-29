"""Portrait underlay: crop a photo, shrink it to a small square and snap it to the game palette.

It is a tracing guide for hand-drawn portraits (proportions, where eyes and mouth sit),
never the final art. Output stays in reference/ (private, not in git).

    python tools/underlay.py <photo> <left> <top> <size> <out_prefix> [pixels=64]

Writes <out_prefix>.png (the underlay, 1:1) and <out_prefix>_x8.png (magnified, for looking at it).
"""

import re
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent


def palette_from_ramps() -> list[tuple[int, int, int]]:
    text = (ROOT / "src" / "art" / "ramps.ts").read_text(encoding="utf-8")
    colors = re.findall(r"'#([0-9a-fA-F]{6})'", text)
    return [tuple(int(c[i : i + 2], 16) for i in (0, 2, 4)) for c in colors]


def main() -> None:
    photo, left, top, size, out = sys.argv[1], *map(int, sys.argv[2:5]), sys.argv[5]
    pixels = int(sys.argv[6]) if len(sys.argv) > 6 else 64
    im = ImageOps.exif_transpose(Image.open(photo)).convert("RGB")
    im = im.crop((left, top, left + size, top + size)).resize((pixels, pixels), Image.LANCZOS)

    pal_img = Image.new("P", (1, 1))
    flat = [v for rgb in palette_from_ramps() for v in rgb]
    pal_img.putpalette(flat + [0] * (768 - len(flat)))
    snapped = im.quantize(palette=pal_img, dither=Image.Dither.NONE).convert("RGB")

    snapped.save(f"{out}.png")
    snapped.resize((pixels * 8, pixels * 8), Image.NEAREST).save(f"{out}_x8.png")
    print(f"wrote {out}.png and {out}_x8.png")


if __name__ == "__main__":
    main()
