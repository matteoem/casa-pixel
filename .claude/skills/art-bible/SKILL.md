---
name: art-bible
description: "Write or update this project's Art Bible: the visual rules that keep every new asset, screen and animation coherent (pillars, mood, references, exact palette, shape language, typography, animation and feedback rules, what NOT to do). Use when the user asks for the art bible or visual direction, or before a feature whose look is not covered by it yet."
argument-hint: "[section to (re)write]"
---

# Art Bible

Adapted from Donchitos/Claude-Code-Game-Studios (`art-bible`, MIT). Changes for this project:
no framework config script, no `art-director` agents, no `design/gdd` or `project.yaml`, no
forced model. The method is kept: one decision at a time, options proposed, the user decides,
each section approved and written before the next, checked through the lenses in `references/`.

**The user makes the artistic choices.** You propose 2-4 concrete options with your
recommendation; you never invent the direction and you never write a section they have not
approved. Ask one question at a time.

## Where it lives

The path is the one named in CLAUDE.md, section "Design workflow". Nothing personal goes into a
file tracked by the public repo (CLAUDE.md, "Repo pubblico"): names, photos, private references
belong in `reference/`.

## Step 0: read what already exists (never ask what the project already says)

- CLAUDE.md "Convenzioni" (pixel art rules), `src/art/ramps.ts` (the material ramps: these ARE the
  palette, quote their exact hex values), the CSS tokens at the top of `src/style.css`, fonts in use.
- The private design doc (`reference/docs/DESIGN.md`) and the design pillars file if present.
- A few screenshots of the game as it is now (the pilot: `node tools/drive.mjs "<params>" "shot <name>"`).

If an Art Bible already exists, list its sections as Complete / Empty / Placeholder and work only
on the incomplete ones, or on the one the user named.

## Sections

1. **Visual identity**: one line that settles any doubt, plus 2-3 principles, each with a test
   ("when X is unclear, choose Y"). Tied to the design pillars.
2. **Mood**: per game state (home by day and by night, kitchen, the lake, the Hall of Fame,
   menus, rewards): emotion, light, 3-5 adjectives, energy.
3. **References**: 3-5 sources; for each, exactly what to take and what to avoid.
4. **Palette**: exact values, by role and by material ramp; UI palette vs world palette; which
   meanings colour carries and what backs them up (shape, icon, text) for colour-blind players.
5. **Shape language**: silhouettes, outline, proportions, how big things are on the 16 px grid,
   what draws the eye and what recedes.
6. **Typography and UI**: fonts, sizes, hierarchy, panels, icons (read `references/lens-ux-designer.md`).
7. **Animation and feedback**: what moves, how long, easing, frame counts, particles, sound
   pairing, how strong a reward is versus a routine action (pair with the `game-feel` skill).
8. **Asset standards**: sizes, frame grids, sheets, naming, pipeline limits (read
   `references/lens-technical-artist.md`).
9. **What NOT to do**: the concrete mistakes to refuse.

## Per section

Question -> options (with a recommendation) -> the user's decision -> draft (apply
`references/lens-art-director.md`) -> show it -> the user approves -> write that section only.
Surface conflicts (art vs readability, art vs technical limits) as a choice; never settle them
silently.

## Close

Re-read the file on disk and check it against the lens: every section present and consistent,
each one ruling options out. Report the verdict (APPROVE / CONCERNS [sections]) and name any
section left out of this run.
