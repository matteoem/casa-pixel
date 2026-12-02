// The read-only mirror of her game (dev, slot 3): it loads her latest backup, nothing is ever
// written to GitHub, and a restart brings it back to her copy. Exit 1 if any of that fails.
import { boot } from './drive.mjs';
const d = await boot('', { outDir: 'tools/_shots' });
const p = d.page;
const writes = [];
p.on('request', (r) => { if (/api\.github\.com/.test(r.url()) && r.method() !== 'GET') writes.push(`${r.method()} ${r.url()}`); });
await p.evaluate(() => localStorage.setItem('casa:slot-attivo', '3'));
await p.reload();
await p.waitForTimeout(6000);
const a = await p.evaluate(() => ({ mirror: window.__casa.store.mirror, slot: window.__casa.store.slot, quiz: window.__casa.store.state.quizTotal, coins: window.__casa.store.state.coins }));
console.log('dopo avvio', JSON.stringify(a));
await p.evaluate(() => { const s = window.__casa.store.state; window.__casa.store.set({ ...s, coins: s.coins + 999, quizTotal: 9999 }); });
await p.waitForTimeout(6000); // the backup would fire 4 s after a change
await p.reload();
await p.waitForTimeout(6000);
const b = await p.evaluate(() => ({ quiz: window.__casa.store.state.quizTotal, coins: window.__casa.store.state.coins }));
console.log('dopo riavvio', JSON.stringify(b));
console.log('scritture verso GitHub:', writes.length ? writes : 'nessuna');
await d.run('shot specchio');
const ok = a.mirror && a.slot === 3 && b.quiz === a.quiz && b.coins === a.coins && writes.length === 0;
await d.finish();
console.log(ok ? 'VERDE' : 'ROSSO');
process.exit(ok ? 0 : 1);
