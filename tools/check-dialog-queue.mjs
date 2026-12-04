// Regression check: registering the first scheda (first trophy: celebration + the portal's
// dialog) while she is still reading the armchair's lines must not freeze the game.
// The cause was a second dialog replacing the open one (its onDone was lost, the interaction
// waited for ever); dialogs now queue. Also: a celebration (trophy, full day, level) never shows
// together with a dialog, a window or another celebration: on a real first day the scheda gives
// several at once, and they used to pile up over the armchair's lines. They now wait in line.
// Needs `npm run dev`; runs on the test pilot (drive.mjs).
//   node tools/check-dialog-queue.mjs [url]      exit 1 = frozen
import { boot } from './drive.mjs';

const url = process.argv[2] ?? 'http://localhost:5179/';
const d = await boot('sblocca', { url });
const { page } = d;
// a real first day: the day's 30 quizzes done (QUIZ_GOAL), so the scheda also completes the day (and levels up)
await page.evaluate(() => {
  const s = window.__casa.store;
  const k = new Date().toISOString().slice(0, 10);
  s.set({ ...s.state, xp: 0, quizTotal: 30, quizDays: { [k]: { '1': [30, 0] } } });
});
// what is on screen together, every 80 ms
await page.evaluate(() => {
  window.__together = [];
  const vis = (el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    return cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && r.width > 4 && r.height > 4;
  };
  setInterval(() => {
    const party = [...document.querySelectorAll('.juice-celebrate')].filter(vis).length;
    const other = [...document.querySelectorAll('.dialog, .veil:not(.veil-phone)')].filter(vis).map((el) => el.className.split(' ').pop());
    if (party > 1 || (party && other.length)) window.__together.push(`${party} feste + ${other.join(', ')}`);
  }, 80);
});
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
// the celebrations come after the lines, one at a time
await page.waitForTimeout(6000);
const together = await page.evaluate(() => [...new Set(window.__together)]);
if (together.length) d.failures.push(`celebrations piled up: ${together.join(' | ')}`);
const shown = await page.evaluate(() => window.__casa.log().filter((e) => e.k === 'trophy').length);
if (!shown) d.failures.push('no trophy celebrated');
console.log(result);
process.exit((await d.finish()) ? 0 : 1);
