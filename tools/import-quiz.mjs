// Imports the ministerial patente B question bank into public/quiz/ (public data, ships in clear).
//
//   node tools/import-quiz.mjs
//
// Source: AaronGreedy/patente-zero, data/bank.json (listato MIT / Portale dell'Automobilista,
// 23/04/2025). The dataset is validated (src/core/quizBank.ts) and shrunk; its images go to
// public/quiz/img/ (already downloaded ones are kept). Any surprise stops the import.
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { trimBank } from '../src/core/quizBank.ts';

const REPO = 'https://raw.githubusercontent.com/AaronGreedy/patente-zero/main/';
const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}public/quiz/`;

// Questions per chapter in the real exam (30 in total). The dataset has no such table: it comes
// from matteotarantino-algor/simulatore-quiz-patente (argomenti[].quota), joined on the shared
// ministerial question ids (every chapter here maps to exactly one argomento there).
const QUOTAS = {
  11: 2, // Definizioni, veicoli e doveri del conducente
  8: 2, // Segnali di pericolo
  10: 2, // Segnali di divieto
  2: 2, // Segnali di obbligo
  1: 2, // Segnali di indicazione
  9: 1, 3: 1, 4: 1, 7: 1, 6: 1, 15: 1, 16: 1, 12: 1, 5: 1, 17: 1,
  18: 1, 13: 1, 14: 1, 19: 1, 20: 1, 21: 1, 22: 1, 23: 1, 24: 1, 25: 1,
};
const quotas = Object.fromEntries(Object.entries(QUOTAS).map(([k, v]) => [String(k), v]));
const total = Object.values(quotas).reduce((a, b) => a + b, 0);
if (total !== 30) throw new Error(`quotas sum to ${total}, not 30`);

const res = await fetch(`${REPO}data/bank.json`);
if (!res.ok) throw new Error(`bank.json: HTTP ${res.status}`);
const { bank, images } = trimBank(await res.json(), quotas);

mkdirSync(`${out}img`, { recursive: true });
let fetched = 0;
for (const path of images) {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const file = `${out}img/${name}`;
  if (existsSync(file) && statSync(file).size > 0) continue;
  const r = await fetch(`${REPO}${path}`);
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  if (bytes.length === 0) throw new Error(`${path}: empty`);
  writeFileSync(file, bytes);
  fetched++;
}
// every image the questions point to must be on disk
const onDisk = new Set(readdirSync(`${out}img`));
const missing = bank.q.filter((t) => t[5] && !onDisk.has(t[5]));
if (missing.length) throw new Error(`${missing.length} questions point to missing images`);

writeFileSync(`${out}bank.json`, JSON.stringify(bank));
const kb = (n) => `${(n / 1024).toFixed(0)} KB`;
const imgBytes = [...onDisk].reduce((s, f) => s + statSync(`${out}img/${f}`).size, 0);
console.log(
  `quiz: ${bank.q.length} questions, ${bank.chapters.length} chapters, listato ${bank.source.listDate}; ` +
    `bank.json ${kb(statSync(`${out}bank.json`).size)}, ${onDisk.size} images (${fetched} new, ${kb(imgBytes)})`,
);
