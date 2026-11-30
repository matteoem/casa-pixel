import '@fontsource/jersey-15/400.css';
import * as Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { fetchSealed, savedPassphrase, unlock } from './content/bundle';
import { startCloudSync } from './game/cloudSync';
import { pendingQuestObjects } from './game/interactions';
import { music } from './audio/music';
import { sfx, unlockAudioOnGesture } from './audio/sfx';
import { checkUnlocks, UNLOCKS } from './core/unlocks';
import { store } from './game/store';
import { bindKeyboard, input } from './input/input';
import { BootScene } from './scenes/BootScene';
import { HouseScene } from './scenes/HouseScene';
import { KitchenScene } from './scenes/KitchenScene';
import { provideServices, services } from './services';
import { mountBadge } from './ui/badge';
import { mountQuestHud } from './ui/questHud';
import { mountControls } from './ui/controls';
import { DialogBox } from './ui/dialog';
import { trackCanvas } from './ui/layout';
import { ModalStack } from './ui/modal';
import { askPassphrase } from './ui/overlays';
import { captureInstallPrompt, installGuideIfNeeded } from './ui/install';

captureInstallPrompt();
import { Phone } from './ui/phone';

const app = document.getElementById('app') as HTMLElement;
const hud = document.createElement('div');
hud.id = 'hud';
app.append(hud);

const toastEl = document.createElement('div');
toastEl.className = 'toast';
hud.append(toastEl);
let toastTimer = 0;

/** Personal content: try the remembered passphrase, otherwise ask once (or let her skip). */
async function initContent(): Promise<void> {
  // opened in a phone's browser instead of the installed app: explain how to install first
  await installGuideIfNeeded(app);
  if (!(await fetchSealed())) return;
  const saved = savedPassphrase();
  if (saved && (await unlock(saved))) return;
  await askPassphrase(app, unlock);
}

const modals = new ModalStack();
provideServices({
  dialog: new DialogBox(hud),
  modals,
  phone: new Phone(hud, modals),
  hud,
  toast: (text) => {
    toastEl.textContent = text;
    toastEl.classList.add('show');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 1600);
  },
  // the "turn the phone" overlay waits for this: the phrase is typed holding the phone upright
  ready: initContent().finally(() => document.body.classList.add('ready')),
});

mountBadge(hud, (l) => store.subscribe(l));
mountQuestHud(hud, (l) => store.subscribe(l), () => services().phone.openApp('promemoria'));
// cloud copy of the save (only once a token is set in Impostazioni); restores an empty phone
void startCloudSync().then((restored) => {
  if (restored) services().toast('Progressi ripristinati dal backup');
});
unlockAudioOnGesture();
// progressive unlocks: whatever opens up is announced once ("nuova app sul telefono")
store.subscribe(() => queueMicrotask(announceUnlocks));
function announceUnlocks(): void {
  const r = checkUnlocks(store.state);
  if (!r.newly.length) return;
  store.set(r.state);
  const labels = UNLOCKS.filter((u) => r.newly.includes(u.id)).map((u) => u.label);
  sfx.sparkle();
  services().toast(`Novità: ${labels.join(', ')}!`);
}
mountControls(app, input);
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
  scene: [BootScene, HouseScene, KitchenScene],
});

game.events.once(Phaser.Core.Events.READY, () => trackCanvas(app, hud, game.canvas));

// offline support once installed (production build only: in dev it would cache stale modules)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

// dev only: lets the headless checks inspect the audio
if (import.meta.env.DEV) (window as unknown as { __casa: unknown }).__casa = { music, game, pending: () => [...pendingQuestObjects()] };
