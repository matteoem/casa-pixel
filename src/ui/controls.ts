import type { Dir, Input } from '../input/input';

/**
 * Touch controls: a D-pad on the left (slide your thumb to change direction),
 * A and B on the right, phone button top-right. Built as DOM so they stay crisp.
 */
export function mountControls(root: HTMLElement, target: Input): void {
  const dpad = el('div', 'dpad');
  dpad.innerHTML = '<span class="arm up"></span><span class="arm down"></span><span class="arm left"></span><span class="arm right"></span><span class="hub"></span>';
  const left = el('div', 'pad pad-left');
  left.append(dpad);

  const a = el('button', 'btn btn-a', 'A');
  const b = el('button', 'btn btn-b', 'B');
  const right = el('div', 'pad pad-right');
  right.append(b, a);

  const phone = el('button', 'btn-phone');
  phone.setAttribute('aria-label', 'Telefono');
  phone.innerHTML = '<span class="phone-icon"></span>';

  root.append(left, right, phone);

  let dpadPointer: number | null = null;
  const updateDir = (e: PointerEvent) => {
    const r = dpad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const dead = r.width * 0.12;
    let dir: Dir | null = null;
    if (Math.hypot(dx, dy) > dead) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    target.setDir('touch', dir);
    dpad.dataset.dir = dir ?? '';
  };
  dpad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dpadPointer = e.pointerId;
    dpad.setPointerCapture(e.pointerId);
    updateDir(e);
  });
  dpad.addEventListener('pointermove', (e) => {
    if (e.pointerId === dpadPointer) updateDir(e);
  });
  const release = (e: PointerEvent) => {
    if (e.pointerId !== dpadPointer) return;
    dpadPointer = null;
    target.setDir('touch', null);
    dpad.dataset.dir = '';
  };
  dpad.addEventListener('pointerup', release);
  dpad.addEventListener('pointercancel', release);

  tap(a, () => target.pressA());
  a.addEventListener('pointerdown', () => target.setAHeld('touch', true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) a.addEventListener(ev, () => target.setAHeld('touch', false));
  tap(b, () => target.pressB());
  // held: she runs
  b.addEventListener('pointerdown', () => target.setBHeld('touch', true));
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave'] as const) b.addEventListener(ev, () => target.setBHeld('touch', false));
  tap(phone, () => target.pressPhone());

  // iOS: block double-tap zoom and long-press menus anywhere in the app.
  root.addEventListener('dblclick', (e) => e.preventDefault());
  // iOS Safari ignores user-scalable=no: block pinch zoom (its own gesture events) and zooming
  // with two fingers anywhere on the page
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend'] as const) document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) e.preventDefault();
  }, { passive: false });
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  // holding a button (walking with the d-pad) must not look like a long press to the browser:
  // Android buzzes and starts a selection, iOS can show its magnifier. The controls only use
  // pointer events, so the raw touches on them are cancelled outright.
  for (const el of [dpad, a, b, phone]) {
    el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    el.addEventListener('touchend', (e) => e.preventDefault(), { passive: false });
  }
}

function tap(button: HTMLElement, fn: () => void): void {
  button.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    button.classList.add('pressed');
    fn();
  });
  const up = () => button.classList.remove('pressed');
  button.addEventListener('pointerup', up);
  button.addEventListener('pointercancel', up);
  button.addEventListener('pointerleave', up);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}
