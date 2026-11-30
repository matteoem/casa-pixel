// Regression check for the "Gira il telefono" overlay.
// The overlay must appear ONLY on touch devices held in portrait, never on a desktop window
// that happens to be taller than wide (e.g. a VS Code side panel). And never while the secret
// phrase is being asked: on the iPhone she types it holding the phone upright, and the overlay
// would cover the field.
//
//   node tools/check-rotate.mjs [url]
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5179/';
const phone = { hasTouch: true, isMobile: true };
const cases = [
  { name: 'desktop, tall window', viewport: { width: 500, height: 800 }, hasTouch: false, isMobile: false, expectHint: false },
  { name: 'desktop, wide window', viewport: { width: 1280, height: 720 }, hasTouch: false, isMobile: false, expectHint: false },
  { name: 'phone, portrait, secret phrase asked', viewport: { width: 390, height: 844 }, ...phone, expectHint: false, expectPrompt: true },
  { name: 'phone, portrait, after "Entra senza"', viewport: { width: 390, height: 844 }, ...phone, skip: true, expectHint: true },
  { name: 'phone, landscape, after "Entra senza"', viewport: { width: 844, height: 390 }, ...phone, skip: true, expectHint: false },
];

const browser = await chromium.launch({ channel: 'msedge', headless: true });
let failed = 0;
for (const c of cases) {
  const ctx = await browser.newContext({ viewport: c.viewport, hasTouch: c.hasTouch, isMobile: c.isMobile });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForTimeout(800);
  // phones opened in the browser first see the install guide: play here anyway
  if (await page.locator('.panel.install').count()) {
    await page.getByText('Gioca qui lo stesso').click();
    await page.waitForTimeout(400);
  }
  if (c.skip) {
    await page.locator('.pass-skip').click();
    await page.waitForTimeout(400);
  }
  const visible = await page.locator('#rotate-hint').isVisible();
  const prompt = await page.locator('.pass-input').isVisible();
  let ok = visible === c.expectHint;
  if (c.expectPrompt !== undefined) ok &&= prompt === c.expectPrompt;
  if (!ok) failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${c.name}: hint ${visible ? 'visible' : 'hidden'} (expected ${c.expectHint ? 'visible' : 'hidden'})${c.expectPrompt !== undefined ? `, phrase field ${prompt ? 'visible' : 'hidden'}` : ''}`);
  await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
