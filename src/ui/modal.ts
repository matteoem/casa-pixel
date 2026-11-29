import type { Dir } from '../input/input';

/** A key event as menus see it. */
export type MenuKey = Dir | 'a' | 'b' | 'start';

/** Anything that takes over the controls while open (phone, pickers, menus, thoughts). */
export interface Modal {
  onKey(key: MenuKey): void;
}

/** Stack of open modals: the top one gets the keys. */
export class ModalStack {
  private readonly stack: Modal[] = [];

  get active(): Modal | undefined {
    return this.stack[this.stack.length - 1];
  }

  push(m: Modal): void {
    this.stack.push(m);
  }

  remove(m: Modal): void {
    const i = this.stack.lastIndexOf(m);
    if (i >= 0) this.stack.splice(i, 1);
  }
}

/** Small DOM helper used by every overlay. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined) el.textContent = text;
  el.append(...children);
  return el;
}
