// A typical day, end to end (needs `npm run dev`): the start of the day, a scheda on the armchair,
// the afternoon bell and the guest welcomed, the evening (set: the meals are a cooking minigame),
// to bed, the next day. Checked on the save and the event log, not on screenshots.
//   node tools/check-day.mjs
import { boot } from './drive.mjs';

const d = await boot('sblocca&stanza=salone', { outDir: 'tools/_shots' });
const { page } = d;
const st = (f, a) => page.evaluate(f, a);
const free = () => st(() => window.__casa.idle());
const A = async () => {
  await page.keyboard.press('KeyZ', { delay: 50 });
  await page.waitForTimeout(160);
};
const settle = async () => {
  for (let i = 0, quiet = 0; i < 120 && quiet < 5; i++) {
    if (await free()) {
      quiet++;
      await page.waitForTimeout(200);
      continue;
    }
    quiet = 0;
    await A();
  }
};
const check = (ok, what) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
  if (!ok) d.failures.push(what);
};
const day0 = await st(() => window.__casa.store.state.calendar.day);
await st(() => {
  const s = window.__casa.store;
  s.set({ ...s.state, tipsSeen: [...s.state.tipsSeen, 'natale'] });
});

// 1) a scheda on the armchair (A in front of it, like her)
const schede0 = await st(() => window.__casa.store.state.schede.length);
await st(() => window.__casa.game.scene.getScene('House').placePlayer(2, 6, 'left'));
await A();
for (let i = 0; i < 80 && !(await page.locator('.picker-value').count()); i++) await A();
await A(); // 5 errors, confirmed
await settle();
check((await st(() => window.__casa.store.state.schede.length)) === schede0 + 1, 'scheda registrata');

// 1b) still the morning: a call to him counts (it once answered "only in the afternoon" while
// the day's quest already asked for it)
check((await st(() => window.__casa.store.state.calendar.phase)) === 'mattina', 'ancora mattina');
void page.evaluate(() => void window.__casa.phone().call('lui'));
await page.waitForTimeout(400);
await settle();
check(await st(() => window.__casa.store.state.calledDay === window.__casa.store.state.calendar.day), 'telefonata di mattina fatta');
await page.evaluate(() => window.__casa.phone().close());

// 2) the afternoon: the bell, the guest at the gate, welcomed
await st(() => {
  const s = window.__casa.store;
  s.set({ ...s.state, calendar: { ...s.state.calendar, phase: 'pomeriggio' } });
});
await st(() => { void window.__casa.ring(); });
await settle();
const guest = await st(() => window.__casa.store.state.visit?.guest ?? null);
check(Boolean(guest), `campanello: viene ${guest ?? 'nessuno'}`);
if (guest) {
  await st(() => { void window.__casa.meet(); });
  await settle();
  check((await st(() => window.__casa.store.state.visit?.stage)) === 'inside', 'ospite accolto, in casa');
  check((await st((g) => window.__casa.store.state.friends[g]?.points ?? 0, guest)) > 0, 'cuori saliti (scheda fatta)');
}

// 3) the evening, to bed (A in front of the bed in the bedroom)
await st(() => {
  const s = window.__casa.store;
  s.set({ ...s.state, calendar: { ...s.state.calendar, phase: 'sera' } });
});
await page.goto('http://localhost:5179/?veloce&stanza=camera');
for (let i = 0; i < 60; i++) {
  if (await st(() => Boolean(window.__casa?.game?.scene?.isActive('House')))) break;
  if (await page.locator('.title-veil, .slots').count()) await page.keyboard.press('KeyZ');
  await page.waitForTimeout(250);
}
await settle();
await st(() => window.__casa.game.scene.getScene('House').placePlayer(4, 4, 'left'));
await A();
for (let i = 0; i < 20 && !(await page.locator('.choice').count()); i++) await A();
await A(); // "Sì, buonanotte"
await settle();

// 4) the next day
const s = await st(() => {
  const x = window.__casa.store.state;
  return { day: x.calendar.day, phase: x.calendar.phase, visit: x.visit, last: x.lastVisit, chat: x.chatLog.at(-1)?.id ?? '' };
});
check(s.day === day0 + 1 && s.phase === 'mattina', `giorno nuovo: giorno ${s.day}, ${s.phase}`);
if (guest) {
  check(s.visit === null && s.last?.guest === guest, "l'ospite se n'è andato a dormire");
  check(s.chat.includes('visita-'), 'il suo saluto in chat');
}
process.exit((await d.finish()) ? 0 : 1);
