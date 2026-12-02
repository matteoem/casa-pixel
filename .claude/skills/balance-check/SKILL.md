---
name: balance-check
description: "Check game balance in this project: economy (coins in and out), progression (XP and cooking levels, unlocks), loot and collection pacing (fishing, pieces, Bestiario), streaks and rewards. Use before changing any number, price, chance, threshold or reward, or when the user asks whether something is too fast, too slow, too generous or too stingy."
argument-hint: "[economy|progression|loot|<file>]"
---

# Balance Check

Adapted from Donchitos/Claude-Code-Game-Studios (`balance-check`, MIT). Changes for this project:
no framework config script, no `design/gdd` registry or `assets/data`; it reads the real numbers
where they live here and never writes data on its own.

## No data, no verdict

List the inputs you need and mark each FOUND or ABSENT. A section with no data, or with no
stated target to judge against, is `NOT ASSESSED`: say what is missing. A green result from
nothing scanned is a false pass.

## 1. Domain

From the argument, or ask: **economy** (coin sources and sinks, prices), **progression** (XP and
cooking curves, levels, unlocks, gates like the lake), **loot/collection** (drop chances,
duplicates, time to complete a set), **streaks and rewards**.

## 2. Read the numbers where they live

- Pure logic and constants: `src/core/` (e.g. `economy.ts`, `cooking.ts`, `books.ts`,
  `bestiary.ts`, `trophies.ts`, `streak.ts`, `unlocks.ts`, `gating.ts`).
- Content data: `src/content/` (recipes, catalog, fish).
- Targets and intent: `reference/docs/` (DESIGN.md, feature notes such as `lago-ricette.md`).
- The real player: `reference/saves/lei-ultima.json` (her latest game, via the dev mirror) to
  place her on every curve. Report numbers only, never personal text.

Name every file read in the report.

## 3. Analyse

- Compare each value with its stated target; a value with no target is "no stated range, not judged".
- Economy: map sources and sinks per day of normal play; project a week and a month; look for
  loops with no sink and items never worth buying.
- Progression: tabulate the curve; find dead zones and spikes; check gates against where she is.
- Collections: expected attempts and days to complete (state the formula: coupon collector with
  unequal odds, chances per attempt, attempts per day).
- The game is a daily study companion: pacing must reward coming back every day; flag anything
  that can be finished in one sitting or that stalls for weeks.

## 4. Report

```
## Balance check: <domain>
### Data read
### Verdict: NOT ASSESSED / HEALTHY / CONCERNS / CRITICAL
### Outliers (value | target | actual | problem)
### Degenerate strategies
### Curve (table)
### Recommendations (priority | issue | fix | effect)
```

Verdict by the worst finding: CRITICAL (a dominant strategy, a stalled or impossible
progression, a loop with no sink) > CONCERNS > NOT ASSESSED > HEALTHY.

## 5. After the report

Ask what to do: fix the top issue (change one number, with its test, TDD as CLAUDE.md asks),
save the report under `reference/docs/`, or stop. A number that lives in the saves (an id, a
meaning) follows the "Salvataggi" rules in CLAUDE.md.
