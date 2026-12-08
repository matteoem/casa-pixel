// The magic lake (needs `npm run dev`): the portal appears in the garden once every normal recipe
// is open; at the lake one cast: the float, the "!" taken in time, the fish's quizzes answered.
// Checked on the save: the cast counted, the answers counted as today's quizzes, the fish either
// caught (pieces or coins) or escaped. Then a cast too early: escaped, the cast still counted.
//   node tools/check-lago.mjs
import { boot } from './drive.mjs';

const check = (d, ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) d.failures.push(what);
};
const has = (page, sel) => page.locator(sel).count();

// 1) the portal: every normal recipe open (?sblocca) -> it appears in the kitchen
{
  const d = await boot('sblocca&stanza=cortile', { outDir: 'tools/_shots' });
  const { page } = d;
  let placed = null;
  for (let i = 0; i < 40 && !placed; i++) {
    placed = await page.evaluate(() => window.__casa.store.state.home?.placed.find((p) => p.sprite === 'gen:portalLake') ?? null);
    if (!placed) {
      await page.keyboard.press('KeyZ', { delay: 50 });
      await page.waitForTimeout(250);
    }
  }
  check(d, placed?.room === 'cortile', `portale del lago in giardino (${placed ? `${placed.x},${placed.y}` : 'assente'})`);
  await d.run('clear');
  await d.run('shot lago-portale');
  // through it: the lake, and his explanation the first time
  if (placed) {
    await page.evaluate((p) => window.__casa.game.scene.getScene('House').placePlayer(p.x, p.y + 1, 'up'), placed);
    await page.keyboard.press('KeyZ', { delay: 60 });
    for (let i = 0; i < 30; i++) {
      if (await page.evaluate(() => window.__casa.store.state.tipsSeen.includes('lago'))) break;
      await page.waitForTimeout(200);
    }
    const rooms = await page.evaluate(() => window.__casa.log().filter((e) => e.k === 'room').map((e) => e.d));
    check(d, rooms.at(-1) === 'lago', `attraverso il portale: ${rooms.at(-1) ?? 'nessuna stanza'}`);
    check(d, await page.evaluate(() => window.__casa.store.state.tipsSeen.includes('lago')), 'la spiegazione del lago, la prima volta');
    await d.run('clear');
    await d.run('shot lago-arrivo');
    // and back: the portal of the lake takes her to the garden, in front of its twin
    await page.evaluate(() => {
      const house = window.__casa.game.scene.getScene('House');
      const portal = house.room.def.placements.find((p) => p.interact === 'portaleLagoRitorno');
      house.placePlayer(portal.x, portal.y + 1, 'up');
    });
    await page.keyboard.press('KeyZ', { delay: 60 });
    await page.waitForTimeout(1500);
    const back = await page.evaluate(() => window.__casa.log().filter((e) => e.k === 'room').map((e) => e.d).at(-1));
    check(d, back === 'cortile', `ritorno: ${back}`);
  }
  const ok = await d.finish();
  if (!ok) process.exit(1);
}

// 2) at the lake: one cast, the bite, the quizzes
const d = await boot('sblocca&stanza=lago', { outDir: 'tools/_shots' });
const { page } = d;
const st = (f) => page.evaluate(f);
const today = () => st(() => {
  const s = window.__casa.store.state;
  return { casts: s.books.casts?.count ?? 0, pieces: s.books.pieces.length, coins: s.coins, quiz: s.quizTotal ?? 0 };
});
await d.run('clear');
const before = await today();

/** answers the quiz that is open (always "VERO"), until it closes */
async function answerQuiz() {
  for (let i = 0; i < 300 && (await has(page, '.veil-quiz')); i++) {
    if (await has(page, '.quiz-start .picker-ok')) await page.locator('.quiz-start .picker-ok').click();
    else if ((await has(page, '.quiz-answer')) && !(await has(page, '.quiz-answer.chosen'))) await page.locator('.quiz-answer.vero').first().click();
    else if (await has(page, '.quiz-submit')) await page.locator('.quiz-submit').click();
    else await page.keyboard.press('KeyZ', { delay: 50 });
    await page.waitForTimeout(120);
  }
}

void page.evaluate(() => void window.__casa.interact('lago'));
for (let i = 0; i < 20 && !(await has(page, 'body[data-pesca]')); i++) await page.waitForTimeout(150);
check(d, (await has(page, 'body[data-pesca]')) > 0, 'pesca in scena: canna in mano');
await d.run('shot lago-pesca');
// ?veloce makes the page timers 10x faster: the "!" lasts ~110 ms, so A is pressed from inside the page
await d.autoStrike();
await page.keyboard.press('KeyZ', { delay: 60 }); // cast
const bit = await page.waitForFunction(() => window.__casa.log().some((e) => e.k === 'fish' && e.d.startsWith('bite')), null, { timeout: 8000 }).then(() => true, () => false);
check(d, bit, 'il "!" compare, A in tempo');
for (let i = 0; i < 40 && !(await has(page, '.veil-quiz')); i++) {
  await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(150);
}
check(d, (await has(page, '.veil-quiz')) > 0, 'i quiz del pesce');
await answerQuiz();
await d.run('clear');
await d.run('shot lago-pescato');
const after = await today();
const log = await st(() => window.__casa.log().filter((e) => e.k === 'fish').map((e) => e.d));
check(d, after.casts === before.casts + 1, `lancio contato (${before.casts} -> ${after.casts})`);
check(d, after.quiz > before.quiz, `risposte contate come quiz (${before.quiz} -> ${after.quiz})`);
const caught = log.some((x) => x.startsWith('caught'));
const escaped = log.some((x) => x.startsWith('escaped'));
check(d, caught || escaped, `pesce preso o scappato: ${log.join(', ')}`);
if (caught) check(d, after.pieces > before.pieces || after.coins > before.coins, 'preso: pezzi nuovi o monetine');

// 3) too early: escaped, the cast counted anyway
void page.evaluate(() => void window.__casa.interact('lago'));
for (let i = 0; i < 20 && !(await has(page, 'body[data-pesca]')); i++) await page.waitForTimeout(150);
await page.keyboard.press('KeyZ', { delay: 30 }); // cast
await page.keyboard.press('KeyZ', { delay: 30 }); // right away: too early
await d.run('clear');
const early = await today();
const log2 = await st(() => window.__casa.log().filter((e) => e.k === 'fish').map((e) => e.d));
check(d, log2.includes('early') && early.casts === after.casts + 1, 'troppo presto: scappato, lancio contato');
const okLake = await d.finish();

// 4) the shelf: a book with pieces opens, its pieces are then seen (they fill on screen only once)
{
  const r = await boot('lago&quasi=india&stanza=salone', { outDir: 'tools/_shots' });
  await r.page.waitForTimeout(1500);
  await r.run('clear');
  await r.run('app ricettario');
  check(r, (await has(r.page, '.book-cover')) === 5, 'scaffale: 5 libri');
  await r.page.locator('.book-cover').nth(1).click();
  await r.page.waitForTimeout(600);
  check(r, (await has(r.page, '.book-open')) > 0, 'libro aperto');
  const seen = await r.page.evaluate(() => window.__casa.store.state.books.seen.length);
  check(r, seen === 11, `pezzi visti dopo averlo aperto: ${seen}`);
  await r.run('key R');
  await r.run('shot lago-libro');
  await r.run('key B');
  await r.page.waitForTimeout(400);
  check(r, (await has(r.page, '.book-open')) === 0, 'B chiude il libro');
  var okShelf = await r.finish();
}

// 5) a species caught for sure (?preso&specie=): new in the Bestiario, the app shows it among 24
{
  const b = await boot('sblocca&stanza=lago&preso&specie=readingAngler', { outDir: 'tools/_shots' });
  const p = b.page;
  await b.run('clear');
  void p.evaluate(() => void window.__casa.interact('lago'));
  for (let i = 0; i < 20 && !(await has(p, 'body[data-pesca]')); i++) await p.waitForTimeout(150);
  await b.autoStrike();
  await p.keyboard.press('KeyZ', { delay: 60 });
  await p.waitForFunction(() => window.__casa.log().some((e) => e.k === 'fish' && e.d.startsWith('bite')), null, { timeout: 8000 }).catch(() => {});
  for (let i = 0; i < 40 && !(await has(p, '.veil-quiz')); i++) {
    await p.keyboard.press('KeyZ', { delay: 50 });
    await p.waitForTimeout(150);
  }
  for (let i = 0; i < 300 && (await has(p, '.veil-quiz')); i++) {
    if (await has(p, '.quiz-start .picker-ok')) await p.locator('.quiz-start .picker-ok').click();
    else if ((await has(p, '.quiz-answer')) && !(await has(p, '.quiz-answer.chosen'))) await p.locator('.quiz-answer.vero').first().click();
    else if (await has(p, '.quiz-submit')) await p.locator('.quiz-submit').click();
    else await p.keyboard.press('KeyZ', { delay: 50 });
    await p.waitForTimeout(120);
  }
  await b.run('shot lago-specie');
  await b.run('clear');
  const fish = await p.evaluate(() => window.__casa.store.state.bestiary.fish);
  check(b, fish.readingAngler === 1, `specie nel Bestiario: ${JSON.stringify(fish)}`);
  // its size (cm, inside the range of the species) is the record, and today is its first day
  const best = await p.evaluate(() => window.__casa.store.state.bestiary);
  check(b, best.records.readingAngler >= 40 && best.records.readingAngler <= 90, `record in cm: ${JSON.stringify(best.records)}`);
  check(b, /^\d{4}-\d{2}-\d{2}$/.test(best.firstDay.readingAngler ?? ''), `prima volta: ${JSON.stringify(best.firstDay)}`);
  await b.run('app bestiario');
  check(b, (await has(p, '.bestiary-cell')) === 40, 'Bestiario: 40 creature');
  check(b, (await has(p, '.bestiary-cell.won')) === 1, 'Bestiario: uno pescato, gli altri sagome');
  await b.run('shot lago-bestiario');
  // a legendary gift rises out of its box like the others (its gold glow once replaced the rise)
  await b.run('clear');
  await p.evaluate(async () => {
    const { unbox } = await import('/src/ui/unbox.ts');
    const { spriteUrl } = await import('/src/art/sprites.ts');
    const { services } = await import('/src/services.ts');
    const { hud, modals } = services();
    void unbox(hud, modals, { name: 'prova', image: spriteUrl('fish', 'recipeLeviathan'), note: '', aura: 'leggendaria' });
  });
  await p.waitForTimeout(1600);
  const legend = await p.evaluate(() => {
    const r = document.querySelector('.unbox-prize')?.getBoundingClientRect();
    const box = document.querySelector('.unbox-parcel')?.getBoundingClientRect();
    return r && box ? { h: r.height, above: r.bottom <= box.top + 4 } : null;
  });
  check(b, Boolean(legend && legend.h > 60 && legend.above), `regalo leggendario fuori dalla scatola: ${JSON.stringify(legend)}`);
  var okBest = await b.finish();
}

// 6) the insects (4/12): A on one opens the chase; won (stubbed here: the chase itself is
// core/insectChase.ts and its bench ?retino), the quizzes keep it (?preso), another one flies in;
// lost, it flies to another shore and stays out. Every chase begun is a stroke of the net.
{
  const n = await boot('lago&stanza=lago&preso', { outDir: 'tools/_shots' });
  const p = n.page;
  await n.run('clear');
  const SPOTS = [[8, 31], [47, 18], [39, 7], [23, 5], [7, 8], [3, 20]];
  const stub = (outcome) =>
    p.evaluate(async (o) => {
      // the module the game loaded (after an edit Vite serves it with ?t=…: another instance)
      const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/src/game/chase.ts')) ?? '/src/game/chase.ts';
      const { setChaseLauncher } = await import(url);
      setChaseLauncher(async () => ({ outcome: o, taken: 4, missed: o === 'preso' ? 0 : 3, hearts: 1, ms: 9000 }));
    }, outcome);
  const now = () =>
    p.evaluate(() => {
      const s = window.__casa.store.state;
      return { out: window.__casa.insects(), net: s.insectNet?.count ?? 0, quiz: s.quizTotal ?? 0, dust: s.magic.dust, bugs: s.bestiary.insects };
    });
  const goTo = async (o) => {
    await p.evaluate(([x, y]) => window.__casa.place(x, y + 1, 'up'), SPOTS[o.shore]);
    await p.keyboard.press('KeyZ', { delay: 60 });
  };
  // lost: it flies to another shore, the stroke is spent
  await stub('volato');
  const a = await now();
  await goTo(a.out[0]);
  await p.waitForFunction(() => window.__casa.log().some((e) => e.k === 'insect' && e.d.startsWith('escaped')), null, { timeout: 8000 }).catch(() => {});
  await n.run('clear');
  const b = await now();
  const moved = b.out.find((o) => o.id === a.out[0].id);
  check(n, Boolean(moved) && moved.shore !== a.out[0].shore && b.out.length === 3, `volato: su un'altra riva (${a.out[0].shore} -> ${moved?.shore}), sempre 3 fuori`);
  check(n, b.net === a.net + 1, `colpo di retino speso (${a.net} -> ${b.net})`);
  // won: the quizzes, then it is caught and another one comes
  await stub('preso');
  await goTo(b.out[1]);
  for (let i = 0; i < 40 && !(await has(p, '.veil-quiz')); i++) {
    await p.keyboard.press('KeyZ', { delay: 50 });
    await p.waitForTimeout(150);
  }
  check(n, (await has(p, '.veil-quiz')) > 0, 'caccia vinta: i quiz');
  for (let i = 0; i < 300 && (await has(p, '.veil-quiz')); i++) {
    if (await has(p, '.quiz-start .picker-ok')) await p.locator('.quiz-start .picker-ok').click();
    else if ((await has(p, '.quiz-answer')) && !(await has(p, '.quiz-answer.chosen'))) await p.locator('.quiz-answer.vero').first().click();
    else if (await has(p, '.quiz-submit')) await p.locator('.quiz-submit').click();
    else await p.keyboard.press('KeyZ', { delay: 50 });
    await p.waitForTimeout(120);
  }
  await n.run('shot lago-insetto');
  await n.run('clear');
  const c = await now();
  const id = b.out[1].id;
  check(n, c.bugs[id] === 1 && c.dust === b.dust + 1, `preso: nel Bestiario e un pizzico di polvere (${JSON.stringify(c.bugs)}, polvere ${c.dust})`);
  check(n, c.out.length === 3 && !c.out.some((o) => o.id === id), `ne arriva un altro: ${JSON.stringify(c.out)}`);
  check(n, c.quiz > b.quiz && c.net === b.net + 1, `risposte contate (${b.quiz} -> ${c.quiz}), retino ${c.net}`);
  var okBugs = await n.finish();
}
process.exit(okLake && okShelf && okBest && okBugs ? 0 : 1);
