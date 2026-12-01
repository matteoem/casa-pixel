// Regression check: registering the first scheda (first trophy: celebration + the portal's
// dialog) while she is still reading the armchair's lines must not freeze the game.
// The cause was a second dialog replacing the open one (its onDone was lost, the interaction
// waited for ever); dialogs now queue. Needs `npm run dev`; runs on the test pilot (drive.mjs).
//   node tools/check-dialog-queue.mjs [url]      exit 1 = frozen
import { boot } from './drive.mjs';

const url = process.argv[2] ?? 'http://localhost:5179/';
const d = await boot('sblocca', { url });
const { page } = d;
// the armchair: register a scheda (first one: first trophy, the portal appears)
const done = page.evaluate(() => window.__casa.interact('poltrona').then(() => 'finished'));
const verdict = Promise.race([done, new Promise((r) => setTimeout(() => r('stuck'), 15000))]);
// through the armchair's first line, the menu and the number picker, then she reads (no key for a while)
for (let i = 0; i < 6; i++) {
  await page.keyboard.press('KeyZ');
  await page.waitForTimeout(300);
}
await page.waitForTimeout(1500);
for (let i = 0; i < 30; i++) {
  await page.keyboard.press('KeyZ');
  await page.waitForTimeout(200);
}
const result = await verdict;
await d.expect('trophy', 'prima-scheda');
if (result !== 'finished') d.failures.push('the armchair never finished: the game is frozen');
console.log(result);
process.exit((await d.finish()) ? 0 : 1);
