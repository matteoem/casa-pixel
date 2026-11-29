// Drives the game in headless Edge and takes screenshots. Dev tool, not shipped.
//
//   node tools/play.mjs <url> <outDir> "<script>"
//
// Script tokens (space separated):
//   U D L R    one step in that direction (a short tap)
//   A B P      press A / B / phone
//   w<ms>      wait
//   s<name>    screenshot to <outDir>/<name>.png
//   t:<text>   type text in the focused field and press Enter (e.g. the passphrase)
import { chromium } from 'playwright-core';

const [url = 'http://localhost:5179/', outDir = '.', script = 's0'] = process.argv.slice(2);
const KEYS = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight', A: 'KeyZ', B: 'KeyX', P: 'Enter' };

const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, hasTouch: true });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url);
await page.waitForTimeout(1200);

for (const token of script.split(/\s+/).filter(Boolean)) {
  const head = token[0];
  const rest = token.slice(1);
  if (token.startsWith('t:')) {
    await page.keyboard.type(token.slice(2));
    await page.keyboard.press('Enter');
    await page.waitForTimeout(900);
  } else if (head === 'w') await page.waitForTimeout(Number(rest));
  else if (head === 's') await page.screenshot({ path: `${outDir}/${rest}.png` });
  else if (KEYS[head]) {
    await page.keyboard.down(KEYS[head]);
    await page.waitForTimeout(60);
    await page.keyboard.up(KEYS[head]);
    await page.waitForTimeout(head === 'A' || head === 'B' || head === 'P' ? 350 : 220);
  } else throw new Error(`unknown token ${token}`);
}

if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
else console.log('ok, no page errors');
await browser.close();
