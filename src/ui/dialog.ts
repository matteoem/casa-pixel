import { logEvent } from '../game/log';
import { sfx } from '../audio/sfx';

/**
 * Bottom-of-screen text box, retro style: text types out, A completes the line or goes to the next.
 * DOM-based so the text is crisp at any screen size.
 */
export class DialogBox {
  private readonly box: HTMLDivElement;
  private readonly text: HTMLParagraphElement;
  private pages: readonly string[] = [];
  private page = 0;
  private shown = 0;
  private timer: number | null = null;
  private onDone: (() => void) | null = null;

  constructor(hud: HTMLElement) {
    this.box = document.createElement('div');
    this.box.className = 'dialog';
    this.box.hidden = true;
    this.text = document.createElement('p');
    const next = document.createElement('span');
    next.className = 'dialog-next';
    next.textContent = '▼';
    this.box.append(this.text, next);
    hud.append(this.box);
  }

  private readonly queue: { pages: readonly string[]; onDone?: () => void }[] = [];

  get isOpen(): boolean {
    return !this.box.hidden;
  }

  /**
   * Shows pages; if a dialog is already open, this one waits its turn. (Replacing it would drop
   * the first one's onDone, and whoever waits for it, an interaction, would wait for ever.)
   */
  show(pages: readonly string[], onDone?: () => void): void {
    if (pages.length === 0) return;
    if (this.isOpen) {
      this.queue.push({ pages, onDone });
      return;
    }
    logEvent('dialog', `open ${pages.length}p`);
    this.pages = pages;
    this.page = 0;
    this.onDone = onDone ?? null;
    this.box.hidden = false;
    this.startPage();
  }

  /** Called when the player presses A while the box is open. */
  advance(): void {
    const current = this.pages[this.page] ?? '';
    if (this.shown < current.length) {
      this.shown = current.length;
      this.render();
      return;
    }
    this.page++;
    if (this.page < this.pages.length) {
      this.startPage();
      return;
    }
    this.close();
  }

  close(): void {
    if (!this.box.hidden) logEvent('dialog', 'close');
    this.stopTimer();
    this.box.hidden = true;
    const done = this.onDone;
    this.onDone = null;
    done?.();
    // the next one waiting, unless the one that just ended opened another (it goes first)
    const next = this.box.hidden ? this.queue.shift() : undefined;
    if (next) this.show(next.pages, next.onDone);
  }

  private startPage(): void {
    this.shown = 0;
    this.stopTimer();
    this.render();
    this.timer = window.setInterval(() => {
      const current = this.pages[this.page] ?? '';
      this.shown = Math.min(current.length, this.shown + 1);
      if (this.shown % 2 === 0 && current[this.shown - 1] !== ' ') sfx.blip();
      this.render();
      if (this.shown >= current.length) this.stopTimer();
    }, 22);
  }

  private render(): void {
    const current = this.pages[this.page] ?? '';
    this.text.textContent = current.slice(0, this.shown);
    this.box.classList.toggle('complete', this.shown >= current.length);
  }

  private stopTimer(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }
}
