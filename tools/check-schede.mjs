// Regression check: many schede in a row on the armchair (she registers the ones done on the app).
// Works on any version, also old ones without the test hooks (a differential check).
//   node tools/check-schede.mjs [url] [N]     NO_PAST=1: a game with no schede yet (the first trophy comes mid-way)
// A realistic game (tutorial done, nothing unlocked by hand), then N schede in a row with a real A
// in front of the armchair. After each one: is the game free again, is the scheda in the save.
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const URL = process.argv[2] ?? 'http://localhost:5179/';
const N = Number(process.argv[3] ?? 8);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
let pass = '';
try {
  pass = readFileSync('reference/.passphrase', 'utf8').trim();
} catch {}
const enter = async (q) => {
  await page.goto(`${URL}?${q}`);
  for (let i = 0; i < 80; i++) {
    const ready = await page.evaluate(() => Boolean(window.__casa?.game?.scene?.isActive('House')));
    const start = (await page.locator('.pass-input').count()) + (await page.locator('.title-veil').count()) + (await page.locator('.slots').count());
    if (ready && !start) return;
    if (await page.locator('.pass-input').count()) {
      if (pass) await page.locator('.pass-input').fill(pass);
      await page.keyboard.press('Enter');
    } else if (start) await page.keyboard.press('KeyZ');
    await page.waitForTimeout(250);
  }
};
const free = () =>
  page.evaluate(() => {
    const house = window.__casa.game.scene.getScene('House');
    const dialogOpen = [...document.querySelectorAll('.dialog')].some((e) => !e.hidden && e.offsetParent !== null);
    return !house.busy && !house.moving && !document.querySelector('.veil') && !dialogOpen;
  });
const A = async () => {
  await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(160);
};

await enter('sblocca&stanza=salone');
await page.waitForTimeout(800);
await page.evaluate((noPast) => {
  const s = window.__casa.store;
  const day = (n) => new Date(Date.now() - n * 86400000).toISOString().slice(0, 10);
  s.set({
    ...s.state,
    unlocked: [],
    bonusRecipes: [],
    pantry: {},
    cookBook: {},
    deliveriesTotal: 0,
    xp: 420,
    coins: 60,
    quizTotal: 70,
    trophies: [],
    streakDays: [],
    schede: noPast ? [] : [3, 2, 1].map((n) => ({ day: day(n), errors: 4, at: new Date(Date.now() - n * 86400000).toISOString() })),
    tipsSeen: [...s.state.tipsSeen, 'natale'],
  });
}, Boolean(process.env.NO_PAST));
await enter('stanza=salone');
for (let i = 0; i < 50 && !(await free()); i++) await A();

let fails = 0;
for (let k = 1; k <= N; k++) {
  const before = await page.evaluate(() => window.__casa.store.state.schede.length);
  await page.evaluate(() => window.__casa.game.scene.getScene('House').placePlayer(2, 6, 'left'));
  await page.waitForTimeout(150);
  await A();
  let picked = false;
  let stuck = true;
  for (let i = 0; i < 120; i++) {
    if (!picked && (await page.locator('.picker-value').count())) {
      for (let j = 0; j < k % 6; j++) await page.keyboard.press('ArrowLeft', { delay: 50 });
      picked = true;
    }
    if (picked && (await free())) {
      stuck = false;
      break;
    }
    await A();
  }
  const after = await page.evaluate(() => window.__casa.store.state.schede.length);
  const bad = stuck || after !== before + 1;
  if (bad) fails++;
  console.log(`scheda ${k}: ${picked ? 'errori scelti' : 'NUMERO MAI CHIESTO'}, schede ${before} -> ${after}${stuck ? '   <-- GIOCO BLOCCATO' : after !== before + 1 ? '   <-- NON REGISTRATA' : ''}`);
}
for (const e of errors) console.log(`errore JS: ${e}`);
await browser.close();
console.log(fails ? `\nROSSO: ${fails} su ${N}` : '\nVERDE');
process.exit(fails ? 1 : 0);
