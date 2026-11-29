"""Dress the player sprite in other clothes by recolouring, keeping the original light and shade.

The sheet (src/assets/player.png) is one flat image, so we find which pixels are the sweater,
the jeans and the shoes (by colour + position), measure each pixel's shade *within its own
original colour family* (so the sweater's stripes don't leak through as light/dark bands), then
paint the new garment's ramp — solid or patterned — at that shade.

    python tools/outfit_recolor.py debug <out.png>            # garment masks, magnified
    python tools/outfit_recolor.py dress <out_dir> <outfit>   # one recoloured sheet
"""

import colorsys
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SHEET = ROOT / "src" / "assets" / "player.png"
META = json.loads((ROOT / "src" / "assets" / "player.json").read_text())
FW, FH = META["frameWidth"], META["frameHeight"]


def hexset(*codes: str) -> set[tuple[int, int, int]]:
    return {tuple(int(c[i : i + 2], 16) for i in (1, 3, 5)) for c in codes}


# Colour families of the original clothes. Each family = one stripe / material; a pixel's shade
# is its lightness relative to the others in the same family.
SWEATER_FAMILIES = {
    "teal": hexset("#415a65", "#4c6770", "#2e3e4b", "#364c58", "#1e2631", "#6c7872", "#616c62"),
    "beige": hexset("#e1b075", "#d2a36d", "#c58442", "#85553e", "#8b6850", "#b38464"),
    "rust": hexset("#ad3c0e", "#962e0e", "#7f2514", "#bb431f", "#9c2825", "#df7d33"),
    "wine": hexset("#841d2e", "#60051e", "#440c21", "#58142d", "#2f1527", "#6e171b"),
    "grey": hexset("#614f46", "#726053", "#515458"),
}
JEANS = hexset("#272247", "#111829")
SHOES = hexset("#d9bf9b", "#c0a27c", "#977c60", "#ae9376", "#ceb28c", "#3d302e", "#513b35")

# rows (frame coordinates) where each garment can be; the sweater sits under the face
SWEATER_ROWS = (11, 18)
JEANS_ROWS = (15, 22)
SHOES_ROWS = (18, 23)


def lightness(c) -> float:
    return colorsys.rgb_to_hls(*(v / 255 for v in c))[1]


def classify(sheet: np.ndarray) -> np.ndarray:
    """Per pixel: 0 other, 1 sweater, 2 jeans, 3 shoes."""
    h, w, _ = sheet.shape
    cls = np.zeros((h, w), dtype=np.uint8)
    sweater_all = set().union(*SWEATER_FAMILIES.values())
    for y in range(h):
        for x in range(w):
            if sheet[y, x, 3] == 0:
                continue
            c = tuple(int(v) for v in sheet[y, x, :3])
            if c in sweater_all and SWEATER_ROWS[0] <= y < SWEATER_ROWS[1]:
                cls[y, x] = 1
            elif c in SHOES and SHOES_ROWS[0] <= y < SHOES_ROWS[1]:
                cls[y, x] = 3
            elif c in JEANS and JEANS_ROWS[0] <= y < JEANS_ROWS[1]:
                cls[y, x] = 2
    return cls


def shade_levels(sheet: np.ndarray, cls: np.ndarray, label: int, families: dict) -> np.ndarray:
    """-1 (shadow), 0 (base), +1 (light) for every pixel of a garment, relative to its family."""
    levels = np.zeros(cls.shape, dtype=np.int8)
    for fam in families.values():
        ls = sorted(lightness(c) for c in fam)
        lo, hi = ls[len(ls) // 3], ls[(2 * len(ls)) // 3]
        for y, x in zip(*np.where(cls == label)):
            c = tuple(int(v) for v in sheet[y, x, :3])
            if c in fam:
                l = lightness(c)
                levels[y, x] = -1 if l < lo else (1 if l > hi else 0)
    return levels


# ---- garments: a ramp (shadow, base, light) and an optional pattern -----------------------

def solid(ramp):
    return lambda x, y, level: ramp[level + 1]


def plaid(ramp_base, ramp_line, ramp_cross, period=4):
    def paint(x, y, level):
        vx = x % period == 0
        hy = y % period == 1
        ramp = ramp_cross if vx and hy else ramp_line if vx or hy else ramp_base
        return ramp[level + 1]

    return paint


def rgb(code: str):
    return tuple(int(code[i : i + 2], 16) for i in (1, 3, 5))


OUTFITS = {
    "maglione-bordeaux": {"top": solid([rgb("#4a1220"), rgb("#7a1f33"), rgb("#a3354a")])},
    "camicia-quadri": {
        "top": plaid(
            [rgb("#5f7fa8"), rgb("#86a3c7"), rgb("#aac2de")],
            [rgb("#2e4466"), rgb("#3e5a85"), rgb("#56739c")],
            [rgb("#1c2a42"), rgb("#26385a"), rgb("#33496f")],
        )
    },
    "jeans-chiari": {"bottom": solid([rgb("#5d86b5"), rgb("#86aad3"), rgb("#b2cbe6")])},
}


def dress(sheet: np.ndarray, outfit: dict) -> np.ndarray:
    out = sheet.copy()
    cls = classify(sheet)
    if "top" in outfit:
        lv = shade_levels(sheet, cls, 1, SWEATER_FAMILIES)
        for y, x in zip(*np.where(cls == 1)):
            out[y, x, :3] = outfit["top"](x % FW, y, int(lv[y, x]))
    if "bottom" in outfit:
        lv = shade_levels(sheet, cls, 2, {"jeans": JEANS})
        for y, x in zip(*np.where(cls == 2)):
            out[y, x, :3] = outfit["bottom"](x % FW, y, int(lv[y, x]))
    if "shoes" in outfit:
        lv = shade_levels(sheet, cls, 3, {"shoes": SHOES})
        for y, x in zip(*np.where(cls == 3)):
            out[y, x, :3] = outfit["shoes"](x % FW, y, int(lv[y, x]))
    return out


def magnify(img: np.ndarray, k: int = 8) -> Image.Image:
    big = Image.new("RGBA", (img.shape[1] * k, img.shape[0] * k), (44, 38, 50, 255))
    big.alpha_composite(Image.fromarray(img, "RGBA").resize((img.shape[1] * k, img.shape[0] * k), Image.NEAREST))
    return big


def main() -> None:
    sheet = np.array(Image.open(SHEET).convert("RGBA"))
    mode = sys.argv[1]
    if mode == "debug":
        cls = classify(sheet)
        vis = sheet.copy()
        colours = {1: (255, 60, 200), 2: (60, 200, 255), 3: (255, 230, 40)}
        for label, col in colours.items():
            vis[cls == label, :3] = col
        both = np.concatenate([sheet, vis], axis=0)
        magnify(both, 6).save(sys.argv[2])
        print("masks: magenta = top, cyan = bottom, yellow = shoes")
    elif mode == "dress":
        out_dir = Path(sys.argv[2])
        out_dir.mkdir(parents=True, exist_ok=True)
        for name in sys.argv[3:]:
            dressed = dress(sheet, OUTFITS[name])
            Image.fromarray(dressed, "RGBA").save(out_dir / f"{name}.png")
            print(f"{name} -> {out_dir / (name + '.png')}")


if __name__ == "__main__":
    main()
