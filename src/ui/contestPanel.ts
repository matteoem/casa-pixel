import { h, type Modal, type ModalStack } from './modal';

/**
 * The queen's contest explained (decided 11/12: nobody said there was one): the four tiers in a
 * row with their prize, the ones reached ticked, the next one lit; the rules below. The score
 * stays hidden: she sees how far she got, not how much is missing. A or B closes it.
 */
export interface ContestTier {
  readonly name: string;
  readonly prize: string;
  readonly icon: string;
  readonly reached: boolean;
  readonly next: boolean;
}

export function contestPanel(hud: HTMLElement, modals: ModalStack, title: string, tiers: readonly ContestTier[], rules: readonly string[], done: string | null): Promise<void> {
  return new Promise((resolve) => {
    const rows = tiers.map((t) => {
      const img = Object.assign(h('img', 'contest-icon') as HTMLImageElement, { src: t.icon, alt: '' });
      return h('div', `contest-tier${t.reached ? ' reached' : ''}${t.next ? ' next' : ''}`, undefined, [
        h('span', 'contest-mark', t.reached ? '✓' : t.next ? '▶' : ''),
        h('span', 'contest-name', t.name),
        h('span', 'contest-prize', undefined, [img, h('span', '', t.prize)]),
      ]);
    });
    const panel = h('div', 'panel contest', undefined, [
      h('div', 'panel-title', title),
      h('div', 'contest-tiers', undefined, rows),
      ...(done ? [h('div', 'contest-done', done)] : []),
      h('ul', 'contest-rules', undefined, rules.map((r) => h('li', '', r))),
      h('div', 'panel-hint', 'A o B chiudi'),
    ]);
    const veil = h('div', 'veil', undefined, [panel]);
    hud.append(veil);
    const close = () => {
      modals.remove(modal);
      veil.remove();
      resolve();
    };
    veil.onclick = close;
    const modal: Modal = {
      onKey(k) {
        if (k === 'a' || k === 'b' || k === 'start') close();
      },
    };
    modals.push(modal);
  });
}
