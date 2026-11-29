import type { DialogBox } from './ui/dialog';
import type { ModalStack } from './ui/modal';
import type { Phone } from './ui/phone';

/** DOM-side services the Phaser scenes talk to. Filled in by main.ts before the game starts. */
export interface Services {
  dialog: DialogBox;
  modals: ModalStack;
  phone: Phone;
  hud: HTMLElement;
  toast: (text: string) => void;
  /** resolves once the personal content is unlocked (or skipped) */
  ready: Promise<void>;
}

let current: Services | null = null;

export function provideServices(s: Services): void {
  current = s;
}

export function services(): Services {
  if (!current) throw new Error('services not provided yet');
  return current;
}
