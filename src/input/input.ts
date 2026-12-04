export type Dir = 'up' | 'down' | 'left' | 'right';

/**
 * One shared input state fed by both the touch pads and the keyboard.
 * Direction is "held"; A and B are edge-triggered and consumed by whoever reads them.
 */
export class Input {
  private readonly held = new Map<string, Dir>(); // source id -> direction, so touch + keys don't fight
  private aQueued = false;
  private bQueued = false;
  private phoneQueued = false;

  setDir(source: string, dir: Dir | null): void {
    if (dir) this.held.set(source, dir);
    else this.held.delete(source);
  }

  get dir(): Dir | null {
    let last: Dir | null = null;
    for (const d of this.held.values()) last = d;
    return last;
  }

  pressA(): void {
    this.aQueued = true;
  }

  /** A held down (keyboard Z or the touch button): the cooking minigame pours while it is held. */
  private readonly aSources = new Set<string>();
  setAHeld(source: string, held: boolean): void {
    if (held) this.aSources.add(source);
    else this.aSources.delete(source);
  }
  get aHeld(): boolean {
    return this.aSources.size > 0;
  }
  /** B held down (keyboard X or the touch button): she runs while it is held. */
  private readonly bSources = new Set<string>();
  setBHeld(source: string, held: boolean): void {
    if (held) this.bSources.add(source);
    else this.bSources.delete(source);
  }
  get bHeld(): boolean {
    return this.bSources.size > 0;
  }
  pressB(): void {
    this.bQueued = true;
  }
  pressPhone(): void {
    this.phoneQueued = true;
  }

  private lastDir: Dir | null = null;
  private repeatAt = 0;

  /**
   * Edge-triggered direction for menus: fires once when a direction is pressed, then repeats
   * slowly while held (so a long list can be scrolled by holding).
   */
  consumeDirPress(now = performance.now()): Dir | null {
    const d = this.dir;
    if (d !== this.lastDir) {
      this.lastDir = d;
      this.repeatAt = now + 380;
      return d;
    }
    if (d && now >= this.repeatAt) {
      this.repeatAt = now + 140;
      return d;
    }
    return null;
  }

  consumeA(): boolean {
    const v = this.aQueued;
    this.aQueued = false;
    return v;
  }
  consumeB(): boolean {
    const v = this.bQueued;
    this.bQueued = false;
    return v;
  }
  consumePhone(): boolean {
    const v = this.phoneQueued;
    this.phoneQueued = false;
    return v;
  }
}

export const input = new Input();

const KEY_DIRS: Record<string, Dir> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

/** Desktop testing, Game Boy emulator layout: arrows = D-pad, Z = A, X = B, Enter = Start (phone). */
export function bindKeyboard(target: Input): void {
  window.addEventListener('keydown', (e) => {
    // typing in a text field (token, passphrase) must not move her or press A/B
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const dir = KEY_DIRS[e.code];
    if (dir) {
      target.setDir(`key:${e.code}`, dir);
      e.preventDefault();
      return;
    }
    if (e.code === 'KeyZ') target.setAHeld('key', true);
    if (e.code === 'KeyX') target.setBHeld('key', true);
    if (e.repeat) return;
    if (e.code === 'KeyZ') target.pressA();
    else if (e.code === 'KeyX') target.pressB();
    else if (e.code === 'Enter' || e.code === 'NumpadEnter') target.pressPhone();
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'KeyZ') target.setAHeld('key', false);
    if (e.code === 'KeyX') target.setBHeld('key', false);
    if (KEY_DIRS[e.code]) target.setDir(`key:${e.code}`, null);
  });
  window.addEventListener('blur', () => {
    target.setAHeld('key', false);
    target.setBHeld('key', false);
    for (const code of Object.keys(KEY_DIRS)) target.setDir(`key:${code}`, null);
  });
}
