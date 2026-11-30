import playerUrl from '../assets/player.png';
import { sfx } from '../audio/sfx';
import { h } from './modal';

/**
 * The title screen, at every start: bubbly and pastel, like a cute cooking game: pink and cream
 * rays, polka dots, her in the middle, the logo, the subtitle and "tap to start" (the tap also
 * wakes up the audio). The logo is generated: until it is there, a text logo in the game's font.
 * The public subtitle is here; a personal one, if any, comes sealed with the content.
 */
export const GAME_TITLE = 'Anaseyoo~';
export const PUBLIC_SUBTITLE = "A cozy driver's license adventure";

const PICS = import.meta.glob('../assets/title/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const pic = (name: string): string | undefined => PICS[`../assets/title/${name}.png`];

export function showTitle(root: HTMLElement, subtitle?: string): Promise<void> {
  return new Promise((resolve) => {
    const bg = pic('sfondo');
    const logo = pic('logo');
    const veil = h('div', 'veil veil-solid title-veil');
    if (bg) veil.style.backgroundImage = `url(${bg})`;
    const mark = logo ? Object.assign(h('img', 'title-logo'), { src: logo, alt: GAME_TITLE }) : h('div', 'title-logo-text', GAME_TITLE);
    // her, big, in the middle of the rays (the first frame of the sheet: facing us)
    const me = h('div', 'title-hero');
    me.style.backgroundImage = `url(${playerUrl})`;
    veil.append(h('div', 'title-rays'), h('div', 'title-dots'), me, h('div', 'title-box', undefined, [mark, h('div', 'title-sub', subtitle ?? PUBLIC_SUBTITLE), h('div', 'title-start', 'Tocca per iniziare')]));
    root.append(veil);
    let gone = false;
    const go = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      if (gone) return;
      gone = true;
      window.removeEventListener('keydown', go, true);
      // she sees and hears that it worked: a little jingle, everything pops, a soft flash
      sfx.start();
      veil.classList.add('title-go');
      window.setTimeout(() => {
        veil.remove();
        resolve();
      }, 700);
    };
    veil.addEventListener('pointerup', go, { once: true });
    window.addEventListener('keydown', go, true);
  });
}
