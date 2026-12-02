---
name: visual-polish-pass
description: "Aesthetic audit of Casa Pixel at the end of a milestone, or when the user asks whether something looks good, cohesive or polished: screenshots of the real game, a Design Report scored 1-5 per area against the Art Bible, improvements ranked, applied only after the user picks them, then checked. Never touches gameplay."
argument-hint: "[area or screen]"
---

# Visual polish pass

The METHOD of opusgamelabs/game-creator (`design-game` + `game-designer`: audit, Design Report
scored 1-5, improvements, validation), adapted to this project. Their "viral clip" targets
(motion in every frame, frequent screen shake, colour cycling, mandatory 4/5 everywhere) do NOT
apply: the yardstick here is the Art Bible, and a calm area scoring 3 because it is meant to be
calm is correct.

## Rules

- Read the Art Bible and the design pillars first (paths in CLAUDE.md "Design workflow").
  Every score and proposal cites the Art Bible line it follows; where the Art Bible is silent,
  say so and propose adding the rule instead of improvising one.
- Visual and presentation only. Never change logic in `src/core/`, numbers, saves, input
  mapping (Game Boy keys), flow or timing that the gameplay depends on.
- Pixel art rules from CLAUDE.md always hold: 16 px grid, ramps from `src/art/ramps.ts`, dark
  brown outlines, no anti-aliasing, no blur, no gradients on sprites.
- Phone in landscape is the target. Effects must stay cheap (a few dozen particles at most) and
  respect the reduced-motion alternative where the game has one.

## 1. Audit with real screenshots

Use the pilot (`node tools/drive.mjs "<params>" "...; shot <name>"`, dev server running) on the
screens of the milestone, plus the ones it touches: house by day and night, the phone and its
apps, kitchen, a reward (unbox), the lake, dialogs. Use the dev mirror (slot 3) or dev params to
reach real states. Read the PNGs; judge what is on screen, not the code.

## 2. Design Report

| Area | Score 1-5 | Art Bible rule | Notes |
|---|---|---|---|
| Backgrounds and atmosphere | | | |
| Palette | | | |
| Animations and tweens | | | |
| Particles | | | |
| Transitions | | | |
| Typography and UI | | | |
| Juice / feedback | | | |

Then the improvements ranked by visible impact, each in one plain sentence ("the fish rises out
of the box with a bounce instead of sliding up") and its cost. Present the report and STOP: the
user picks what to do.

## 3. Apply what was picked

One improvement at a time, smallest change that does it. Feedback on input or rewards goes
through the `game-feel` skill; menus and HUD through `game-ui-ux`.

## 4. Validate

Same screenshots again, before and after side by side; `check.bat`; `check-monkey` when timing
or overlays changed. Report what changed per area and the new score.
