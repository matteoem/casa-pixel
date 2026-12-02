// The HTML layer over the game (#hud: panels, dialogs, the phone, the kitchen labels) must sit
// exactly on the canvas, on real phone profiles (touch, mobile mode) and in the pilot's window.
// With ?veloce it once stayed at x=0: the 1ms transitions of the fast mode turned Phaser centring
// the canvas into a transition, measured halfway, and the kitchen names ended up under the wrong
// ingredient (the real game, without ?veloce, was fine). Needs `npm run dev`. Exit 1 if anything is off.
//   node tools/check-layout.mjs [url]        (NO_VELOCE=1: without ?veloce, as on her phone)
import { chromium, devices } from 'playwright-core';
import { readFileSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:5179/';
const PROFILES = ['iPhone 13 landscape', 'iPhone 14 Pro Max landscape', 'Galaxy S9+ landscape', 'Pixel 7 landscape', 'pilota'];
let pass = '';
try {
  pass = readFileSync('reference/.passphrase', 'utf8').trim();
} catch {
  // no private content: the game plays without it
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });
let red = false;
for (const name of PROFILES) {
  const dev = name === 'pilota' ? { viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 } : devices[name];
  const ctx = await browser.newContext(dev);
  const p = await ctx.newPage();
  await p.goto(`${url}?${process.env.NO_VELOCE ? '' : 'veloce&'}sblocca&stanza=cucina`);
  for (let i = 0; i < 60; i++) {
    const ready = await p.evaluate(() => Boolean(window.__casa?.game?.scene?.isActive('House')));
    if (ready && !(await p.locator('.pass-input, .title-veil, .slots').count())) break;
    if (await p.locator('.pass-input').count()) {
      if (pass) await p.locator('.pass-input').fill(pass);
      await p.keyboard.press('Enter');
    } else if (await p.getByText('Gioca qui lo stesso').count()) await p.getByText('Gioca qui lo stesso').click();
    else await p.keyboard.press('KeyZ');
    await p.waitForTimeout(200);
  }
  for (let i = 0; i < 20 && !(await p.evaluate(() => window.__casa.idle())); i++) {
    await p.keyboard.press('KeyZ');
    await p.waitForTimeout(120);
  }
  await p.evaluate(() => void window.__casa.cook('pasta-bianco'));
  await p.waitForSelector('.cook-label');
  await p.waitForTimeout(300);
  const m = await p.evaluate(() => {
    const c = document.querySelector('canvas').getBoundingClientRect();
    const hud = document.getElementById('hud').getBoundingClientRect();
    const app = document.getElementById('app');
    const labels = [...document.querySelectorAll('.cook-label')].map((l) => l.getBoundingClientRect());
    return {
      canvas: [Math.round(c.left), Math.round(c.top), Math.round(c.width)],
      hud: [Math.round(hud.left), Math.round(hud.top), Math.round(hud.width)],
      band: Math.round(parseFloat(getComputedStyle(app).getPropertyValue('--band'))),
      overlay: app.classList.contains('pads-overlay'),
      outside: labels.filter((l) => l.left + l.width / 2 < c.left || l.left + l.width / 2 > c.right).length,
    };
  });
  const errs = [];
  if (m.hud.some((v, i) => Math.abs(v - m.canvas[i]) > 1)) errs.push(`#hud ${m.hud} sul canvas ${m.canvas}`);
  if (Math.abs(m.band - m.canvas[0]) > 1) errs.push(`--band ${m.band}, canvas a ${m.canvas[0]}`);
  if (m.overlay !== m.canvas[0] < 120) errs.push(`pads-overlay ${m.overlay} con il canvas a ${m.canvas[0]}`);
  if (m.outside) errs.push(`${m.outside} nomi degli ingredienti fuori dal gioco`);
  if (errs.length) red = true;
  console.log(`${errs.length ? 'ROSSO' : 'ok   '} ${name.padEnd(28)} ${errs.join(' · ') || JSON.stringify(m)}`);
  await ctx.close();
}
await browser.close();
console.log(red ? '\nROSSO' : '\nVERDE');
process.exit(red ? 1 : 0);
