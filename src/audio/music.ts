import { content, currentPassphrase } from '../content/bundle';
import { openBytes } from '../content/crypto';
import { audioSettings, saveAudioSettings } from './settings';

/**
 * Background music: each track is an encrypted mp3 (public/music/<id>.enc), downloaded and
 * decrypted only when chosen, then looped. 'home' is free; the others are bought in the shop.
 * iOS refuses to start audio without a user gesture, so a blocked play() is retried on the
 * next tap or key press.
 */
const el = new Audio();
el.loop = true;
let currentId: string | null = null;
let pendingPlay = false;
const urls = new Map<string, string>();

async function urlFor(id: string): Promise<string | null> {
  const cached = urls.get(id);
  if (cached) return cached;
  const track = content().music?.find((m) => m.id === id);
  const pass = currentPassphrase();
  if (!track || !pass) return null;
  try {
    const res = await fetch(`./${track.file}`);
    if (!res.ok) return null;
    const plain = await openBytes(new Uint8Array(await res.arrayBuffer()), pass);
    const url = URL.createObjectURL(new Blob([plain as BlobPart], { type: 'audio/mpeg' }));
    urls.set(id, url);
    return url;
  } catch {
    return null;
  }
}

function tryPlay(): void {
  el.volume = audioSettings().music;
  if (el.volume <= 0 || !el.src) return;
  el.play().then(
    () => (pendingPlay = false),
    () => (pendingPlay = true),
  );
}

function retryOnGesture(): void {
  const go = () => {
    if (pendingPlay) tryPlay();
  };
  window.addEventListener('pointerdown', go);
  window.addEventListener('keydown', go);
}

retryOnGesture();

export const music = {
  /** Starts the saved track (falls back to 'home'). */
  async start(owned: readonly string[]): Promise<void> {
    const wanted = audioSettings().track;
    await this.play(wanted === 'home' || owned.includes(`music:${wanted}`) ? wanted : 'home');
  },

  async play(id: string): Promise<void> {
    saveAudioSettings({ track: id });
    if (currentId === id && !el.paused) return;
    const url = await urlFor(id);
    if (!url) return;
    currentId = id;
    el.src = url;
    tryPlay();
  },

  /** Plays a track without saving it as her choice (e.g. the intro music). */
  async playTemp(id: string): Promise<void> {
    const url = await urlFor(id);
    if (!url) return;
    currentId = id;
    el.src = url;
    tryPlay();
  },

  setVolume(v: number): void {
    saveAudioSettings({ music: v });
    el.volume = v;
    if (v > 0 && el.paused && el.src) tryPlay();
    if (v <= 0) el.pause();
  },

  get current(): string | null {
    return currentId;
  },
};
