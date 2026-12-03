// Regression check: on the phone the screen of the tree to decorate could not be left. It is a
// whole screen of its own (`veil-solid`, fixed, z-index 20) and it covered the touch pads, so
// there was no B to tap: only the keyboard got out. The pads now stay above it while it is open.
// Checks that A and B are on top (the one a finger would hit) and that tapping B closes the tree.
// Needs `npm run dev`; runs on the test pilot (drive.mjs).
//   node tools/check-tree.mjs [url]      exit 1 = the buttons are covered or B does not close it
import { boot } from './drive.mjs';

const url = process.argv[2] ?? 'http://localhost:5179/';
const d = await boot('albero', { url });
const { page } = d;
// not awaited: it resolves when the tree closes
await page.evaluate(() => {
  void window.__casa.interact('alberoAddobbo');
});
await page.waitForSelector('.veil-tree');
await page.waitForTimeout(500);
const covered = await page.evaluate(() =>
  ['.btn-a', '.btn-b'].flatMap((sel) => {
    const b = document.querySelector(sel);
    if (!b) return [`${sel} missing`];
    const r = b.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return r.width && hit && (hit === b || b.contains(hit)) ? [] : [`${sel} covered by ${hit ? `${hit.tagName}.${hit.className}` : 'nothing'}`];
  }),
);
d.failures.push(...covered);
await page.click('.btn-b', { timeout: 3000 }).catch(() => d.failures.push('B cannot be tapped'));
await page.waitForTimeout(600);
if (await page.$('.veil-tree')) d.failures.push('B tapped, the tree is still open');
console.log(covered.length ? covered.join('; ') : 'A e B sopra l’albero');
process.exit((await d.finish()) ? 0 : 1);
