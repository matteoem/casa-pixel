// The test pilot: drives the game in headless Edge (needs `npm run dev`), always with ?veloce
// (no waiting for animations), and checks what happened through the event log instead of
// guessing from screenshots.
//
//   node tools/drive.mjs "<params>" "<commands>" [outDir]
//   e.g. node tools/drive.mjs "sblocca&serie=4" "app calendario; tap .cal-day.ready; until unbox; expect unbox; shot claim"
//
// Commands (separated by ";"):
//   app <id>            open the phone on an app          close        close the phone
//   tap <selector>      click the first match             key <A|B|U|D|L|R|P>  press a button
//   walk <U|D|L|R> <n>  n steps                           interact <id>  run an interaction
//   idle                wait until nothing is open/moving until <kind>  wait for that event
//   expect <kind> [txt] fail unless that event happened   no <kind>    fail if it happened
//   clear               A until idle (dialogs, panels)    shot <name>  screenshot in outDir
//   eval <js>           run in the page, print the result state        room, idle, open panels
//   js <file>           run a script file in the page (for code with ";" or new lines)
//   wait <ms>           real time (the game's own clock: Phaser timers are not sped up by ?veloce)
//   noclear             (first command) keep the dialogs of the start (the card of the day…)
// Exit code 1 if a check fails or a JavaScript error is logged. Also usable as a module.
import { chromium } from 'playwright-core';
import { readFileSync, mkdirSync } from 'node:fs';

const KEYS = { A: 'KeyZ', B: 'KeyX', P: 'Enter', U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };

export async function boot(params = '', { url = 'http://localhost:5179/', clear = true, outDir = '.' } = {}) {
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2 });
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(e.message));
  const q = ['veloce', ...params.split('&').filter(Boolean)].join('&');
  const since = Date.now();
  await page.goto(`${url}?${q}`);
  let pass = '';
  try {
    pass = readFileSync('reference/.passphrase', 'utf8').trim();
  } catch {
    // no private content here: the game plays without it
  }
  const has = (sel) => page.locator(sel).count();
  // title, passphrase, slot: until the house is there
  for (let i = 0; i < 60; i++) {
    const ready = await page.evaluate(() => Boolean(window.__casa?.game?.scene?.isActive('House')));
    const start = (await has('.pass-input')) + (await has('.title-veil')) + (await has('.slots'));
    if (ready && !start) break;
    if (await has('.pass-input')) {
      if (pass) await page.locator('.pass-input').fill(pass);
      await page.keyboard.press('Enter');
    } else if ((await has('.title-veil')) || (await has('.slots'))) await page.keyboard.press('KeyZ');
    await page.waitForTimeout(250);
  }
  const d = driver(page, browser, since, pageErrors, outDir);
  await d.untilQuiet();
  if (clear) await d.clear();
  return d;
}

function driver(page, browser, since, pageErrors, outDir) {
  const failures = [];
  const events = () => page.evaluate((t) => window.__casa.log().filter((e) => e.t >= t), since);
  const isIdle = () => page.evaluate(() => window.__casa.idle());
  const d = {
    page,
    failures,
    events,
    isIdle,
    /** a short pause: the start of the game is still drawing, an interaction just began */
    async untilQuiet(ms = 400) {
      await page.waitForTimeout(ms);
    },
    async idle(timeout = 8000) {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if (await isIdle()) return true;
        await page.waitForTimeout(80);
      }
      failures.push('never idle');
      return false;
    },
    /**
     * The lake: A the moment the "!" shows (with ?veloce it lasts ~110 ms, too short for a round
     * trip from here). Installed once in the page, it strikes at every bite from then on.
     */
    async autoStrike() {
      await page.evaluate(() => {
        if (window.__strike) return;
        window.__strike = new MutationObserver(() => {
          // fishing happens in the room: the phase is on <body data-pesca>
          if (document.body.dataset.pesca !== 'bite' || document.body.dataset.struck) return;
          document.body.dataset.struck = '1';
          window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyZ' }));
          setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyZ' })), 30);
        });
        // a new cast can strike again
        new MutationObserver(() => {
          if (document.body.dataset.pesca === 'ready') delete document.body.dataset.struck;
        }).observe(document.body, { attributes: true, attributeFilter: ['data-pesca'] });
        window.__strike.observe(document.body, { attributes: true, attributeFilter: ['data-pesca'] });
      });
    },
    async clear(max = 30) {
      for (let i = 0; i < max; i++) {
        await page.waitForTimeout(120);
        if (await isIdle()) return;
        await page.keyboard.press('KeyZ');
      }
    },
    async until(kind, timeout = 8000) {
      const end = Date.now() + timeout;
      while (Date.now() < end) {
        if ((await events()).some((e) => e.k === kind)) return true;
        await page.waitForTimeout(80);
      }
      failures.push(`no "${kind}" within ${timeout} ms`);
      return false;
    },
    async expect(kind, text = '') {
      const ok = (await events()).some((e) => e.k === kind && e.d.includes(text));
      if (!ok) failures.push(`expected ${kind}${text ? ` "${text}"` : ''}`);
      console.log(`${ok ? 'ok  ' : 'FAIL'} expect ${kind}${text ? ` ${text}` : ''}`);
    },
    async no(kind) {
      const ok = !(await events()).some((e) => e.k === kind);
      if (!ok) failures.push(`unexpected ${kind}`);
      console.log(`${ok ? 'ok  ' : 'FAIL'} no ${kind}`);
    },
    async run(line) {
      const [cmd, ...rest] = line.trim().split(/\s+/);
      const arg = rest.join(' ');
      if (!cmd) return;
      if (cmd === 'app') await page.evaluate((a) => window.__casa.phone().openApp(a), arg);
      else if (cmd === 'close') await page.evaluate(() => window.__casa.phone().close());
      else if (cmd === 'tap') await page.locator(arg).first().click();
      // held a few frames: the pad is read once a frame
      else if (cmd === 'key') await page.keyboard.press(KEYS[arg] ?? arg, { delay: 60 });
      else if (cmd === 'walk') {
        const [dir, n] = rest;
        // a tap towards another direction only turns her (input/walk.ts): turn her first, so
        // every press is one step
        await page.evaluate((f) => window.__casa.game.scene.getScene('House').face(f), { U: 'up', D: 'down', L: 'left', R: 'right' }[dir]);
        for (let i = 0; i < Number(n ?? 1); i++) {
          await page.keyboard.press(KEYS[dir], { delay: 60 });
          await page.waitForTimeout(260);
        }
      } else if (cmd === 'interact') page.evaluate((a) => window.__casa.interact(a), arg).catch(() => {});
      else if (cmd === 'idle') await d.idle();
      else if (cmd === 'until') await d.until(arg);
      else if (cmd === 'expect') await d.expect(rest[0], rest.slice(1).join(' '));
      else if (cmd === 'no') await d.no(arg);
      else if (cmd === 'clear') await d.clear();
      else if (cmd === 'shot') {
        mkdirSync(outDir, { recursive: true });
        await page.screenshot({ path: `${outDir}/${arg}.png` });
        console.log(`shot ${outDir}/${arg}.png`);
      } else if (cmd === 'eval') console.log(JSON.stringify(await page.evaluate(arg)));
      else if (cmd === 'wait') await page.waitForTimeout(Number(arg) || 500);
      else if (cmd === 'js') console.log(JSON.stringify(await page.evaluate(readFileSync(arg, 'utf8'))));
      else if (cmd === 'state')
        console.log(
          await page.evaluate(() => {
            const h = window.__casa.game.scene.getScene('House');
            return `room ${h?.room?.def?.id} · idle ${window.__casa.idle()} · open: ${[...document.querySelectorAll('.veil, .dialog:not([hidden])')].map((e) => e.className).join(' | ') || '-'}`;
          }),
        );
      else failures.push(`unknown command "${cmd}"`);
      if (cmd === 'app' || cmd === 'tap' || cmd === 'key' || cmd === 'close') await page.waitForTimeout(150);
    },
    /** the events since the start, the errors, and the verdict */
    async finish() {
      const ev = await events();
      const errors = [...ev.filter((e) => e.k === 'error').map((e) => e.d), ...pageErrors];
      console.log('--- registro ---');
      for (const e of ev) console.log(`${e.k} ${e.d}`);
      for (const e of errors) failures.push(`JS error: ${e}`);
      await browser.close();
      if (failures.length) console.log(`\nFALLITO:\n- ${failures.join('\n- ')}`);
      else console.log('\nOK');
      return failures.length === 0;
    },
  };
  return d;
}

// command line
if (process.argv[1]?.endsWith('drive.mjs')) {
  const [params = '', script = '', outDir = 'tools/_shots'] = process.argv.slice(2);
  const lines = script.split(';').map((s) => s.trim()).filter(Boolean);
  const keep = lines[0] === 'noclear';
  const d = await boot(params, { clear: !keep, outDir });
  for (const line of keep ? lines.slice(1) : lines) await d.run(line);
  process.exit((await d.finish()) ? 0 : 1);
}
