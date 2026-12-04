# Art Bible — Casa Pixel

The visual rules every new asset, screen, animation and effect follows. Assets are generated
outside (the prompts quote this file), imported and checked against it; UI, animation and
effects are code and follow it directly. Nothing personal lives here (CLAUDE.md, "Repo pubblico").

Status: complete, approved section by section by the project owner (2 Dec 2026).

## 1. Visual identity

> **"A Stardew house seen through Animal Crossing's eyes."**
> Stardew's material and warmth (wood, yellow light, lots of small objects with a ground
> shadow); Animal Crossing's shapes and soul (round, funny, never threatening).

**Principles**

1. **Everything is an object you could touch.** World and interface have material: paper, wood,
   cloth, stickers; dark brown outline and a shadow.
   *Test:* if an element looks like an app screen (flat, grey, generic), it is redone as an object.
2. **Warm and round.** Earth tones and yellow light by default; cold colours (blues, violets)
   only where there is magic or night. Soft shapes, no aggressive spikes.
   *Test:* if an asset or effect could sit in an action game, it is off-style.
3. **Handmade, never a template.** Every asset is made for this game, at the game's scale (crisp
   pixels, 16 px grid).
   *Test at import:* a 1-game-pixel outline, no blur, the right size for where it goes. If it
   fails, it is regenerated with a corrected prompt instead of being "fixed".

## 2. Mood

Indoors is never dark: evening changes the windows and lamps, not the room's readability. Only
the garden is tinted by the hour.

| Place / moment | Emotion | Light | Words | Energy |
|---|---|---|---|---|
| Home by day | "I'm home" | warm, yellow from the windows | welcoming, tidy, alive | calm |
| Home in the evening | cosy end of day | yellow lamps, night-blue windows, never dark | gathered, soft, intimate | slow |
| Kitchen | a happy little workshop | full, warm | fragrant, busy, colourful | cheerful, rhythmic |
| Garden | open air, a breath | follows the hour: golden by day, blue and lanterns at night | fresh, green, bright | calm |
| Lake (magic world) | calm wonder | teal twilight, small blue lights | dreamy, mysterious but kind | contemplative |
| Hall of Fame and golden wing | pride, "look how much I did" | violet crystals, braziers, gold | solemn but playful, sparkling | still, like a museum |
| Phone and menus | the everyday tool | neutral, light paper | clean, readable, friendly | quick |
| Rewards (gifts, trophies, fish) | surprise and joy | rays, sparkles, the rarity colour | festive, generous | short peak, then calm |
| Dialogs and chat | closeness | the room's own, no effects | intimate, simple | slow |

**Rule:** high energy exists only as a **short peak** (a reward, a catch) and returns to calm
right away. Nothing stays frantic (pillar: cozy).

## 3. References

| Reference | Take | Avoid |
|---|---|---|
| Stardew Valley (interiors) | the warmth of wood and yellow light, many small objects, ground shadows, the 3/4 top-down view | copying tiles or sprites, overly rich shading, the scrolling camera (our rooms are fixed screens) |
| Animal Crossing | round shapes, funny creatures, the joy of collections (fishing, the Bestiario), gentle rewards, the "I caught a…!" moment | the 3D look, any recognisable character or icon, anything that reads as copied |
| GBA-era RPGs (Pokémon, Zelda: The Minish Cap) | one room = one screen, D-pad + A/B, readable 16 px tiles, speech balloons over heads | those consoles' limited colours, hard black outlines (ours are dark brown) |
| The prompts' style reference (`reference/prompts/stile-nuovo.jpg`, private, attached to every prompt) | the rendering already chosen for generated sprites | it is the norm, not an inspiration |

## 4. Palette

**World (tiles and pieces drawn in code): only the material ramps of `src/art/ramps.ts`.** A ramp
is one material from dark to light (4-6 steps); shading uses its steps, never new colours.
Outline `#2a1719` (very dark warm brown, never black). Examples:

| Ramp | Dark -> light |
|---|---|
| Wood | `#4a2621` `#6e3a27` `#94532f` `#b8703c` `#d8924f` `#efbb77` |
| Green velvet | `#1d3530` `#2b4f43` `#3b6b55` `#538a69` `#78ab80` |
| Brass / gold | `#7a4a14` `#b47b23` `#e3ae3d` `#fde07a` |
| Night blue | `#141631` `#232c58` `#36508a` `#5b83bf` `#9bc0ea` |
| Warm light (glow) | `#ffd27a` `#ffe9ad` `#fffbe6` |

The full list (19 ramps: wood, cotto, plaster, velvet, wine, brass, skin, hair, metal, leaves,
blue, light, terracotta, cream) is the source of truth; this table does not replace it.

**Generated sprites keep the generator's colours** (decided 2 Dec 2026: no recolouring). The
style reference attached to every prompt keeps them close. *Check at import:* the outline must
be a dark warm brown (today's sheets: `#3f1b07`-`#4a2008`); a black or purple outline means the
sheet drifted and is regenerated with a corrected prompt.

**Light is a veil, never a recolour.** Sun on the floor, lit windows and glass at night, the
glow of a fire: translucent layers of the warm-light (or night-blue) ramp laid over the sprites,
never their pixels changed. The same sprite works by day and by night.

**Interface (CSS tokens in `src/style.css`):** ink `#181425`, plum `#3e2731`, paper `#ead4aa`,
light paper `#fff6e3`, wood `#b86f50`, dark wood `#733e39`, gold `#feae34`. New UI colours are
added as tokens, never as loose hex values.

**The UI's status colours** are the one exception to "only the ramps": a few tokens with a name
and a single meaning, today `--todo` `#c0533f` (still to do) and `--done` `#5e8a3c` (all done),
always with a backup (a number, a ✓). A new meaning gets a new token, not a borrowed one.

**Meanings carried by colour (never by colour alone):**

| Meaning | Colour | Backup |
|---|---|---|
| common | no aura | name |
| uncommon | blue `#6ad0ff` | name |
| rare | violet `#c77dff` | ✦ |
| legendary | gold `#ffd84a`, pulsing | ✦✦✦ |
| magic (portals, lake) | teal and blue light | the place itself |
| warm / home | yellow light | — |

Cold colours (blue, violet) appear only for magic, night or rarity.

## 5. Shape language

- **Grid:** 16x16 tiles, character 16x23. Furniture covers whole tiles (1, 2, 3 wide); small
  objects on surfaces 8-16 px; trophies 12-16 px wide.
- **View:** 3/4 top-down, light from the top left, a ground shadow under everything that stands
  on the floor.
- **Outline:** 1 game pixel, dark warm brown, on everything that moves or can be touched. Floors
  and walls have none.
- **Shapes:** round and soft, rounded corners. Creatures have round eyes with a white glint and
  a blush on the cheeks.
- **Hierarchy:** the eye goes to her first, then to what can be interacted with, then to the
  furniture. Backdrops (walls, floor) stay low-contrast.
- **Menu-only images** (fish in the Bestiario, dishes, gifts out of the box) may be more detailed
  than the world (smaller pixels), **as long as everything on the same screen has the same pixel
  size**. Anything that stands in a room follows the world grid.
- **Small things drawn in code** (butterflies, grass tufts, steam puffs, the fishing float and
  splash) are stand-ins until a generated sprite exists: they follow the same rules (ramps,
  outline, world grain) and are replaced by a drawing, never kept because "they are only code".

## 6. Typography and UI

**Art view**
- One font, **Jersey 15** (pixel font), everywhere.
- Panels are objects: light paper, wooden header, rounded corners, dark outline. The phone is a
  dark blue frame with a paper-coloured screen.
- App icons: 32x32 pixel art, a rounded coloured tile with one simple symbol.
- Rewards: big gold title with a brown outline, a smaller white line below.
- On-screen buttons: D-pad, A, B and the phone, like a Game Boy. No other shortcuts.

**UX view**
- Every screen works with the D-pad + A/B alone, and by touch; something is always selected.
- Nothing relies on colour alone (see the palette's meanings table).
- **Text size, two levels** (unit: `--px`): **information** (what happened, what you got, what
  to do) is never below `--px * 6`; below 6 only **secondary hints** ("tocca o A",
  "◀ ▶ sfoglia"). An important sentence that does not fit goes into the title, not into a
  smaller line.
- The player always knows what happened and why: every reward names what it is and where it went.

**Collections** (the Bestiario, the trophies, any later one) share one template:
- *Top:* the collection bar: name, gold bar, "N/total".
- *Index:* everything in one view, a numbered grid or a shelf. What she does not have yet is a
  **dark silhouette**, never an empty box. The selected item has a **gold outline**.
- *Page:* left, the object in its place (the fish in its tank, the trophy on its pedestal).
  Right, in this order: name; a status pill (rarity, "Vinto!", "Da vincere"); its line, or a
  hint while it is unknown; a card with the numbers (record, first time, how far she is); at
  the bottom "◀ ▶ sfoglia · B …". ◀ ▶ leaf through like a book, B goes back to the index on
  the same item.

**Everything is an object, menus too:** the quiz is a sheet on a wooden desk; gallery photos
are framed pictures, the ones still locked are empty frames with their level; trophies stand on
wooden shelves with a name plate.

**Correcting an answer:** the chosen answer stays neutral until it is corrected; then green
(`--right`) if right, red (`--wrong`) if wrong, the right one outlined in green, and a stamp
"GIUSTO!" / "SBAGLIATO", so colour is never the only signal.

**Empty states:** a pixel-art picture and one line, never a paragraph; no emoji where a drawing
exists.

**Buttons and indicators:** one button style; a button is as wide as its text, in a row, never
full width on its own. Every indicator has its label (the hearts say "cuori"). The same symbol
never means two things in one row.

**Warnings** about her progress (saved only on this phone, a newer copy online) go **at the
top** of the screen, not at the bottom.

**One thing at a time on screen:** the dialog finishes first; then the celebrations (trophy,
full day, level) **in line, one at a time**, never over a dialog, a window or another
celebration (the open phone is the exception: a celebration sits on top of it). A toast never
shows over a celebration: it waits for it to go.

## 7. Animation and feedback

Pair with the `game-feel` skill. This section sets the scale and the direction to grow in, and
the rules of what already moves.

**Intensity scale** (the more an event matters, the more channels it uses):

| Level | Examples | Duration | Channels |
|---|---|---|---|
| Everyday | open a menu, select, close | ≤ 0.2 s | minimal motion + click |
| Small | right answer, a coin, a duplicate piece | ~0.3 s | a pop + small sparkle + sound |
| Gift | a new object, a fish, a new piece | 1-2.5 s, not skippable before it ends | box or creature, rays, sparkles, sound, rarity colour |
| Big | legendary, full book, trophy, full collection | as Gift + pulsing gold aura | everything, once |

Today's reference timings: the gift box wobbles 3 times, opens at ~1 s, the prize rises in
0.8 s, "tocca o A" appears at 2.6 s; the legendary aura pulses every 1.6 s; walking is 3 poses
per direction.

**Rules:** every effect returns to rest; animations never change game data; energy is only a
short peak (section 2); new character poses use few frames (3-5), seen from behind when possible.

**The cozy vocabulary** (where to grow, not a to-do list):
- small signs of life: breathing/bobbing when she stands still, swaying leaves and lanterns,
  glinting water;
- balloons over the head: "!", hearts, notes, the idea bulb (they exist: use them more);
- soft squash: an object picked up or put down squashes and springs back;
- water and gentle particles: splashes, widening rings, steam from the pot, dust behind the vacuum;
- action poses with few frames: casting the rod, stirring, watering (3-5 frames).

**Signs of life: the rules** (decided while making the world move, Dec 2026):
- **Slow rhythms.** Everything ambient takes seconds, not frames: she breathes every ~2.5 s when
  standing still (slower when tired), glints fade in about a second and wait a few before the next.
  **Nothing blinks fast**: a quick flicker reads as a bug (the lake glints, fixed).
- **One wind.** Ivy, grass tufts, hanging clothes and hedges move with the same gusts, every few
  seconds, never each on its own clock.
- **Fires in magic places are always lit** (the brazier, the lake lantern, blue flame); the
  fireplace keeps embers. Home fires follow the time of day.
- **Day and night have their own life:** butterflies and cloud shadows by day, fireflies and a
  lit door at night; steam only when a meal is due.
- **"Meno animazioni"** (Settings, and the phone's reduced-motion setting): the decorative motion
  stops and the micro-shake goes; whatever carries information stays (the "!" of the fish, the
  rings on the water).

**Screen shake:** only a **micro-shake of 1-2 px, at most ~0.3 s**, for a **physical tension**
(the fish pulling the line, Animal Crossing style). Never on rewards, never as an impact, never
repeated. The one other tension allowed: the **edge of a channel in "Segui il volo" trembles 1 px,
lit in the rarity colour, only while her finger is on its head** (the edge alone, never the
screen; decided 4 Dec 2026, `docs/feel/segui-il-volo.json`). "Meno animazioni" stops both.

**Never:** impact frames, full-screen flashes, slow motion, giant slamming text, continuous
trembling, action-game effects.

## 8. Asset standards

**Groups and sizes** (`src/assets/sprites/<group>/<name>.png`):

| Group | What | Size |
|---|---|---|
| `furniture` | furniture and room objects | whole tiles (16 px multiples), world grain |
| `ingredients`, `ui` | ingredients, kitchen tools, app icons | 32 px |
| `dishes`, `stages` | finished and halfway dishes | 40 px |
| `pieces` | toppings dropped on a plate | 12 px |
| `emotes` | balloons over the head | 20 px |
| `fish` | Bestiario creatures | the sheet's grain, menus only |

**Character sheets:** `src/assets/player.png`, cells of 16x23 (the walk, 3 poses a direction);
`src/assets/player-rod.png`, cells of 32x32, 4 poses with the rod seen from behind (ready,
wind-up, cast, reel), cut by `tools/cut_rod.py` at the walk's exact scale with the feet on the
same line.

**Sheets** (rules already in the prompts): a regular grid, one object per cell with wide
margins, magenta or transparent background, no text, the size in game pixels written for every
object, **one grain per sheet**.

**Room assets are generated at their true size**: big pixels (each game pixel about 8 sheet
pixels wide). A sheet drawn finer is **regenerated**, not shrunk: shrinking smears it (the lake
trophies, 2 Dec 2026; regenerated at their true size the same month). Menu-only images keep the sheet's grain (section 5).

**Names:** English camelCase, **for ever** (they end up in the saves). Search before naming: a
name already in use (the shop's `gen:aquarium`) must not be reused.

**Pipeline:** prompt in `reference/prompts/` -> sheet in `reference/nuovi/<theme>/` -> cut with
`tools/slice_alpha.py` (transparent) or `tools/slice_glow.py` (dark/glow) -> preview -> import
check (outline, grain, size, name).

**Technical limits:** Phaser 4 on a phone in landscape, 240x160 internal screen, pixel-perfect
scaling. No memory, texture or particle budget has been set yet: not stated, not invented.

## 9. What NOT to do

1. No "app" elements: flat grey panels, generic buttons, stock icons. Everything is paper, wood
   or sticker.
2. No pure black outlines, no anti-aliasing, blur or gradients on sprites.
3. No mixed pixel sizes on the same screen; no room asset shrunk from a sheet drawn too fine.
4. No cold colours without a reason (magic, night, rarity).
5. No action-game effects: impact frames, flashes, slow motion, slamming text, screen shake
   (except the fishing micro-shake).
6. No important information in a small line: if it matters, it goes into the title.
7. No reward that does not say what it is and where it went.
8. No stressful timers, punishments or "you lost" (cozy pillar); events in another style are
   declared as events.
9. No asset name reused or renamed.
10. No recognisable copies of other games: take the spirit, not the drawings.
11. No personal details in the clear in assets or in the public repo: photos and names travel
    only sealed.
12. No "flat" asset called finished: every asset is looked at in the game, with a screenshot,
    before moving on.
13. No grid whose cells overlap or cut the photos: every grid is checked with a screenshot.
14. No apps hidden behind a second page: the phone home shows every app.
15. No two celebrations together, and no celebration over text she is reading.
