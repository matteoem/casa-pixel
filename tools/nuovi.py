"""Adds new pictures to the game: drop images in a folder, run one command.

    npm run nuovi            (= python tools/nuovi.py && npm run seal)

Folders (all in reference/, private; created on first run):

    reference/nuovi/poster/     each image becomes a poster for the shop
        gatto-sul-divano.jpg        -> "Gatto sul divano", default price
        gatto-sul-divano__60.jpg    -> same, price 60 monetine
        regalo-noi-due.jpg          -> a present: already hers, hung on the wall
    reference/nuovi/galleria/   each photo goes to the Galleria
        al-mare.jpg                 -> unlocks at the next free level
        al-mare__14.jpg             -> unlocks at level 14
    reference/nuovi/palline/    the photo balls of the Christmas tree, listed in palline.md:
        one row per photo "file name | who sent it | story (optional)", in the order they come out;
        a story added later is picked up on the next run

Images already imported (same name) are skipped, so the folders can keep everything.
Converted pictures go to reference/content/, entries are appended to bundle.json (its
formatting is kept), and reference/nuovi/anteprima.png shows how they look in pixels.
"""

import json
import os
import re
import sys
import unicodedata
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from pixel_photo import pixelate  # noqa: E402

# CASA_REFERENCE: another folder with the same layout (used to try the tool on a copy)
ROOT = Path(os.environ.get("CASA_REFERENCE") or Path(__file__).resolve().parent.parent / "reference")
INBOX = ROOT / "nuovi"
BUNDLE = ROOT / "content" / "bundle.json"
IMAGES = {".jpg", ".jpeg", ".png", ".webp"}
DEFAULT_PRICE = 40

README = """Butta qui le immagini, poi lancia:  npm run nuovi

poster/    diventano poster del Negozio
           amicizia-cugina-2.jpg -> foto incorniciata che la cugina porta al 2o cuore (lui/cugina/amica, 1-3)
           gatto.jpg          -> prezzo normale
           gatto__60.jpg      -> costa 60 monetine
           regalo-noi.jpg     -> e' un regalo: gia' suo, appeso al muro
galleria/  vanno nella Galleria
           mare.jpg           -> si sblocca al prossimo livello libero
           mare__14.jpg       -> si sblocca al livello 14
palline/   le palline con le foto per l'albero di Natale
           le foto + palline.md: una riga per foto, nell'ordine in cui escono
           mare | Giulia | La storia dietro la foto (facoltativa)

Le immagini gia' importate vengono saltate: puoi lasciarle qui.
Dopo: controlla anteprima.png, poi pubblica.
"""


def parse(stem: str) -> tuple[str, str, int | None, bool]:
    """'regalo-gatto-sul-divano__60' -> (id, title, number, gift)."""
    gift = stem.lower().startswith("regalo-")
    if gift:
        stem = stem[len("regalo-"):]
    number = None
    m = re.match(r"^(.*?)__(\d+)$", stem)
    if m:
        stem, number = m.group(1), int(m.group(2))
    words = re.sub(r"[-_]+", " ", stem).strip()
    title = words[:1].upper() + words[1:]
    ascii_ = unicodedata.normalize("NFKD", words).encode("ascii", "ignore").decode().lower()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_).strip("-") or "senza-nome"
    return slug, title, number, gift


def one_line(e: dict) -> str:
    """Same style as the hand-written entries: { "id": "x", "title": "y" }."""
    return "{ " + ", ".join(f"{json.dumps(k)}: {json.dumps(v, ensure_ascii=False)}" for k, v in e.items()) + " }"


def append_to_array(text: str, key: str, entries: list[dict], nl: str = "\n") -> str:
    """Appends one-line JSON entries to the array `key`, keeping the file's formatting."""
    if not entries:
        return text
    start = text.index(f'"{key}": [') + len(f'"{key}": [')
    depth, i, in_str = 1, start, False
    while depth:
        ch = text[i]
        if in_str:
            if ch == "\\":
                i += 1
            elif ch == '"':
                in_str = False
        elif ch == '"':
            in_str = True
        elif ch in "[{":
            depth += 1
        elif ch in "]}":
            depth -= 1
        i += 1
    close = i - 1
    body = text[start:close].rstrip()
    lines = f",{nl}".join("    " + one_line(e) for e in entries)
    sep = f",{nl}" if body.strip() else nl
    return text[:start] + body + sep + lines + nl + "  " + text[close:]


def set_array(text: str, key: str, entries: list[dict], nl: str = "\n") -> str:
    """Writes the whole array `key` (one-line entries), adding it at the end if missing."""
    body = f",{nl}".join("    " + one_line(e) for e in entries)
    block = f'"{key}": [{nl}{body}{nl}  ]' if entries else f'"{key}": []'
    head = f'"{key}": ['
    if head not in text:
        last = text.rindex("}")
        return text[:last].rstrip() + f",{nl}  " + block + nl + text[last:]
    start = text.index(head)
    i, depth, in_str = start + len(head), 1, False
    while depth:
        ch = text[i]
        if in_str:
            if ch == "\\":
                i += 1
            elif ch == '"':
                in_str = False
        elif ch == '"':
            in_str = True
        elif ch in "[{":
            depth += 1
        elif ch in "]}":
            depth -= 1
        i += 1
    return text[:start] + block + text[i:]


BALLS_README = """# Palline con le foto per l'albero di Natale
#
# Una riga per foto, nell'ordine in cui escono:  nome del file (senza estensione) | da chi | storia
# La storia e' facoltativa: senza, si vedono solo la foto e chi l'ha mandata.
# Solo nomi di battesimo. Le righe che iniziano con # sono ignorate. Esempio:
#
# mare | Giulia | Quella volta al mare che...
"""


def balls(text: str, nl: str, previews: list) -> tuple[str, list[str]]:
    """The photo balls: palline.md says which photos, who sent them and their stories."""
    folder = INBOX / "palline"
    folder.mkdir(parents=True, exist_ok=True)
    listing = folder / "palline.md"
    if not listing.exists():
        listing.write_text(BALLS_README, encoding="utf-8")
    files = {parse(f.stem)[0]: f for f in images(folder)}
    out = ROOT / "content" / "palline"
    out.mkdir(parents=True, exist_ok=True)
    entries, report = [], []
    for row in listing.read_text(encoding="utf-8").splitlines():
        if not row.strip() or row.lstrip().startswith("#") or "|" not in row:
            continue
        cols = [c.strip() for c in row.split("|")]
        bid, sender, story = parse(cols[0])[0], cols[1] if len(cols) > 1 else "", "|".join(cols[2:]).strip()
        src = files.get(bid)
        if not src:
            report.append(f"pallina  {bid}: manca la foto in palline/")
            continue
        if not sender:
            report.append(f"pallina  {bid}: manca chi l'ha mandata (seconda colonna)")
            continue
        small, big = out / f"{bid}.png", out / f"{bid}-big.png"
        if not small.exists():
            # round, pixelated: the photo on the ball (transparent outside the circle)
            pic = pixelate(str(src), 24, 32, 0.4).convert("RGBA")
            for y in range(24):
                for x in range(24):
                    if (x - 11.5) ** 2 + (y - 11.5) ** 2 > 11.5 ** 2:
                        pic.putpixel((x, y), (0, 0, 0, 0))
            pic.save(small)
            look = pixelate(str(src), 72, 32, 0.4)
            look.save(big)
            previews.append((f"pallina: {bid} da {sender}", look))
        entry = {"id": bid, "from": sender, "src": f"content/palline/{bid}.png", "big": f"content/palline/{bid}-big.png"}
        if story:
            entry["story"] = story
        entries.append(entry)
        report.append(f"pallina  {bid} da {sender}{' (con storia)' if story else ''}")
    listed = {e["id"] for e in entries}
    for bid in files:
        if bid not in listed and not any(bid in r for r in report):
            report.append(f"pallina  {bid}: non e' in palline.md, saltata")
    return set_array(text, "ornaments", entries, nl), report


def images(folder: Path) -> list[Path]:
    folder.mkdir(parents=True, exist_ok=True)
    return sorted(p for p in folder.iterdir() if p.suffix.lower() in IMAGES)


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    INBOX.mkdir(parents=True, exist_ok=True)
    (INBOX / "LEGGIMI.txt").write_text(README, encoding="utf-8")
    with open(BUNDLE, encoding="utf-8", newline="") as f:  # keep its line endings
        text = f.read()
    nl = "\r\n" if "\r\n" in text else "\n"
    bundle = json.loads(text)
    shop_ids = {s["id"] for s in bundle.get("shop", [])}
    gallery_ids = {g["id"] for g in bundle.get("gallery", [])}
    next_level = max([g["level"] for g in bundle.get("gallery", [])] + [1]) + 1

    new_shop: list[dict] = []
    new_gallery: list[dict] = []
    previews: list[tuple[str, Image.Image]] = []

    for src in images(INBOX / "poster"):
        pid, title, price, gift = parse(src.stem)
        if pid in shop_ids:
            continue
        # a friend's framed photo for a full heart: amicizia-<lui|cugina|amica>-<1|2|3>
        friend = re.match(r"^amicizia-(lui|cugina|amica)-([123])$", pid)
        out = ROOT / "content" / "poster"
        out.mkdir(parents=True, exist_ok=True)
        small, big = pixelate(str(src), 16, 16, 0.5), pixelate(str(src), 64, 32, 0.5)
        small.save(out / f"{pid}.png")
        big.save(out / f"{pid}-big.png")
        entry = {"id": pid, "title": title, "price": 0 if gift else (price or DEFAULT_PRICE), "src": f"content/poster/{pid}.png", "big": f"content/poster/{pid}-big.png"}
        if gift:
            entry["gift"] = True
        if friend:
            entry.update({"title": "Una foto insieme", "price": 0, "friend": friend.group(1), "heart": int(friend.group(2))})
        new_shop.append(entry)
        shop_ids.add(pid)
        previews.append((f"poster: {title}{' (regalo)' if gift else ''}{' (cuore ' + friend.group(2) + ')' if friend else ''}", big))
        previews.append(("  al muro", small))

    for src in images(INBOX / "galleria"):
        gid, title, level, _ = parse(src.stem)
        if gid in gallery_ids:
            continue
        out = ROOT / "content" / "galleria"
        out.mkdir(parents=True, exist_ok=True)
        pic = pixelate(str(src), 72, 32, 0.35)
        pic.save(out / f"{gid}.png")
        lvl = level or next_level
        next_level = max(next_level, lvl + 1)
        new_gallery.append({"id": gid, "title": title, "level": lvl, "src": f"content/galleria/{gid}.png"})
        gallery_ids.add(gid)
        previews.append((f"galleria: {title} (livello {lvl})", pic))

    before = text
    text, ball_report = balls(text, nl, previews)
    for line in ball_report:
        print(line)
    if not new_shop and not new_gallery and text == before:
        print("Niente di nuovo in reference/nuovi/ (poster/, galleria/, palline/).")
        return
    text = append_to_array(text, "shop", new_shop, nl)
    text = append_to_array(text, "gallery", new_gallery, nl)
    json.loads(text)  # never write a broken bundle
    with open(BUNDLE, "w", encoding="utf-8", newline="") as f:
        f.write(text)
    if not previews:
        return

    # preview: every new picture enlarged with nearest-neighbour, like in the game
    tiles = [(label, im.resize((im.width * (8 if im.width <= 16 else 3),) * 2, Image.NEAREST)) for label, im in previews]
    w = max(t.width for _, t in tiles) + 20
    sheet = Image.new("RGB", (w * min(4, len(tiles)), (max(t.height for _, t in tiles) + 20) * ((len(tiles) + 3) // 4)), (28, 23, 32))
    for k, (_, t) in enumerate(tiles):
        sheet.paste(t, ((k % 4) * w + 10, (k // 4) * (sheet.height // ((len(tiles) + 3) // 4)) + 10))
    sheet.save(INBOX / "anteprima.png")

    for e in new_shop:
        print(f"poster   {e['title']}  ({'regalo' if e.get('gift') else str(e['price']) + ' monetine'})")
    for e in new_gallery:
        print(f"galleria {e['title']}  (livello {e['level']})")
    print(f"Anteprima: {INBOX / 'anteprima.png'}")


if __name__ == "__main__":
    main()
