import { content, currentPassphrase } from '../content/bundle';
import { openBytes } from '../content/crypto';
import { trackFor } from '../core/placeMusic';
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

/** volume of the music now (0 while a fade starts); the play is retried on the next gesture */
function tryPlay(volume = audioSettings().music): void {
  el.volume = volume;
  if (audioSettings().music <= 0 || !el.src) return;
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

let fadeTimer = 0;
/** the volume to `target` in `ms` (iOS ignores the volume of an <audio>: there it is a cut) */
function fadeTo(target: number, ms: number): Promise<void> {
  window.clearInterval(fadeTimer);
  const from = el.volume;
  const t0 = performance.now();
  return new Promise((done) => {
    fadeTimer = window.setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      el.volume = Math.max(0, Math.min(1, from + (target - from) * k));
      if (k >= 1) {
        window.clearInterval(fadeTimer);
        done();
      }
    }, 30);
  });
}

/** half of the crossfade between two tracks (decided 4/12: about a second in all) */
const FADE_MS = 500;
/** the switch under way: a newer one makes the older stop where it is */
let switching = 0;

/** Plays a track, fading out the one before and in the new one. */
async function switchTo(id: string): Promise<void> {
  if (currentId === id && !el.paused) return;
  const mine = ++switching;
  const url = await urlFor(id);
  if (!url || mine !== switching) return;
  const want = audioSettings().music;
  if (!el.paused && el.src && want > 0) await fadeTo(0, FADE_MS);
  if (mine !== switching) return;
  currentId = id;
  el.src = url;
  tryPlay(0);
  if (want > 0) await fadeTo(want, FADE_MS);
}

/** the room she is in (the music of the places follows it) and the tracks she owns */
let place = 'salone';
let ownedIds: readonly string[] = [];

/** a track she can play: Home, a free one, or one she owns (gift tracks once given) */
function owns(id: string): boolean {
  const m = content().music?.find((x) => x.id === id);
  return id === 'home' || (!!m && ((m.price === 0 && !m.gift) || ownedIds.includes(`music:${id}`)));
}

const placeNow = (): string => trackFor(place, audioSettings().track, owns);

export const music = {
  /** Starts the music of where she is (her chosen track, or the place's: core/placeMusic.ts). */
  async start(owned: readonly string[], room: string): Promise<void> {
    ownedIds = owned;
    place = room;
    await switchTo(placeNow());
  },

  /** She walked into another room: the music of the places changes with it (a chosen track stays). */
  async enter(room: string, owned: readonly string[]): Promise<void> {
    ownedIds = owned;
    place = room;
    await switchTo(placeNow());
  },

  /** Her choice (Settings › Brano, the shop, a gift): a track, or PLACES; saved, and played now. */
  async play(id: string, owned: readonly string[] = ownedIds): Promise<void> {
    ownedIds = owned;
    saveAudioSettings({ track: id });
    await switchTo(placeNow());
  },

  /** Plays a track without saving it as her choice (e.g. the intro music). */
  async playTemp(id: string): Promise<void> {
    await switchTo(id);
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

  /** her choice: PLACES or a track id */
  get choice(): string {
    return audioSettings().track;
  },
};
