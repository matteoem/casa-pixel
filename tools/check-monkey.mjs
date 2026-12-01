// Monkey test (needs `npm run dev`): random keys for a while in several situations, looking for the
// freezes that have hurt before (something holds the game but nothing is on screen to answer) and
// for JavaScript errors. Seeded: a failure prints its seed, the same seed replays the same keys.
//   node tools/check-monkey.mjs [seconds per scenario = 60] [seed = 1]
import { boot } from './drive.mjs';

const SECONDS = Number(process.argv[2] ?? 60);
const SEED = Number(process.argv[3] ?? 1);
const SCENARIOS = [
  'sblocca&stanza=salone',
  'sblocca&albero&ospite=cugina&dentro&stanza=cucina',
  'sblocca&giornata&data=2026-12-05&stanza=salone',
  'sblocca&assente=2&stanza=camera',
  'sblocca&ospite=amica&stanza=cortile',
  'sblocca&stanza=lago',
];

/** mulberry32: the same seed, the same keys */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let failed = 0;
for (const [n, params] of SCENARIOS.entries()) {
  const seed = SEED * 100 + n;
  const rand = rng(seed);
  const d = await boot(params, { outDir: 'tools/_shots' });
  const { page } = d;
  const end = Date.now() + SECONDS * 1000;
  let heldSince = null;
  let presses = 0;
  let problem = null;
  while (Date.now() < end && !problem) {
    // a key: mostly walking and A (that is what she does), sometimes B, the phone
    const r = rand();
    const key = r < 0.45 ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'][Math.floor(rand() * 4)] : r < 0.75 ? 'KeyZ' : r < 0.9 ? 'KeyX' : 'Enter';
    await page.keyboard.press(key, { delay: 40 + Math.floor(rand() * 250) });
    presses++;
    await page.waitForTimeout(60 + Math.floor(rand() * 200));
    // the title or the slots again (a new game from the settings…): back into the house
    if ((await page.locator('.title-veil, .slots, .pass-input').count()) > 0) {
      await page.keyboard.press('KeyZ', { delay: 50 });
      continue;
    }
    const why = await page.evaluate(() => window.__casa.why());
    // something holds the game, but nothing on screen can answer the keys
    const invisible = (why.busy || why.modal) && why.veils.length === 0 && !why.dialog && !why.moving;
    if (invisible) {
      heldSince ??= Date.now();
      if (Date.now() - heldSince > 6000) problem = `bloccato senza niente a schermo: ${JSON.stringify(why)}`;
    } else heldSince = null;
  }
  const errors = (await page.evaluate(() => window.__casa.log().filter((e) => e.k === 'error').map((e) => e.d))).slice(0, 3);
  if (problem || errors.length) {
    failed++;
    await d.run(`shot monkey-${seed}`);
    const tail = (await page.evaluate(() => window.__casa.log().slice(-25))).map((e) => `${e.k} ${e.d}`);
    console.log(`ROSSO  scenario ${n} (${params}) seme ${seed}, ${presses} tasti`);
    if (problem) console.log(`  ${problem}`);
    for (const e of errors) console.log(`  errore JS: ${e}`);
    console.log('  ultimi eventi:\n    ' + tail.join('\n    '));
  } else console.log(`verde  scenario ${n} (${params}) seme ${seed}, ${presses} tasti`);
  d.failures.length = 0; // the verdict is ours: no extra checks
  await d.finish().catch(() => {});
}
console.log(failed ? `\nROSSO: ${failed} scenari su ${SCENARIOS.length}` : '\nVERDE');
process.exit(failed ? 1 : 0);
