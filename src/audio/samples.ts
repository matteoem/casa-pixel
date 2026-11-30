import { audio } from './context';
import { audioSettings } from './settings';

/**
 * Recorded sounds (src/assets/sounds/: one-shots in mp3, seamless loops in wav).
 * They are decoded after the first gesture; until then, or if one fails to load,
 * the caller falls back to the synthesised sound.
 */
const FILES = import.meta.glob('../assets/sounds/*.{mp3,wav}', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export type SampleName =
  | 'taglio' | 'uovo' | 'sale' | 'grattugia' | 'mescolare' | 'frusta' | 'impasto' | 'forno'
  | 'perfetto' | 'medaglia' | 'livello' | 'moneta' | 'scintilla' | 'notifica' | 'campanello' | 'acquisto' | 'pagina';
export type LoopName = 'sfrigolio' | 'bollore' | 'versare' | 'scolare';

/** Recorded files are much louder than the little synth beeps: this keeps them in the same room. */
const BASE_GAIN = 0.55;

const buffers = new Map<string, AudioBuffer>();
let loading: Promise<void> | null = null;

export function loadSamples(): Promise<void> {
  const a = audio();
  if (!a) return Promise.resolve();
  loading ??= Promise.all(
    Object.entries(FILES).map(async ([path, url]) => {
      const name = path.replace(/^.*\//, '').replace(/\.\w+$/, '');
      try {
        const data = await (await fetch(url)).arrayBuffer();
        buffers.set(name, await a.decodeAudioData(data));
      } catch {
        // stays synthesised
      }
    }),
  ).then(() => undefined);
  return loading;
}

/**
 * Plays a one-shot. Returns false only when the sample is not available (so the caller can
 * fall back); with the sound effects turned off it is "played" silently.
 */
export function playSample(name: SampleName, opts: { gain?: number; rate?: number; delay?: number } = {}): boolean {
  const a = audio();
  const buf = buffers.get(name);
  if (!a || !buf) return false;
  const v = audioSettings().sfx;
  if (v <= 0) return true;
  const src = a.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = opts.rate ?? 1;
  const g = a.createGain();
  g.gain.value = BASE_GAIN * (opts.gain ?? 1) * v;
  src.connect(g).connect(a.destination);
  src.start(a.currentTime + (opts.delay ?? 0));
  return true;
}

/** A loop that fades in and out: level(0..1) while it runs, stop() at the end of the step. */
export interface Loop {
  level(k: number): void;
  stop(): void;
}

const SILENT: Loop = { level: () => undefined, stop: () => undefined };
const running = new Set<Loop>();

export function startLoop(name: LoopName, gain = 1, rate = 1): Loop {
  const a = audio();
  const buf = buffers.get(name);
  const v = audioSettings().sfx;
  if (!a || !buf || v <= 0) return SILENT;
  const src = a.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  src.playbackRate.value = rate;
  const g = a.createGain();
  g.gain.value = 0;
  src.connect(g).connect(a.destination);
  // a random point in the loop, so two pours in a row don't sound identical
  src.start(a.currentTime, Math.random() * buf.duration);
  let current = 0;
  let stopped = false;
  const loop: Loop = {
    level: (k) => {
      const target = Math.max(0, Math.min(1, k));
      if (stopped || Math.abs(target - current) < 0.02) return;
      current = target;
      g.gain.setTargetAtTime(BASE_GAIN * gain * v * target, a.currentTime, 0.05);
    },
    stop: () => {
      if (stopped) return;
      stopped = true;
      running.delete(loop);
      g.gain.setTargetAtTime(0, a.currentTime, 0.06);
      src.stop(a.currentTime + 0.4);
    },
  };
  running.add(loop);
  return loop;
}

/** Silences every loop (leaving a scene halfway through a step). */
export function stopAllLoops(): void {
  for (const l of [...running]) l.stop();
}
