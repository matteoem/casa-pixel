// Regression check: registering the first scheda (first trophy: celebration + the portal's
// dialog) while she is still reading the armchair's lines must not freeze the game.
// The cause was a second dialog replacing the open one (its onDone was lost, the interaction
// waited for ever); dialogs now queue. Needs `npm run dev` (uses the dev hooks in window.__casa).
//   node tools/check-dialog-queue.mjs [url]      exit 1 = frozen
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5179/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 844, height: 390 } });
await page.goto(`${url}?sblocca`);
await page.waitForTimeout(2000);
await page.keyboard.press('KeyZ');
await page.waitForTimeout(900);
const skip = page.getByText('senza', { exact: false }).first();
if (await skip.count()) await skip.click();
await page.waitForTimeout(600);
await page.getByText('Slot 1', { exact: false }).first().click().catch(() => {});
await page.waitForTimeout(2500);
for (let i = 0; i < 10; i++) { await page.keyboard.press('KeyZ'); await page.waitForTimeout(250); }
const scene = () => page.evaluate(() => { return { trophies: window.__casa.store.state.trophies.length, schede: window.__casa.store.state.schede.length }; });
// the armchair: register a scheda (first one: first trophy, the portal appears)
const done = page.evaluate(() => window.__casa.interact('poltrona').then(() => 'finished'));
const finished = Promise.race([done, new Promise((r) => setTimeout(() => r('stuck'), 15000))]);
// through the armchair's first line, the menu and the number picker, then she reads (no key for 4 s)
for (let i = 0; i < 6; i++) { await page.keyboard.press('KeyZ'); await page.waitForTimeout(300); }
await page.waitForTimeout(4000);
for (let i = 0; i < 30; i++) { await page.keyboard.press('KeyZ'); await page.waitForTimeout(300); }
const verdict = await finished;
console.log(JSON.stringify(await scene()), verdict);
await browser.close();
process.exit(verdict === 'finished' ? 0 : 1);
