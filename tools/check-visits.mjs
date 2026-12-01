// Regression check of the visits (needs `npm run dev`): node tools/check-visits.mjs
// 20 game days of the real game, no dev params: every afternoon the same check the scene runs
// after each interaction; she lets the guest in on even days, ignores the bell on odd ones;
// at night the day turns (as when she sleeps). Prints a table and checks the rules.
import { boot } from './drive.mjs';

const d = await boot('sblocca&stanza=salone');
const { page } = d;
const st = (f) => page.evaluate(f);
// the Christmas welcome done, the scheda done today (the hearts count)
await st(() => {
  const s = window.__casa.store;
  s.set({ ...s.state, tipsSeen: [...s.state.tipsSeen, 'natale'], schede: [...s.state.schede, { day: new Date().toISOString().slice(0, 10), errors: 0, at: new Date().toISOString() }] });
});
const pressA = async (n) => { for (let i = 0; i < n; i++) { await page.keyboard.press('KeyZ', { delay: 50 }); await page.waitForTimeout(120); } };
const rows = [];
for (let k = 0; k < 20; k++) {
  const day = await st(() => window.__casa.store.state.calendar.day);
  // the afternoon of this game day
  await st(() => { const s = window.__casa.store; s.set({ ...s.state, calendar: { ...s.state.calendar, phase: 'pomeriggio' } }); });
  await st(() => { void window.__casa.ring(); });
  await page.waitForTimeout(300);
  await pressA(3); // her thought "Suonano alla porta!"
  const v = await st(() => window.__casa.store.state.visit);
  let opened = false;
  if (v && k % 2 === 0) {
    await st(() => { void window.__casa.meet(); });
    await page.waitForTimeout(200);
    await pressA(6);
    opened = (await st(() => window.__casa.store.state.visit?.stage)) === 'inside';
  }
  // night: a new game day (as when she goes to bed)
  await st(() => { const s = window.__casa.store; s.set({ ...s.state, calendar: { ...s.state.calendar, day: s.state.calendar.day + 1, phase: 'mattina' } }); });
  await page.waitForTimeout(200);
  const after = await st(() => ({ visit: window.__casa.store.state.visit, last: window.__casa.store.state.chatLog.at(-1) }));
  rows.push({ day, guest: v?.guest ?? '-', opened, gone: after.visit === null, chat: v ? (after.last?.id.includes(`visita-${day}`) ? after.last.text.slice(0, 34) : 'NESSUN MESSAGGIO') : '' });
}
console.log('giorno | ospite  | apre | se ne va | messaggio in chat');
for (const r of rows) console.log(`${String(r.day).padStart(6)} | ${r.guest.padEnd(7)} | ${r.guest === '-' ? '    ' : r.opened ? ' sì ' : ' no '} | ${r.guest === '-' ? '        ' : r.gone ? '   sì   ' : '   NO   '} | ${r.chat}`);

// the rules, checked on what the game did
const fail = (m) => d.failures.push(m);
rows.forEach((r, i) => {
  if (i > 0 && rows[i - 1].guest === '-' && r.guest === '-') fail(`giorni ${rows[i - 1].day} e ${r.day} senza visite`);
  if (i > 0 && r.guest !== '-' && r.guest === rows[i - 1].guest) fail(`${r.guest} due volte di fila (giorno ${r.day})`);
  if (r.guest !== '-' && !r.gone) fail(`giorno ${r.day}: l'ospite non se ne va`);
  if (r.guest !== '-' && r.chat === 'NESSUN MESSAGGIO') fail(`giorno ${r.day}: nessun messaggio in chat`);
});
const visits = rows.filter((r) => r.guest !== '-');
console.log(`\nvisite: ${visits.length}/20 giorni · ` + ['lui', 'cugina', 'amica'].map((g) => `${g} ${visits.filter((r) => r.guest === g).length}`).join(' · '));
console.log('cuori:', JSON.stringify(await st(() => Object.fromEntries(Object.entries(window.__casa.store.state.friends).map(([k, f]) => [k, f.points])))));
process.exit((await d.finish()) ? 0 : 1);
