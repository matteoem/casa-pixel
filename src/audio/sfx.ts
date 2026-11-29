import { audioSettings } from './settings';

/**
 * Sound effects synthesised on the fly with Web Audio (no files): soft, cosy, chiptune-ish.
 * iOS only allows audio after a user gesture, so the context is (re)started on the first tap/key.
 */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function unlockAudioOnGesture(): void {
  const go = () => {
    audio();
    window.removeEventListener('pointerdown', go);
    window.removeEventListener('keydown', go);
  };
  window.addEventListener('pointerdown', go);
  window.addEventListener('keydown', go);
}

function volume(): number {
  return audioSettings().sfx;
}

/** One enveloped oscillator note. */
function tone(freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; delay?: number; slide?: number } = {}): void {
  const a = audio();
  const v = volume();
  if (!a || v <= 0) return;
  const t0 = a.currentTime + (opts.delay ?? 0);
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = opts.type ?? 'square';
  osc.frequency.setValueAtTime(freq, t0);
  if (opts.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * opts.slide), t0 + dur);
  const peak = (opts.gain ?? 0.08) * v;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Filtered noise burst (steps, splash, door). */
function noise(dur: number, opts: { freq?: number; q?: number; gain?: number; delay?: number; type?: BiquadFilterType } = {}): void {
  const a = audio();
  const v = volume();
  if (!a || v <= 0) return;
  const t0 = a.currentTime + (opts.delay ?? 0);
  const len = Math.max(1, Math.floor(a.sampleRate * dur));
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = a.createBufferSource();
  src.buffer = buf;
  const filter = a.createBiquadFilter();
  filter.type = opts.type ?? 'bandpass';
  filter.frequency.value = opts.freq ?? 1200;
  filter.Q.value = opts.q ?? 1;
  const g = a.createGain();
  g.gain.value = (opts.gain ?? 0.15) * v;
  src.connect(filter).connect(g).connect(a.destination);
  src.start(t0);
}

let stepFlip = false;

export const sfx = {
  /** text typing blip (call every couple of characters) */
  blip: () => tone(880 + Math.random() * 60, 0.035, { type: 'square', gain: 0.025 }),
  step: () => {
    stepFlip = !stepFlip;
    noise(0.05, { freq: stepFlip ? 420 : 360, q: 2, gain: 0.08, type: 'lowpass' });
  },
  move: () => tone(660, 0.04, { type: 'square', gain: 0.04 }),
  confirm: () => {
    tone(784, 0.06, { type: 'square', gain: 0.05 });
    tone(1175, 0.08, { type: 'square', gain: 0.045, delay: 0.05 });
  },
  cancel: () => tone(392, 0.08, { type: 'square', gain: 0.045, slide: 0.7 }),
  coin: () => {
    tone(988, 0.06, { type: 'square', gain: 0.05 });
    tone(1319, 0.16, { type: 'square', gain: 0.05, delay: 0.06 });
  },
  levelUp: () => {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.14, { type: 'triangle', gain: 0.09, delay: i * 0.09 }));
    tone(1568, 0.4, { type: 'triangle', gain: 0.07, delay: 0.47 });
  },
  door: () => noise(0.35, { freq: 500, q: 0.7, gain: 0.08, type: 'lowpass' }),
  splash: () => {
    for (let i = 0; i < 5; i++) noise(0.25, { freq: 2500 + i * 300, q: 0.8, gain: 0.06, delay: i * 0.12 });
  },
  whoosh: () => noise(0.5, { freq: 800, q: 0.5, gain: 0.06 }),
  open: () => {
    tone(587, 0.05, { type: 'triangle', gain: 0.06 });
    tone(880, 0.07, { type: 'triangle', gain: 0.06, delay: 0.05 });
  },
  close: () => {
    tone(880, 0.05, { type: 'triangle', gain: 0.05 });
    tone(587, 0.07, { type: 'triangle', gain: 0.05, delay: 0.05 });
  },
  /** the sliding door: a long rusty screech, then the thud */
  screech: () => {
    tone(1180, 0.55, { type: 'sawtooth', gain: 0.03, slide: 0.82 });
    tone(1260, 0.5, { type: 'sawtooth', gain: 0.02, slide: 0.9, delay: 0.08 });
    noise(0.6, { freq: 2200, q: 6, gain: 0.05 });
    noise(0.2, { freq: 300, q: 0.7, gain: 0.1, type: 'lowpass', delay: 0.6 });
  },
  /** scrubbing a stain */
  scrub: () => {
    for (let i = 0; i < 4; i++) noise(0.12, { freq: 1800, q: 1.2, gain: 0.07, delay: i * 0.15 });
  },
  sparkle: () => [1568, 2093, 2637].forEach((f, i) => tone(f, 0.08, { type: 'sine', gain: 0.04, delay: i * 0.06 })),
};
