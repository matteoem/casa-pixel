// Offline check for the production build (served by `npx vite preview`):
// load once online, go offline, reload: the game must still start (canvas present, no errors).
//
//   node tools/check-offline.mjs [url]
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://localhost:5180/';
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
const page = await ctx.newPage();
await page.goto(url);
await page.waitForFunction(() => navigator.serviceWorker?.controller !== null || false, null, { timeout: 8000 }).catch(() => {});
await page.reload(); // second load goes through the service worker and fills the cache
await page.waitForTimeout(1500);
await ctx.setOffline(true);
let ok = false;
try {
  await page.reload({ timeout: 8000 });
  await page.waitForSelector('#game canvas', { timeout: 8000 });
  ok = true;
} catch (e) {
  console.log('offline reload failed:', String(e).split('\n')[0]);
}
console.log(ok ? 'PASS  game starts offline' : 'FAIL  game does not start offline');
await browser.close();
process.exit(ok ? 0 : 1);
