// The boat and the Deep Waters (8/12; needs `npm run dev`): the trawler at the pier, she boards it,
// sails north under the bridge and up the canal into the Deep Waters; the fog on the sides
// stops it; by a fishing spot one deep cast, "Giro di lenza" played for real with the keys
// (squares drawn round the fish with A held, let go when it is about to dash), the quizzes, the fish in the
// Bestiario (save) among the deep ones; back down the canal to the lake and off at the pier.
// Screenshots of the bridge (before, under, after) in tools/_shots/ponte-*.png.
//   node tools/check-abissi.mjs
import { boot } from './drive.mjs';

const check = (d, ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) d.failures.push(what);
};
const has = (page, sel) => page.locator(sel).count();

const d = await boot('sblocca&barca=3&stanza=lago&preso&pesce=comune', { outDir: 'tools/_shots' });
const { page } = d;
const st = (f, arg) => page.evaluate(f, arg);
const house = () => st(() => {
  const h = window.__casa.game.scene.getScene('House');
  return { room: h.room.def.id, x: h.tx, y: h.ty, sailing: h.sailing };
});
const log = (k) => st((kind) => window.__casa.log().filter((e) => e.k === kind).map((e) => e.d), k);
await d.run('clear');

// on foot over the bridge: the ring path is still one ring
await st(() => window.__casa.place(29, 8, 'right'));
await d.run('walk R 4');
const across = await house();
check(d, across.x === 33 && across.y === 8 && !across.sailing, `a piedi sul ponte, da una riva all'altra (${across.x},${across.y})`);
await st(() => window.__casa.place(31, 8, 'down'));
await d.run('shot ponte-a-piedi');

// aboard at the pier
await st(() => window.__casa.place(32, 29, 'right'));
await d.run('key A');
await d.run('clear');
const on = await house();
check(d, on.sailing && (await log('boat')).includes('on'), `a bordo del peschereccio (${JSON.stringify(on)})`);

// north under the bridge and up the canal
await st(() => window.__casa.place(31, 13, 'up'));
await d.run('walk U 2');
await d.run('shot ponte-1-prima');
await d.run('walk U 2');
await d.run('shot ponte-2-entra');
await d.run('walk U 1');
await d.run('shot ponte-3-sotto');
await d.run('walk U 2');
await d.run('shot ponte-4-dopo');
await d.run('walk U 4');
await page.waitForTimeout(1200);
await d.run('clear');
const deep = await house();
check(d, deep.room === 'abissi' && deep.sailing, `dal canale alle Acque Profonde (${JSON.stringify(deep)})`);
await d.run('shot abissi-arrivo');

// the fog on the sides: no way through (the Island, to the north, has its landing: check-isola)
await st(() => window.__casa.place(3, 10, 'left'));
await d.run('walk L 1');
await page.waitForTimeout(400);
check(d, (await log('deep')).includes('fog'), 'la nebbia ai lati: non si passa');
await d.run('clear');
await st(() => window.__casa.place(24, 9, 'up'));
await page.waitForTimeout(300);
await d.run('shot abissi-isola');

// a deep cast by a fishing spot, "Giro di lenza" played by the rules
const before = await st(() => {
  const s = window.__casa.store.state;
  return { deep: s.deep.casts?.count ?? 0, lake: s.books.casts?.count ?? 0, quiz: s.quizTotal ?? 0 };
});
await st(() => window.__casa.place(17, 29, 'left'));
await page.waitForTimeout(300);
await d.run('shot abissi-posto');
await st(() => {
  // played as she should (9/12), with the keys like on a PC: the tip goes to a corner of a square
  // round the fish with A up, then A held round the square (a loop), again and again; A up while
  // the fish is not just swimming (data-lenza: swim|tell|dash|bubbles|under; a common fish, no hazards).
  // data-pesce and data-punta say where the fish and the tip are, in game pixels; data-barra the bar.
  const R = 20;
  const key = (code, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }));
  const held = { KeyZ: false, ArrowUp: false, ArrowDown: false, ArrowLeft: false, ArrowRight: false };
  const hold = (code, on) => {
    if (held[code] !== on) {
      held[code] = on;
      key(code, on);
    }
  };
  const arrow = (code) => ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].forEach((c) => hold(c, c === code));
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  let corner = 0;
  let drawing = false;
  window.__lenza = setInterval(() => {
    const phase = document.body.dataset.lenza;
    if (!phase || phase === 'done') return;
    // the first deep cast is the tutorial: he stops the fight to explain; hands off, read on
    const lesson = document.querySelector('.veil-thought');
    if (lesson) {
      drawing = false;
      corner = 0;
      hold('KeyZ', false);
      arrow(null);
      return lesson.click();
    }
    const [fx, fy] = document.body.dataset.pesce.split(',').map(Number);
    const [tx, ty] = document.body.dataset.punta.split(',').map(Number);
    if (phase !== 'swim') {
      drawing = false;
      corner = 0;
      hold('KeyZ', false);
      return arrow(null);
    }
    const [cx, cy] = corners[corner];
    const gx = fx + cx * R;
    const gy = fy + cy * R;
    if (Math.abs(gx - tx) <= 2 && Math.abs(gy - ty) <= 2) {
      // at the corner: from the first one on, round the square with A held
      drawing = true;
      corner = (corner + 1) % 4;
    }
    hold('KeyZ', drawing);
    arrow(Math.abs(gx - tx) > 2 ? (gx > tx ? 'ArrowRight' : 'ArrowLeft') : Math.abs(gy - ty) > 2 ? (gy > ty ? 'ArrowDown' : 'ArrowUp') : null);
  }, 25);
});
await d.run('key A');
const started = await page.waitForFunction(() => document.body.dataset.lenza, null, { timeout: 8000 }).then(() => true, () => false);
check(d, started, 'Giro di lenza comincia');
await page.waitForTimeout(1500);
await d.run('shot giro-di-lenza');
const ended = await page.waitForFunction(() => window.__casa.log().some((e) => e.k === 'deep' && /^(landed|escaped|let go)/.test(e.d)), null, { timeout: 60000 }).then(() => true, () => false);
await st(() => {
  clearInterval(window.__lenza);
  for (const code of ['KeyZ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) window.dispatchEvent(new KeyboardEvent('keyup', { code }));
});
check(d, ended && (await log('deep')).some((x) => x.startsWith('landed')), `stancato coi giri e tirato su: ${(await log('deep')).join(', ')}`);
const lessons = (await log('deep')).filter((x) => x.startsWith('lesson'));
check(d, lessons.includes('lesson start') && lessons.includes('lesson loop'), `il primo lancio profondo insegna: ${lessons.join(', ')}`);
check(d, await st(() => window.__casa.store.state.tipsSeen.includes('lenza')), 'tutorial della lenza segnato come visto');
for (let i = 0; i < 40 && !(await has(page, '.veil-quiz')); i++) {
  await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(150);
}
check(d, (await has(page, '.veil-quiz')) > 0, 'i quiz del pesce profondo');
for (let i = 0; i < 300 && (await has(page, '.veil-quiz')); i++) {
  if (await has(page, '.quiz-start .picker-ok')) await page.locator('.quiz-start .picker-ok').click();
  else if ((await has(page, '.quiz-answer')) && !(await has(page, '.quiz-answer.chosen'))) await page.locator('.quiz-answer.vero').first().click();
  else if (await has(page, '.quiz-submit')) await page.locator('.quiz-submit').click();
  else await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(120);
}
await d.run('shot abissi-pescato');
await d.run('clear');
const after = await st(() => {
  const s = window.__casa.store.state;
  return { deep: s.deep.casts?.count ?? 0, lake: s.books.casts?.count ?? 0, quiz: s.quizTotal ?? 0, fish: s.bestiary.fish };
});
const DEEP = await st(async () => (await import('/src/content/fish.ts')).DEEP_SPECIES.map((f) => f.id));
const caught = Object.keys(after.fish).filter((id) => DEEP.includes(id));
check(d, after.deep === before.deep + 1 && after.lake === before.lake, `lancio profondo contato a parte (abissi ${before.deep} -> ${after.deep}, lago ${before.lake} -> ${after.lake})`);
check(d, after.quiz > before.quiz, `risposte contate come quiz (${before.quiz} -> ${after.quiz})`);
check(d, caught.length === 1 && (await log('deep')).some((x) => x.startsWith(`caught comune ${caught[0]}`)), `un pesce profondo nel Bestiario: ${caught.join(',')}`);
await d.run('app bestiario');
await page.locator('.shop-tab', { hasText: 'Abissi' }).click();
await page.waitForTimeout(300);
check(d, (await has(page, '.bestiary-cell')) === 20 && (await has(page, '.bestiary-cell.won')) === 1, 'Bestiario › Abissi: 20 creature, una pescata');
await d.run('shot abissi-bestiario');
await d.run('close');
await d.run('clear');

// back down the canal to the lake, and off at the pier
await st(() => window.__casa.place(24, 35, 'down'));
await d.run('walk D 2');
await page.waitForTimeout(1200);
await d.run('clear');
const back = await house();
check(d, back.room === 'lago' && back.sailing, `di nuovo al lago, in barca (${JSON.stringify(back)})`);
await st(() => window.__casa.place(33, 28, 'down'));
await d.run('key A');
await d.run('clear');
const off = await house();
check(d, !off.sailing && off.x === 32 && off.y === 29 && (await log('boat')).includes('off'), `scesa al pontile (${JSON.stringify(off)})`);
await d.run('shot abissi-sbarco');
process.exit((await d.finish()) ? 0 : 1);
