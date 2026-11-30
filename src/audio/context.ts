/**
 * The one shared AudioContext (synth sfx and recorded samples).
 * iOS only allows audio after a user gesture, so the context is (re)started on the first tap/key.
 */
let ctx: AudioContext | null = null;

export function audio(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Starts the context on the first gesture, then runs `then` (e.g. loading the samples). */
export function unlockAudioOnGesture(then?: () => void): void {
  const go = () => {
    audio();
    window.removeEventListener('pointerdown', go, true);
    window.removeEventListener('keydown', go, true);
    then?.();
  };
  // capture phase: the passphrase field stops key propagation, the first key must still count
  window.addEventListener('pointerdown', go, true);
  window.addEventListener('keydown', go, true);
}
