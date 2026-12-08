"""
The small insects of the lake shores (8-14 px, outline included), made from the museum drawings
(src/assets/sprites/insects/<id>.png and <id>-2.png) into src/assets/sprites/field/: cropped,
shrunk taking the most common colour of each block (no blur, no new colours), outlined again in
dark brown. The size follows the rarity (content/insects.ts): the rarer, the bigger.

  python tools/field_insects.py [preview.png]
"""
import re, sys
from collections import Counter
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'src/assets/sprites/insects'
OUT = ROOT / 'src/assets/sprites/field'
OUTLINE = (42, 23, 25, 255)
# inside size (without the outline) by rarity
INNER = {'comune': 8, 'noncomune': 9, 'raro': 10, 'leggendario': 12}

def kinds():
    # the lake's insects only: the Minuscoli (family 'tiny') are met in the Prato Alto, drawn whole
    txt = (ROOT / 'src/content/insects.ts').read_text(encoding='utf-8')
    return {m.group(1): m.group(3) for m in re.finditer(r"id: '(\w+)'.*?family: '(\w+)'.*?kind: '(\w+)'", txt) if m.group(2) != 'tiny'}

def dark(c):
    return c[0] + c[1] + c[2] < 150

def shrink(im, inner, scale=None):
    im = im.convert('RGBA')
    im = im.crop(im.getbbox())
    w, h = im.size
    s = scale or inner / max(w, h)
    ow, oh = max(1, round(w * s)), max(1, round(h * s))
    px = im.load()
    out = Image.new('RGBA', (ow + 2, oh + 2), (0, 0, 0, 0))
    po = out.load()
    for y in range(oh):
        for x in range(ow):
            x0, x1 = int(x / s), max(int(x / s) + 1, int((x + 1) / s))
            y0, y1 = int(y / s), max(int(y / s) + 1, int((y + 1) / s))
            cols = [px[i, j] for j in range(y0, min(h, y1)) for i in range(x0, min(w, x1))]
            solid = [c for c in cols if c[3] > 128]
            if len(solid) < len(cols) * 0.4:
                continue
            inside = [c[:3] for c in solid if not dark(c)] or [c[:3] for c in solid]
            po[x + 1, y + 1] = Counter(inside).most_common(1)[0][0] + (255,)
    # outline: every empty pixel next to the insect
    filled = {(x, y) for y in range(oh + 2) for x in range(ow + 2) if po[x, y][3]}
    for y in range(oh + 2):
        for x in range(ow + 2):
            if (x, y) in filled:
                continue
            if any((x + dx, y + dy) in filled for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
                po[x, y] = OUTLINE
    return out, s

def main():
    OUT.mkdir(exist_ok=True)
    ks = kinds()
    made = []
    for id_, kind in sorted(ks.items()):
        a = SRC / f'{id_}.png'
        if not a.exists():
            continue
        small, s = shrink(Image.open(a), INNER[kind])
        small.save(OUT / f'{id_}.png')
        b = SRC / f'{id_}-2.png'
        if b.exists():
            # the second pose at the same scale, so the insect does not grow and shrink
            small2, _ = shrink(Image.open(b), INNER[kind], s)
            small2.save(OUT / f'{id_}-2.png')
            made.append((id_, kind, small, small2))
        else:
            made.append((id_, kind, small, None))
    print(len(made), 'insects')
    if len(sys.argv) > 1:
        cols = 10
        cell = 18
        sheet = Image.new('RGBA', (cols * cell * 2, ((len(made) + cols - 1) // cols) * cell), (110, 170, 80, 255))
        for k, (_, _, a, b) in enumerate(made):
            x, y = (k % cols) * cell * 2, (k // cols) * cell
            sheet.alpha_composite(a, (x + 1, y + 1))
            if b:
                sheet.alpha_composite(b, (x + cell, y + 1))
        sheet.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST).save(sys.argv[1])

main()
