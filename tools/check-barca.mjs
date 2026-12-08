// The boat at the pier, found piece by piece (8/12, "La barca diegetica"; needs `npm run dev`):
// the boat before the canal offers nothing; the first time on the bridge, its line and the idea;
// a cast at the canal's mouth pulls up the planks (the quizzes of an uncommon fish); the hive gives
// the wax; at the boat, the question with the price: coins paid, the hull repaired (stage 1).
// Checked on the save and the event log. Screenshot of the floating planks: tools/_shots/barca-foce.png.
//   node tools/check-barca.mjs
import { boot } from './drive.mjs';

const check = (d, ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) d.failures.push(what);
};
const has = (page, sel) => page.locator(sel).count();

const d = await boot('lago&stanza=lago&preso&monetine=100', { outDir: 'tools/_shots' });
const { page } = d;
const st = (f, arg) => page.evaluate(f, arg);
const boat = () => st(() => ({ ...window.__casa.store.state.boat, coins: window.__casa.store.state.coins }));
const log = (k) => st((kind) => window.__casa.log().filter((e) => e.k === kind).map((e) => e.d), k);
await d.run('clear');

// 1) the boat, the canal never seen: she only looks, nothing offered
await st(() => window.__casa.place(32, 29, 'right'));
await d.run('key A');
await d.run('clear');
await d.run('key A');
await d.run('clear');
let b = await boat();
check(d, b.seen && !b.canal && !(await log('boat')).includes('idea') && !(await has(page, '.choice')), `barca senza canale: la guarda e basta (${JSON.stringify(b)})`);

// 2) on foot onto the bridge: its line, and the idea (the boat already seen)
await st(() => window.__casa.place(29, 8, 'right'));
await d.run('walk R 1');
await page.waitForTimeout(300);
await d.run('clear');
b = await boat();
const said = await log('boat');
check(d, b.bridge && b.canal && said.includes('bridge') && said.includes('idea'), `il ponte la prima volta: la frase e l'idea (${said.join(', ')})`);

// 3) a cast at the canal's mouth: the planks
await st(() => window.__casa.place(29, 10, 'right'));
await page.waitForTimeout(300);
await d.run('shot barca-foce');
const casts0 = await st(() => window.__casa.store.state.books.casts?.count ?? 0);
const quiz0 = await st(() => window.__casa.store.state.quizTotal ?? 0);
await d.autoStrike();
await d.run('key A');
for (let i = 0; i < 20 && !(await has(page, 'body[data-pesca]')); i++) await page.waitForTimeout(150);
await page.keyboard.press('KeyZ', { delay: 60 }); // cast
const bit = await page.waitForFunction(() => window.__casa.log().some((e) => e.k === 'fish' && e.d === 'bite planks'), null, { timeout: 8000 }).then(() => true, () => false);
check(d, bit, 'alla foce abbocca qualcosa di pesante (le assi)');
for (let i = 0; i < 40 && !(await has(page, '.veil-quiz')); i++) {
  await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(150);
}
check(d, (await has(page, '.veil-quiz')) > 0, 'i quiz per tirarle su');
for (let i = 0; i < 300 && (await has(page, '.veil-quiz')); i++) {
  if (await has(page, '.quiz-start .picker-ok')) await page.locator('.quiz-start .picker-ok').click();
  else if ((await has(page, '.quiz-answer')) && !(await has(page, '.quiz-answer.chosen'))) await page.locator('.quiz-answer.vero').first().click();
  else if (await has(page, '.quiz-submit')) await page.locator('.quiz-submit').click();
  else await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(120);
}
// the planks come out of the water, then their moment (unbox): wait for it before going on
await page.waitForFunction(() => window.__casa.log().some((e) => e.k === 'unbox'), null, { timeout: 8000 }).catch(() => {});
await d.run('clear');
b = await boat();
const casts1 = await st(() => window.__casa.store.state.books.casts?.count ?? 0);
const quiz1 = await st(() => window.__casa.store.state.quizTotal ?? 0);
check(d, b.parts.includes('planks') && (await log('boat')).includes('part planks'), `le assi prese (${JSON.stringify(b.parts)})`);
check(d, casts1 === casts0 + 1 && quiz1 > quiz0, `un lancio speso (${casts0} -> ${casts1}), risposte contate (${quiz0} -> ${quiz1})`);
await d.run('shot barca-assi');

// 4) the hive: the wax
await st(() => window.__casa.place(38, 7, 'up'));
await d.run('key A');
await d.run('clear');
b = await boat();
check(d, b.parts.includes('wax') && (await log('boat')).includes('part wax'), `la cera all'arnia (${JSON.stringify(b.parts)})`);

// 5) the boat: the question with the price, coins paid, the hull repaired
await st(() => window.__casa.place(32, 29, 'right'));
await d.run('key A');
for (let i = 0; i < 20 && !(await has(page, '.choice-list')); i++) {
  await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(150);
}
await d.run('shot barca-domanda');
await page.keyboard.press('KeyZ', { delay: 50 }); // "Sì"
await page.waitForTimeout(400);
await d.run('clear');
b = await boat();
check(d, b.stage === 1 && b.coins === 60 && b.parts.length === 0 && (await log('boat')).includes('stage 1'), `scafo riparato, 40 monetine pagate (${JSON.stringify(b)})`);
await d.run('shot barca-scafo');
process.exit((await d.finish()) ? 0 : 1);
