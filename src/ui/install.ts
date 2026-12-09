import { h } from './modal';
import { PROVA } from '../devTools';

/**
 * "Install the app" guide, shown when the game is opened in a phone's browser instead of from
 * the Home Screen icon. On iPhone the installed app and Safari keep separate saves, so playing
 * in Safari and then from the icon looks like "lost progress": the guide says it plainly.
 * Android browsers that support it get a one-tap "Installa" button.
 */
interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPrompt | null = null;

/** Call early: Chrome fires this once, before the guide is shown. */
export function captureInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPrompt;
  });
}

const DISMISS_KEY = 'casa:install-dismissed';

export function isInstalled(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
}

function isPhone(): boolean {
  return window.matchMedia('(pointer: coarse)').matches;
}

function isIOS(): boolean {
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

/** Shows the guide if needed; resolves when she chooses to play here anyway (or installs). */
export function installGuideIfNeeded(root: HTMLElement): Promise<void> {
  // the test build is tried in the browser, never installed (it has no offline copy either)
  if (PROVA) return Promise.resolve();
  let dismissed = false;
  try {
    dismissed = window.sessionStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    // no session storage: show it
  }
  if (isInstalled() || !isPhone() || dismissed) return Promise.resolve();
  return new Promise((resolve) => {
    const ios = isIOS();
    const steps = ios
      ? [
          ['1', 'Tocca il tasto Condividi', 'il quadrato con la freccia in su, nella barra di Safari'],
          ['2', 'Scegli “Aggiungi alla schermata Home”', 'scorri un po\' in giù se non lo vedi'],
          ['3', 'Apri il gioco dall\'icona “Anaseyoo~”', 'da lì in poi, sempre da lì'],
        ]
      : [
          ['1', 'Apri il menu del browser', 'i tre puntini in alto a destra'],
          ['2', 'Scegli “Installa app” o “Aggiungi a schermata Home”', ''],
          ['3', 'Apri il gioco dall\'icona “Anaseyoo~”', 'da lì in poi, sempre da lì'],
        ];
    const play = h('button', 'pass-skip', 'Gioca qui lo stesso');
    const install = deferred ? h('button', 'picker-ok', 'Installa') : null;
    const box = h('div', 'panel install', undefined, [
      h('div', 'panel-title', 'Installa Anaseyoo~ sul telefono'),
      h('div', 'install-why', 'Così si apre a tutto schermo, funziona anche senza internet e i tuoi progressi restano al sicuro.'),
      h(
        'div',
        'install-steps',
        undefined,
        steps.map(([n, title, sub]) => h('div', 'install-step', undefined, [h('span', 'install-num', n), h('div', '', undefined, [h('div', 'install-step-title', title), ...(sub ? [h('div', 'install-step-sub', sub)] : [])])])),
      ),
      h('div', 'install-warn', '⚠️ Quello che fai qui nel browser non passa all\'app: meglio installarla subito.'),
      h('div', 'panel-buttons', undefined, [play, ...(install ? [install] : [])]),
    ]);
    const veil = h('div', 'veil veil-solid', undefined, [box]);
    root.append(veil);
    const done = () => {
      try {
        window.sessionStorage.setItem(DISMISS_KEY, '1');
      } catch {
        // fine
      }
      veil.remove();
      resolve();
    };
    play.onclick = done;
    if (install && deferred) {
      const ev = deferred;
      install.onclick = async () => {
        await ev.prompt();
        const choice = await ev.userChoice;
        if (choice.outcome === 'accepted') box.replaceChildren(h('div', 'panel-title', 'Fatto! Ora apri il gioco dall\'icona “Anaseyoo~”.'));
        else done();
      };
    }
  });
}
