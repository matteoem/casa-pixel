// first: in the test build the saves get their own keys before any module reads them
import './prova/install';
import { watchLake } from './game/fishing';
import { FAST } from './game/pace';
import '@fontsource/jersey-15/400.css';
import { installErrorLog, logEvent, readLog } from './game/log';
import { maybeVisit, meetGuest, watchVisits } from './game/visits';
import * as Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { content, devAddContent, fetchSealed, passphraseSkipped, savedPassphrase, skipPassphrase, unlock } from './content/bundle';
import { showTitle } from './ui/title';
import { chooseSlot } from './ui/slots';
import { startCloudSync } from './game/cloudSync';
import { interact, pendingQuestObjects } from './game/interactions';
import { insectsOut, respawnInsects } from './core/insects';
import { music } from './audio/music';
import { loadSamples } from './audio/samples';
import { sfx, unlockAudioOnGesture } from './audio/sfx';
import { checkUnlocks, UNLOCKS } from './core/unlocks';
import { checkTrophies, TROPHIES } from './core/trophies';
import { ALL_RECIPES, RECIPE_BOOK } from './content/cookbook';
import { cook } from './game/kitchen';
import { now, store } from './game/store';
import { bindKeyboard, input } from './input/input';
import { BootScene } from './scenes/BootScene';
import { HouseScene } from './scenes/HouseScene';
import { KitchenScene } from './scenes/KitchenScene';
import { ChaseScene } from './scenes/ChaseScene';
import { chase } from './game/chase';
import { LineScene } from './scenes/LineScene';
import { lineFight } from './game/lineFight';
import { FISH, type FishKind } from './core/books';
import { ALL_INSECTS, fieldOf, INSECTS } from './content/insects';
import { materialsOut } from './core/colony';
import { SHORES } from './core/insects';
import { provideServices, services } from './services';
import { mountBadge } from './ui/badge';
import { mountGiftButton } from './ui/giftButton';
import { mountQuestHud } from './ui/questHud';
import { celebrate, floatReward, mountJuice, sparkleBurst, whenNoCelebration } from './ui/juice';
import { levelForXp } from './core/economy';
import { cookLevelFor } from './core/cooking';
import { gameNowOf } from './core/calendar';
import { FULL_DAY_COINS } from './core/state';
import { questStatus } from './core/quests';
import { dayKey } from './core/time';
import { mountControls } from './ui/controls';
import { DialogBox } from './ui/dialog';
import { trackCanvas } from './ui/layout';
import { ModalStack } from './ui/modal';
import { askPassphrase } from './ui/overlays';
import { captureInstallPrompt, installGuideIfNeeded } from './ui/install';

captureInstallPrompt();
import { Phone } from './ui/phone';
import { DEV_TOOLS, PROVA } from './devTools';

// every JavaScript error goes in the event log, from the very start
installErrorLog();
watchVisits();
watchLake();

const app = document.getElementById('app') as HTMLElement;
const hud = document.createElement('div');
hud.id = 'hud';
app.append(hud);

const toastEl = document.createElement('div');
toastEl.className = 'toast';
hud.append(toastEl);
let toastTimer = 0;

// audio starts (and the recorded sounds load) on the very first tap or key, passphrase included
unlockAudioOnGesture(() => void loadSamples());

/**
 * The start: the remembered phrase opens the personal content quietly; then the title screen
 * (with her subtitle when unlocked); the first time, how to install and the phrase (asked once,
 * or skipped); then which game to play.
 */
async function initContent(): Promise<void> {
  const sealed = await fetchSealed();
  const saved = savedPassphrase();
  const unlocked = sealed && saved ? await unlock(saved) : false;
  await showTitle(app, content().title?.subtitle);
  // opened in a phone's browser instead of the installed app: explain how to install first
  await installGuideIfNeeded(app);
  if (sealed && !unlocked) {
    if (saved) await askPassphrase(app, unlock, { changed: true, onSkip: skipPassphrase });
    else if (!passphraseSkipped()) await askPassphrase(app, unlock, { onSkip: skipPassphrase });
  }
  // which game to play (choosing another one restarts on it)
  await chooseSlot(app, store.slot);
  startCloudSync();
}

// dev only: playing the read-only mirror of her game (slot 3): say it, always on screen
if (import.meta.env.DEV && store.mirror) {
  const badge = document.createElement('div');
  badge.textContent = '🔍 SPECCHIO · sola lettura';
  badge.style.cssText = 'position:fixed;left:4px;top:4px;z-index:9999;padding:2px 8px;border-radius:6px;background:#2a1d3a;color:#fde07a;font:12px sans-serif;opacity:.85;pointer-events:none';
  document.body.append(badge);
}

const modals = new ModalStack();
provideServices({
  dialog: new DialogBox(hud),
  modals,
  phone: new Phone(hud, modals),
  hud,
  // after a celebration on screen, not behind it
  toast: (text) =>
    void whenNoCelebration().then(() => {
      toastEl.textContent = text;
      toastEl.classList.add('show');
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 1600);
    }),
  // the "turn the phone" overlay waits for this: the phrase is typed holding the phone upright
  ready: initContent().finally(() => document.body.classList.add('ready')),
});

logEvent('boot', `slot ${store.slot}${store.loaded.source !== 'slot' ? ` (${store.loaded.source})` : ''} ${location.search}`);
const badge = mountBadge(hud, (l) => store.subscribe(l));
mountGiftButton(hud, (l) => store.subscribe(l));
mountQuestHud(hud, badge, (l) => store.subscribe(l), () => services().phone.openApp('promemoria'));
mountJuice(hud);
watchRewards();
// a save that could not be read: say what happened (the data is kept aside, never thrown away)
void services().ready.then(() => {
  if (store.loaded.source === 'copy') services().dialog.show(['Il salvataggio di oggi non si leggeva.', 'Ho ripreso la copia più recente: i progressi sono salvi.']);
  else if (store.loaded.problem) services().dialog.show(["Il salvataggio non si leggeva: l'ho messo da parte, al sicuro.", "Non cancellare l'app: si può recuperare."]);
});
// progressive unlocks: whatever opens up is announced once ("nuova app sul telefono")
store.subscribe(() => queueMicrotask(announceUnlocks));
store.subscribe(() => queueMicrotask(announceTrophies));
const RECIPE_IDS = RECIPE_BOOK.map((r) => r.id);
/** Trophies: celebrated once; the first one opens the portal. (The streak prizes wait on the Calendar.) */
function announceTrophies(): void {
  const first = store.state.trophies.length === 0;
  const t = checkTrophies(store.state, now(), RECIPE_IDS);
  if (!t.newly.length) return;
  store.set(t.state);
  void (async () => {
    for (const id of t.newly) {
      const trophy = TROPHIES.find((x) => x.id === id);
      logEvent('trophy', id);
      if (trophy) await celebrate(`Trofeo: ${trophy.name}!`, 'Ti aspetta nella Hall of Fame');
    }
    if (first) {
      await new Promise<void>((resolve) => services().dialog.show(['Hai sentito anche tu?', 'Nel corridoio, sotto il quadro, è comparso qualcosa di strano… un portale!', 'Chissà dove porta.'], resolve));
    }
  })();
}
function announceUnlocks(): void {
  const r = checkUnlocks(store.state);
  if (!r.newly.length) return;
  store.set(r.state);
  logEvent('unlock', r.newly.join(','));
  const labels = UNLOCKS.filter((u) => r.newly.includes(u.id)).map((u) => u.label);
  sfx.sparkle();
  services().toast(`Novità: ${labels.join(', ')}!`);
}
mountControls(app, input);
// the test panel: dev server and test build only, not under the test pilot (?veloce: its screenshots
// stay as they were). The condition is spelled out instead of DEV_TOOLS because only a literal lets
// the published build drop the import, code and styles
if ((import.meta.env.DEV || import.meta.env.MODE === 'prova') && !FAST) void import('./ui/testPanel').then((m) => m.mountTestPanel(app));
bindKeyboard(input);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  pixelArt: true,
  backgroundColor: '#000000',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, HouseScene, KitchenScene, ChaseScene, LineScene],
});

game.events.once(Phaser.Core.Events.READY, () => trackCanvas(app, hud, game.canvas));

// ?retino=comune|noncomune|raro|leggendario[&specie=<id>][&riva=0-5] (development only): the
// insect minigame's test bench, straight away (once nothing else is on screen), again and again
if (DEV_TOOLS) {
  const q = new URLSearchParams(location.search);
  const kind = q.get('retino');
  if (kind) {
    const pool = INSECTS.filter((i) => i.kind === kind);
    const insect = ALL_INSECTS.find((i) => i.id === q.get('specie')) ?? pool[Math.floor(Math.random() * pool.length)];
    const riva = Number(q.get('riva'));
    const shore = Number.isInteger(riva) && riva >= 0 && riva < SHORES ? riva : Math.floor(Math.random() * SHORES);
    const ready = () => (window as unknown as { __casa?: { idle(): boolean } }).__casa?.idle() && game.scene.isActive('House');
    // the house quiet for 2 s in a row: the welcome dialogs (the portal, with ?sblocca) come a
    // moment after the first idle, and would open over the chase
    let quiet = 0;
    const go = () => {
      if (!insect) return;
      quiet = ready() ? quiet + 1 : 0;
      if (quiet < 7) return void setTimeout(go, 300);
      void chase({ insect, shore, field: fieldOf(insect.id), seed: Math.floor(Math.random() * 100000), bench: true });
    };
    setTimeout(go, 800);
  }
}

// ?lenza=comune|noncomune|raro|leggendario|tutorial (development only): the deep-water minigame's
// test bench ("Giro di lenza"), straight away once nothing else is on screen, again and again;
// `tutorial` is the first deep cast's (a rare fish, explained as it goes)
if (DEV_TOOLS) {
  const asked = new URLSearchParams(location.search).get('lenza');
  const tutorial = asked === 'tutorial';
  const kind = (tutorial ? 'raro' : asked) as FishKind | null;
  if (kind && kind in FISH) {
    const ready = () => (window as unknown as { __casa?: { idle(): boolean } }).__casa?.idle() && game.scene.isActive('House');
    let quiet = 0;
    const go = () => {
      quiet = ready() ? quiet + 1 : 0;
      if (quiet < 7) return void setTimeout(go, 300);
      void lineFight({ kind, seed: Math.floor(Math.random() * 100000), bench: true, tutorial });
    };
    setTimeout(go, 800);
  }
}

// offline support once installed (production build only: in dev it would cache stale modules)
// (not in the test build either: it would keep serving the previous test after a new deploy)
if (import.meta.env.PROD && !PROVA && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// dev only: lets the headless checks inspect the audio
if (DEV_TOOLS) {
  (window as unknown as { __casa: unknown }).__casa = {
    music,
    game,
    store,
    pending: () => [...pendingQuestObjects()],
    phone: () => services().phone,
    interact,
    log: readLog,
    /** the quests she sees now: id, part of the day, done (the test pilot) */
    quests: () => questStatus(store.state, gameNowOf(store.state.calendar), now()).map((q) => ({ id: q.id, phase: q.phase ?? null, done: q.done })),
    addContent: devAddContent,
    /** the insects out now and their shore (k = world/lake.ts INSECT_SPOTS[k]) */
    insects: () => insectsOut(store.state),
    /** the Minuscoli out in the Prato Alto and their place (k = world/meadow.ts TINY_SPOTS[k]) */
    tiny: () => insectsOut(store.state, 'prato'),
    /** the materials out today in the Prato Alto and their place (k = world/meadow.ts MATERIAL_PLACES[k]) */
    materials: () => materialsOut(store.state, now()),
    /** dev: a new lot of insects on the shores now (the lake is drawn again if she is there) */
    insetti: () => {
      store.set(respawnInsects(store.state));
      const house = game.scene.getScene('House') as unknown as { room: { def: { id: string } }; tx: number; ty: number; facing: string; teleport(to: string, x: number, y: number, f: string): void };
      if (house?.room?.def.id === 'lago') house.teleport('lago', house.tx, house.ty, house.facing);
      return insectsOut(store.state);
    },
    meet: meetGuest,
    ring: maybeVisit,
    /** puts her on a tile of the room she is in (the pilot, in the big rooms) */
    place: (x: number, y: number, facing: 'up' | 'down' | 'left' | 'right' = 'down') => {
      const house = game.scene.getScene('House') as unknown as { placePlayer(x: number, y: number, f: string): void };
      house.placePlayer(x, y, facing);
    },
    /** the cooking minigame on any recipe (also the books', closed or not): resolves with the stars */
    cook: (id: string) => {
      const recipe = ALL_RECIPES.find((r) => r.id === id);
      return recipe ? cook(recipe) : Promise.resolve(null);
    },
    /** what is holding the game (the monkey test): scene busy, a modal taking the keys, a dialog, the veils on screen */
    why: () => {
      const house = game.scene.getScene('House') as unknown as { busy?: boolean; moving?: boolean; sliding?: boolean } | null;
      const veils = [...document.querySelectorAll('.veil')].map((v) => v.className.replace(/veil/, '').trim() || 'veil');
      return { busy: Boolean(house?.busy), moving: Boolean(house?.moving || house?.sliding), modal: Boolean(services().modals.active), dialog: services().dialog.isOpen, veils };
    },
    /**
     * Nothing waiting for her (no dialog, no panel over the game or over the phone) and she is
     * not walking: the test scripts wait for this instead of sleeping. The phone may be open.
     */
    idle: () => {
      const house = game.scene.getScene('House') as unknown as { moving?: boolean; sliding?: boolean } | null;
      const panels = [...document.querySelectorAll('.veil')].filter((v) => !v.classList.contains('veil-phone'));
      return !services().dialog.isOpen && panels.length === 0 && !house?.moving && !house?.sliding;
    },
  };
}

/** Every reward, wherever it comes from, is seen and heard: "+N" by the badge, a party on level up. */
function watchRewards(): void {
  const doneIds = (st: typeof store.state) => new Set(questStatus(st, gameNowOf(st.calendar), now()).filter((q) => q.done).map((q) => `${st.calendar.day}:${q.id}`));
  let prev = store.state;
  let prevDone = doneIds(prev);
  store.subscribe((s) => {
    const before = prev;
    prev = s;
    if (s === before) return;
    if (s.xp > before.xp) floatReward(`+${s.xp - before.xp} XP`, 'xp');
    if (s.xp !== before.xp || s.coins !== before.coins) logEvent('reward', `xp ${before.xp}->${s.xp} coins ${before.coins}->${s.coins}`);
    // the day is full (quizzes and scheda): the small party, and the stamp on the calendar
    const today = dayKey(now());
    if (s.streakDays.includes(today) && !before.streakDays.includes(today)) void celebrate('Giornata completa!', `+${FULL_DAY_COINS} monetine · il timbro ti aspetta sul Calendario`);
    if (s.coins > before.coins) window.setTimeout(() => floatReward(`+${s.coins - before.coins} ●`, 'coin'), 150);
    const level = levelForXp(s.xp);
    if (level > levelForXp(before.xp)) void celebrate(`Livello ${level}!`, 'Sei sempre più vicina alla patente');
    const cook = cookLevelFor(s.cookXp);
    if (cook > cookLevelFor(before.cookXp)) window.setTimeout(() => void celebrate(`Cucina: livello ${cook}!`, 'Nuove ricette nel Ricettario'), level > levelForXp(before.xp) ? 2500 : 0);
    const done = doneIds(s);
    for (const id of done) {
      if (prevDone.has(id)) continue;
      const row = document.querySelector(`.quests-row[data-quest="${id.split(':')[1]}"]`);
      if (row) {
        row.classList.add('just-done');
        sparkleBurst(row, 8);
      }
    }
    prevDone = done;
  });
}
