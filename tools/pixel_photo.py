"""Turn a photo into a small retro picture for the in-game gallery.

    python tools/pixel_photo.py <photo> <out.png> [size=72] [colors=32] [focus=0.35]

Square crop around the vertical `focus` point (0 = top, 1 = bottom; faces are usually in the
upper third), shrink to `size` px, reduce to `colors` colours with a light ordered dither.
Output stays in reference/ (private) and reaches the game only through the encrypted bundle.
"""

import sys

from PIL import Image, ImageEnhance, ImageOps


def pixelate(src: str, size: int = 72, colors: int = 32, focus: float = 0.35) -> Image.Image:
    """The conversion itself (also used by tools/nuovi.py)."""
    im = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    side = min(im.width, im.height)
    left = (im.width - side) // 2
    top = int(max(0, min(im.height - side, im.height * focus - side / 2)))
    im = im.crop((left, top, left + side, top + side)).resize((size, size), Image.LANCZOS)
    im = ImageEnhance.Color(im).enhance(1.15)
    im = ImageEnhance.Contrast(im).enhance(1.08)
    return im.quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).convert("RGB")


def main() -> None:
    src, out = sys.argv[1], sys.argv[2]
    size = int(sys.argv[3]) if len(sys.argv) > 3 else 72
    colors = int(sys.argv[4]) if len(sys.argv) > 4 else 32
    focus = float(sys.argv[5]) if len(sys.argv) > 5 else 0.35
    pixelate(src, size, colors, focus).save(out)
    print(f"{src} -> {out} ({size}x{size}, {colors} colours)")


if __name__ == "__main__":
    main()
