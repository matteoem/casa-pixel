// The Island and the Prato Alto (8/12; needs `npm run dev`): from the Deep Waters the trawler lands
// at the Island; a magic portion eaten at the stump's crack and she is in the Prato Alto; a material
// picked with A (Zaino, save); the Decana: her story and a stage of the colony built (materials and
// quizzes spent, the drawing changes); a Minuscolo caught (the chase stubbed as in check-lago: the
// chase itself is the lake's, its bench ?retino), in the Bestiario under "Minuscoli"; out through
// the crack back to the Island, aboard again; inside the colony at stage 1 (11/12). Screenshots in tools/_shots/isola-*.png, prato-*.png.
//   node tools/check-isola.mjs
import { boot } from './drive.mjs';

const check = (d, ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) d.failures.push(what);
};
const has = (page, sel) => page.locator(sel).count();

const d = await boot('abissi&preso', { outDir: 'tools/_shots' });
const { page } = d;
const st = (f, arg) => page.evaluate(f, arg);
const house = () => st(() => {
  const h = window.__casa.game.scene.getScene('House');
  return { room: h.room.def.id, x: h.tx, y: h.ty, sailing: h.sailing };
});
const log = (k) => st((kind) => window.__casa.log().filter((e) => e.k === kind).map((e) => e.d), k);
const save = () => st(() => {
  const s = window.__casa.store.state;
  return { portions: s.magic.portions, colony: s.colony, bugs: s.bestiary.insects, quiz: s.quizTotal ?? 0, net: s.insectNet?.count ?? 0 };
});
const W = await st(async () => {
  const m = await import('/src/world/meadow.ts');
  const i = await import('/src/world/island.ts');
  return { mats: m.MATERIAL_PLACES, tiny: m.TINY_SPOTS, arrive: m.PRATO_ARRIVE, stump: i.STUMP_FRONT, landing: i.ISLAND_ARRIVE };
});
const TINY = await st(async () => (await import('/src/content/insects.ts')).TINY_INSECTS.map((i) => i.id));
await d.run('clear');
// one magic portion in the Zaino (a dish cooked with the dust)
await st(() => {
  const s = window.__casa.store.state;
  window.__casa.store.set({ ...s, magic: { ...s.magic, portions: 1, gifted: true } });
});

// 1) by the Island's landing, A: ashore
await st(() => window.__casa.place(24, 8, 'up'));
await page.waitForTimeout(300);
await d.run('shot isola-approdo');
await d.run('key A');
await page.waitForTimeout(1200);
await d.run('shot isola-arrivo');
await d.run('clear');
const ashore = await house();
check(d, ashore.room === 'isola' && !ashore.sailing && ashore.x === W.landing.x && ashore.y === W.landing.y && (await log('boat')).includes('island'), `sbarcata sull'Isola (${JSON.stringify(ashore)})`);

// 2) the stump's crack: the portion eaten, she is in the Prato Alto
await st(([x, y]) => window.__casa.place(x, y, 'up'), [W.stump.x, W.stump.y]);
await page.waitForTimeout(300);
await d.run('shot isola-ceppo');
await d.run('key A');
await page.waitForTimeout(300);
// her look at the stump first (2 lines, no explanation: an environmental puzzle), then the question
await d.run('key A');
await page.waitForTimeout(300);
await d.run('key A');
await page.waitForTimeout(300);
await d.run('key A'); // "Mangi una porzione magica?" yes
await page.waitForTimeout(2000);
await d.run('shot prato-arrivo');
await d.run('clear');
const small = await house();
const s1 = await save();
check(d, small.room === 'prato' && s1.portions === 0 && (await log('prato')).includes('in'), `una porzione mangiata, nel Prato Alto (${JSON.stringify(small)}, porzioni ${s1.portions})`);

// 3) a material of today picked with A
const out = await st(() => window.__casa.materials());
check(d, out.length === 5, `materiali di oggi: ${JSON.stringify(out)}`);
const m = out[0];
await st(([x, y]) => window.__casa.place(x, y + 1, 'up'), [W.mats[m.spot].x, W.mats[m.spot].y]);
await page.waitForTimeout(300);
await d.run('shot prato-materiale');
await d.run('key A');
await d.run('clear');
const s2 = await save();
check(d, s2.colony.mats[m.mat] === 1 && s2.colony.picked?.spots.includes(m.spot) && (await log('material')).includes(`${m.mat} ${m.spot}`), `raccolto: ${m.mat} (${JSON.stringify(s2.colony.mats)})`);
check(d, !(await st(() => window.__casa.materials())).some((x) => x.spot === m.spot), 'sparito dal suo posto fino a domani');
await d.run('app zaino');
check(d, (await page.locator('.backpack-item', { hasText: 'Semi' }).count()) + (await page.locator('.backpack-item', { hasText: 'Rametti' }).count()) + (await page.locator('.backpack-item', { hasText: 'Briciole' }).count()) + (await page.locator('.backpack-item', { hasText: 'Petali' }).count()) + (await page.locator('.backpack-item', { hasText: 'rugiada' }).count()) + (await page.locator('.backpack-item', { hasText: 'Resina' }).count()) === 1, 'nello Zaino');
await d.run('shot prato-zaino');
await d.run('close');

// 4) the Decana: the first part of her story, then the first stage (materials and quizzes ready)
await st(() => {
  const s = window.__casa.store.state;
  const d = new Date();
  if (d.getHours() < 4) d.setDate(d.getDate() - 1);
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  window.__casa.store.set({ ...s, colony: { ...s.colony, mats: { seed: 2, twig: 3, petal: 1 } }, quizDays: { ...s.quizDays, [today]: { segnali: [25, 2] } } });
});
await page.waitForTimeout(300);
await st(() => window.__casa.place(25, 18, 'up'));
await page.waitForTimeout(300);
await d.run('shot prato-colonia-0');
await d.run('key A');
await page.waitForTimeout(700);
await d.run('shot prato-decana');
await d.run('clear');
const s3 = await save();
check(d, s3.colony.stage === 1 && JSON.stringify(s3.colony.mats) === '{"petal":1}' && (await log('colony')).includes('stage 1'), `la porta ricostruita: tappa ${s3.colony.stage}, materiali ${JSON.stringify(s3.colony.mats)}`);
await d.run('shot prato-colonia-1');
// again today: tomorrow
await d.run('key A');
await d.run('clear');
const s3b = await save();
check(d, s3b.colony.stage === 1, 'una tappa al giorno');

// 5) a Minuscolo: the chase won (stubbed), the quizzes (?preso), in the Bestiario under Minuscoli
await st(async () => {
  // the module the game loaded (after an edit Vite serves it with ?t=…: another instance)
  const url = performance.getEntriesByType('resource').map((e) => e.name).find((n) => n.includes('/src/game/chase.ts')) ?? '/src/game/chase.ts';
  const { setChaseLauncher } = await import(url);
  setChaseLauncher(async () => ({ outcome: 'preso', taken: 4, missed: 0, hearts: 1, ms: 9000 }));
});
const tiny = await st(() => window.__casa.tiny());
check(d, tiny.length === 2 && tiny.every((o) => TINY.includes(o.id)), `Minuscoli nel Prato Alto: ${JSON.stringify(tiny)}`);
const bug = tiny[0];
await st(([x, y]) => window.__casa.place(x, y + 1, 'up'), [W.tiny[bug.shore].x, W.tiny[bug.shore].y]);
await page.waitForTimeout(300);
await d.run('shot prato-minuscolo');
await page.keyboard.press('KeyZ', { delay: 60 });
for (let i = 0; i < 40 && !(await has(page, '.veil-quiz')); i++) {
  await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(150);
}
check(d, (await has(page, '.veil-quiz')) > 0, 'caccia vinta: i quiz');
for (let i = 0; i < 300 && (await has(page, '.veil-quiz')); i++) {
  if (await has(page, '.quiz-start .picker-ok')) await page.locator('.quiz-start .picker-ok').click();
  else if ((await has(page, '.quiz-answer')) && !(await has(page, '.quiz-answer.chosen'))) await page.locator('.quiz-answer.vero').first().click();
  else if (await has(page, '.quiz-submit')) await page.locator('.quiz-submit').click();
  else await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(120);
}
await page.waitForTimeout(400);
await d.run('shot prato-minuscolo-preso');
await d.run('clear');
const s4 = await save();
check(d, s4.bugs[bug.id] === 1 && s4.net === s3.net + 1 && s4.quiz > s3.quiz && (await log('insect')).includes(`${bug.id} new`), `preso ${bug.id}: Bestiario, retino ${s3.net} -> ${s4.net}, quiz ${s3.quiz} -> ${s4.quiz}`);
const after = await st(() => window.__casa.tiny());
check(d, after.length === 2 && !after.some((o) => o.id === bug.id), `ne arriva un altro: ${JSON.stringify(after)}`);
check(d, (await st(() => window.__casa.insects())).every((o) => !TINY.includes(o.id)), 'al lago nessun Minuscolo');
await d.run('app bestiario');
await page.locator('.shop-tab', { hasText: 'Minuscoli' }).click();
await page.waitForTimeout(300);
check(d, (await has(page, '.bestiary-cell')) === 12 && (await has(page, '.bestiary-cell.won')) === 1, 'Bestiario › Minuscoli: 12 creature, una presa');
await d.run('shot prato-bestiario');
await d.run('close');
await d.run('clear');

// 5b) inside the colony (11/12): in through its door at stage 1, the guard, the ruined hall, the
// passage to a room not rebuilt caved in, out again to the meadow
await st(() => window.__casa.place(22, 18, 'up'));
await d.run('key A');
await page.waitForTimeout(1500);
await d.run('clear');
const inside = await house();
const people = () => st(() => window.__casa.game.scene.getScene('House').room.def.placements.map((p) => p.interact).filter(Boolean));
check(d, inside.room === 'coloniaIngresso' && (await people()).includes('formicaColonia:guardia'), `dentro la colonia, la guardia all'ingresso (${JSON.stringify(inside)})`);
await d.run('shot colonia-ingresso');
await d.run('walk U 4');
await page.waitForTimeout(1200);
await d.run('clear');
const hall = await house();
const ppl = await people();
check(d, hall.room === 'coloniaRegina' && ppl.includes('troneVuoto') && !ppl.includes('regina') && ppl.filter((i) => i === 'passaggioCrollato').length === 3, `la sala in rovina, tre passaggi crollati (${JSON.stringify(hall)}, ${ppl.join(',')})`);
await d.run('shot colonia-sala-rovina');
await st(() => window.__casa.place(1, 6, 'left'));
await d.run('key L');
await page.waitForTimeout(800);
check(d, (await house()).room === 'coloniaRegina', 'il magazzino non ancora ricostruito non si raggiunge');
await d.run('clear');
await st(() => window.__casa.place(7, 8, 'down'));
await d.run('walk D 1');
await page.waitForTimeout(1200);
await d.run('clear');
await st(() => window.__casa.place(4, 6, 'down'));
await d.run('walk D 1');
await page.waitForTimeout(1500);
await d.run('clear');
const outside = await house();
check(d, outside.room === 'prato', `fuori dalla colonia, di nuovo nel Prato (${JSON.stringify(outside)})`);

// 6) the colony rebuilt (its last drawing), then out through the crack and aboard again
await st(() => {
  const s = window.__casa.store.state;
  window.__casa.store.set({ ...s, colony: { ...s.colony, stage: 5 } });
});
await page.waitForTimeout(400);
await st(() => window.__casa.place(22, 19, 'up'));
await page.waitForTimeout(300);
await d.run('shot prato-colonia-5');
await st(([x, y]) => window.__casa.place(x, y, 'down'), [W.arrive.x, W.arrive.y]);
await d.run('key A');
await page.waitForTimeout(300);
await d.run('key A'); // "Esco dalla fessura?" yes
await page.waitForTimeout(1800);
await d.run('clear');
const big = await house();
check(d, big.room === 'isola' && big.x === W.stump.x && big.y === W.stump.y && (await log('prato')).includes('out'), `fuori dalla fessura, di nuovo grande sull'Isola (${JSON.stringify(big)})`);
await st(([x, y]) => window.__casa.place(x, y, 'right'), [W.landing.x, W.landing.y]);
await d.run('key A');
await page.waitForTimeout(1200);
await d.run('clear');
const aboard = await house();
check(d, aboard.room === 'abissi' && aboard.sailing && (await log('boat')).includes('from island'), `di nuovo a bordo, nelle Acque Profonde (${JSON.stringify(aboard)})`);
process.exit((await d.finish()) ? 0 : 1);
