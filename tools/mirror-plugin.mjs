/**
 * Dev server only (`npm run dev`, never in the published build): GET /__specchio returns her most
 * recent game from the private backup repo, read with the `gh` CLI already logged in on this PC.
 * READ ONLY: it never writes to the repo. A copy is kept in reference/saves/lei-ultima.json
 * (private, outside git), so the save tests open her latest game too.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const REPO = 'matteoem/casa-pixel-salvataggi';

/** @param {...string} args */
const gh = (...args) => execFileSync('gh', ['api', ...args], { encoding: 'utf-8', maxBuffer: 32 * 1024 * 1024, windowsHide: true });

/** Every game file in the repo, with the date of its last backup; the most recent one. */
function latestGame() {
  const devices = JSON.parse(gh(`repos/${REPO}/contents/salvataggi`));
  /** @type {{ path: string, when: string } | null} */
  let best = null;
  for (const d of devices.filter((/** @type {any} */ x) => x.type === 'dir')) {
    const files = JSON.parse(gh(`repos/${REPO}/contents/salvataggi/${d.name}`));
    for (const f of files.filter((/** @type {any} */ x) => x.name.endsWith('.json'))) {
      const when = gh(`repos/${REPO}/commits?path=${encodeURIComponent(f.path)}&per_page=1`, '--jq', '.[0].commit.committer.date').trim();
      if (!best || when > best.when) best = { path: f.path, when };
    }
  }
  if (!best) throw new Error('nessuna partita nel repo dei salvataggi');
  const json = gh(`repos/${REPO}/contents/${best.path}`, '-H', 'Accept: application/vnd.github.raw');
  return { ...best, json };
}

/** @returns {import('vite').Plugin} */
export function mirrorPlugin() {
  return {
    name: 'casa-specchio',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__specchio', (_req, res) => {
        try {
          const g = latestGame();
          JSON.parse(g.json); // a broken download never reaches the slot
          mkdirSync('reference/saves', { recursive: true });
          writeFileSync('reference/saves/lei-ultima.json', g.json);
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('X-Specchio-Quando', g.when);
          res.setHeader('Cache-Control', 'no-store');
          res.end(g.json);
        } catch (e) {
          res.statusCode = 502;
          res.end(String(e instanceof Error ? e.message : e));
        }
      });
    },
  };
}
