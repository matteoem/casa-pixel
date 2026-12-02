# Third-party skills

| Skill | Source | Licence | Changes |
|---|---|---|---|
| `game-feel` | [akillness/jeo-skills](https://github.com/akillness/jeo-skills) (`.agent-skills/game-feel`) | MIT (`game-feel/LICENSE`) | removed the `allowed-tools` line (it pre-approved Bash and WebFetch) and `SKILL.toon`; otherwise unchanged |
| `game-ui-ux` | [gamedev-skills/awesome-gamedev-agent-skills](https://github.com/gamedev-skills/awesome-gamedev-agent-skills) (`skills/disciplines/game-ui-ux`) | Apache 2.0 (`game-ui-ux/LICENSE`, `game-ui-ux/NOTICE`) | unchanged |
| `art-bible` | [Donchitos/Claude-Code-Game-Studios](https://github.com/Donchitos/Claude-Code-Game-Studios) (`.claude/skills/art-bible`) | MIT (`art-bible/LICENSE`) | SKILL.md rewritten for this project (no framework config script, agents, gates or `project.yaml`; sections and paths of this game); the three lens files kept with their framework references replaced |
| `balance-check` | Donchitos/Claude-Code-Game-Studios (`.claude/skills/balance-check`) | MIT (`balance-check/LICENSE`) | SKILL.md rewritten for this project (no framework config script or registry; reads this game's code, content and design notes) |
| `visual-polish-pass` | written for this project, after the method of [opusgamelabs/game-creator](https://github.com/opusgamelabs/game-creator) `design-game` / `game-designer` (MIT per their frontmatter) | — | original text; only the audit / scored report / apply / validate method is borrowed |
