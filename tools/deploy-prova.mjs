// Publishes the test build (dist-prova/, made by `npm run prova`) to its own GitHub Pages site,
// for trying the game on a phone: https://matteoem.github.io/casa-pixel-prova/
// The build only, force-pushed to the gh-pages branch of a separate repo: no history to keep,
// nothing of the source. Refuses if the passphrase or the backup token are in it in plain text
// (the content travels only sealed, as on the published site).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REPO = 'matteoem/casa-pixel-prova';
const URL = 'https://matteoem.github.io/casa-pixel-prova/';
const dist = path.resolve('dist-prova');

function fail(msg) {
  console.error(`deploy-prova: ${msg}`);
  process.exit(1);
}

if (!fs.existsSync(path.join(dist, 'index.html'))) fail('manca dist-prova/index.html: lancia `npm run prova`');

// the guard: no secret in plain text (never printed, only compared)
const secrets = ['reference/.passphrase', 'reference/.backup-token']
  .filter((f) => fs.existsSync(f))
  .map((f) => fs.readFileSync(f, 'utf8').trim())
  .filter((s) => s.length >= 6);
const TEXT = /\.(js|mjs|css|html|json|webmanifest|txt|map|svg)$/i;
for (const f of fs.readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!f.isFile()) continue;
  const p = path.join(f.parentPath ?? f.path, f.name);
  if (f.name === 'bundle.json' || f.name.endsWith('.map')) fail(`file da non pubblicare: ${path.relative(dist, p)}`);
  if (!TEXT.test(f.name)) continue;
  const text = fs.readFileSync(p, 'utf8');
  if (secrets.some((s) => text.includes(s))) fail(`un segreto in chiaro in ${path.relative(dist, p)}: non pubblico`);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'casa-prova-'));
try {
  fs.cpSync(dist, tmp, { recursive: true });
  fs.writeFileSync(path.join(tmp, '.nojekyll'), '');
  const git = (...args) => execFileSync('git', ['-c', 'core.autocrlf=false', ...args], { cwd: tmp, stdio: ['ignore', 'ignore', 'inherit'] });
  git('init', '-q', '-b', 'gh-pages');
  git('add', '-A');
  git('commit', '-q', '-m', `Versione di prova ${new Date().toISOString().slice(0, 16)}`);
  git('push', '-q', '--force', `https://github.com/${REPO}.git`, 'gh-pages');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
console.log(`Pubblicata la versione di prova: ${URL} (GitHub Pages ci mette un minuto)`);
