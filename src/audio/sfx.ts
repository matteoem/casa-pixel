import { audio } from './context';
import { playSample, startLoop, type LoopName, type SampleName } from './samples';

import { audioSettings } from './settings';

export { unlockAudioOnGesture } from './context';

/**
 * Sound effects. Recorded samples where we have them (kitchen, rewards), little synthesised
 * chiptune tones for the rest and as a fallback while the samples load.
 */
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

/** A sample with a touch of pitch variation (repeated chops/strokes don't sound like a machine gun). */
const varied = (name: SampleName, gain = 1) => playSample(name, { gain, rate: 0.92 + Math.random() * 0.16 });

const synthLevelUp = () => {
  [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.14, { type: 'triangle', gain: 0.09, delay: i * 0.09 }));
  tone(1568, 0.4, { type: 'triangle', gain: 0.07, delay: 0.47 });
};
const synthCoin = () => {
  tone(988, 0.06, { type: 'square', gain: 0.05 });
  tone(1319, 0.16, { type: 'square', gain: 0.05, delay: 0.06 });
};
const synthSparkle = () => [1568, 2093, 2637].forEach((f, i) => tone(f, 0.08, { type: 'sine', gain: 0.04, delay: i * 0.06 }));
const synthStep = () => {
  stepFlip = !stepFlip;
  noise(0.05, { freq: stepFlip ? 420 : 360, q: 2, gain: 0.08, type: 'lowpass' });
};
const synthBlip = () => tone(880 + Math.random() * 60, 0.035, { type: 'square', gain: 0.025 });

/** A kitchen loop (sizzling, boiling, pouring, draining): see samples.ts. */
export const sfxLoop = (name: LoopName, gain = 1, rate = 1) => startLoop(name, gain, rate);

export const sfx = {
  /** text typing blip (call every couple of characters) */
  blip: synthBlip,
  step: synthStep,
  move: () => tone(660, 0.04, { type: 'square', gain: 0.04 }),
  confirm: () => {
    tone(784, 0.06, { type: 'square', gain: 0.05 });
    tone(1175, 0.08, { type: 'square', gain: 0.045, delay: 0.05 });
  },
  cancel: () => tone(392, 0.08, { type: 'square', gain: 0.045, slide: 0.7 }),
  /** "tap to start": three bright rising notes */
  start: () => {
    tone(784, 0.07, { type: 'square', gain: 0.045 });
    tone(988, 0.07, { type: 'square', gain: 0.045, delay: 0.07 });
    tone(1568, 0.16, { type: 'square', gain: 0.05, delay: 0.14 });
  },
  coin: () => playSample('moneta') || synthCoin(),
  levelUp: () => playSample('livello') || synthLevelUp(),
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
  sparkle: () => playSample('scintilla') || synthSparkle(),

  // ---- rewards and phone
  /** a perfect step (three stars) */
  perfect: () => playSample('perfetto') || synthSparkle(),
  /** the dish is served, medal shown */
  medal: () => playSample('medaglia') || synthLevelUp(),
  notify: () => playSample('notifica') || synthCoin(),
  doorbell: () => playSample('campanello') || noise(0.35, { freq: 500, q: 0.7, gain: 0.08, type: 'lowpass' }),
  purchase: () => playSample('acquisto') || synthCoin(),
  page: () => playSample('pagina') || noise(0.15, { freq: 2400, q: 0.6, gain: 0.05 }),

  // ---- kitchen gestures
  chop: () => varied('taglio') || synthStep(),
  crack: () => playSample('uovo') || synthBlip(),
  salt: () => varied('sale') || synthStep(),
  grate: () => varied('grattugia') || synthStep(),
  stir: () => varied('mescolare') || synthStep(),
  whisk: () => varied('frusta') || synthStep(),
  dough: () => varied('impasto') || synthStep(),
  /** the oven timer: it's ready */
  ding: () => playSample('forno') || synthCoin(),
  /** the vacuum sucks up the dust of a tile */
  suck: () => noise(0.16, { freq: 3200, q: 0.9, gain: 0.05, type: 'highpass' }),
};

/**
 * The vacuum's motor while she holds it switched on: filtered noise and a low hum, faded in and
 * out. `stop()` switches it off.
 */
export function vacuumHum(): { stop: () => void } {
  const a = audio();
  const v = volume();
  if (!a || v <= 0) return { stop: () => {} };
  const len = a.sampleRate * 2;
  const buf = a.createBuffer(1, len, a.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = a.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 900;
  filter.Q.value = 0.7;
  const hum = a.createOscillator();
  hum.type = 'sawtooth';
  hum.frequency.value = 118;
  const humGain = a.createGain();
  humGain.gain.value = 0.25;
  const g = a.createGain();
  const t0 = a.currentTime;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.045 * v, t0 + 0.35);
  // the motor spins up: the pitch rises a little
  filter.frequency.setValueAtTime(500, t0);
  filter.frequency.exponentialRampToValueAtTime(900, t0 + 0.4);
  src.connect(filter).connect(g);
  hum.connect(humGain).connect(g);
  g.connect(a.destination);
  src.start(t0);
  hum.start(t0);
  let stopped = false;
  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      const t = a.currentTime;
      g.gain.cancelScheduledValues(t);
      g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      hum.frequency.exponentialRampToValueAtTime(60, t + 0.4);
      src.stop(t + 0.45);
      hum.stop(t + 0.45);
    },
  };
}
