// Regression check for the "Gira il telefono" overlay.
// The overlay must appear ONLY on touch devices held in portrait, never on a desktop window
// that happens to be taller than wide (e.g. a VS Code side panel).
//
//   node tools/check-rotate.mjs [url]
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5179/';
const cases = [
  { name: 'desktop, tall window', viewport: { width: 500, height: 800 }, hasTouch: false, isMobile: false, expectHint: false },
  { name: 'desktop, wide window', viewport: { width: 1280, height: 720 }, hasTouch: false, isMobile: false, expectHint: false },
  { name: 'phone, portrait', viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, expectHint: true },
  { name: 'phone, landscape', viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, expectHint: false },
];

const browser = await chromium.launch({ channel: 'msedge', headless: true });
let failed = 0;
for (const c of cases) {
  const ctx = await browser.newContext({ viewport: c.viewport, hasTouch: c.hasTouch, isMobile: c.isMobile });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForTimeout(500);
  const visible = await page.locator('#rotate-hint').isVisible();
  const ok = visible === c.expectHint;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}: hint ${visible ? 'visible' : 'hidden'} (expected ${c.expectHint ? 'visible' : 'hidden'})`);
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
