import type { MessagePool } from '../core/messages';
import { openText } from './crypto';
import { DEV_TOOLS } from '../devTools';

/**
 * Personal content (his messages, lines with names, portraits, photos) arrives encrypted in
 * public/content.enc (made by `npm run seal` from reference/content). The game asks for the
 * passphrase once and remembers it. Without it (or without the file) the game still works with
 * generic texts only.
 */
export interface GalleryItem {
  readonly id: string;
  readonly title: string;
  /** level at which the photo unlocks */
  readonly level: number;
  /** data: URL of the pixelated photo */
  readonly src: string;
}

/** Poster for the shop: a 16x16 picture for the wall and a 64x64 one to look at. */
export interface ShopItem {
  readonly id: string;
  readonly title: string;
  readonly price: number;
  readonly src: string;
  readonly big: string;
  /** a present from him: already hers and hung on the wall, never on sale */
  readonly gift?: boolean;
  /** a friend's framed photo, brought at a full heart (`heart` 1-3): never on sale, not hers before */
  readonly friend?: 'lui' | 'cugina' | 'amica';
  readonly heart?: number;
  /** what she reads looking at it on the wall (a friend's photo: its little story) */
  readonly caption?: string;
}

/** A photo ball for the tree: a photo her friends sent, with who sent it and (maybe) its story. */
export interface PhotoBall {
  readonly id: string;
  /** who sent it (first name only) */
  readonly from: string;
  /** the story behind it: optional, nothing is shown without it */
  readonly story?: string;
  /** data: URL, the round pixelated photo on the ball */
  readonly src: string;
  /** data: URL, the photo to look at */
  readonly big: string;
}

export interface ContentBundle {
  readonly messages?: MessagePool;
  /** personal lines by key, e.g. 'greeting.evening'; override the generic ones */
  readonly lines?: Readonly<Record<string, readonly string[]>>;
  /** data: URLs by name, e.g. 'lei-contenta' */
  readonly portraits?: Readonly<Record<string, string>>;
  readonly gallery?: readonly GalleryItem[];
  /** the friends' chats: the name she sees and their daily messages (same timetable as his) */
  readonly chats?: Partial<Record<'cugina' | 'amica', { readonly name: string; readonly messages?: MessagePool }>>;
  /** the people who come to see her: their walking sprite (a sheet like hers, data: URL) */
  readonly guests?: Partial<Record<'lui' | 'cugina' | 'amica', { readonly sheet: string }>>;
  /** the photo balls of the tree to decorate, in the order they come out */
  readonly ornaments?: readonly PhotoBall[];
  readonly shop?: readonly ShopItem[];
  /** music tracks: encrypted mp3 files in public/music; price 0 = free */
  // `gift`: a present (a streak prize): hidden from the shop and the track list until it is hers
  readonly music?: readonly { readonly id: string; readonly title: string; readonly price: number; readonly file: string; readonly gift?: boolean; /** a place track (core/placeMusic.ts): on sale once heard there */ readonly place?: boolean }[];
  /** the online backup's token (fine-grained, only the saves repo): sealed, never in the public code */
  readonly backup?: { readonly token: string };
  /** the personal subtitle of the title screen (the public one is in the code) */
  readonly title?: { readonly subtitle?: string };
}

const PASS_KEY = 'casa:pass';
let current: ContentBundle = {};
let pass: string | null = null;

/** The passphrase that unlocked the content (needed to decrypt the music on demand). */
export function currentPassphrase(): string | null {
  return pass;
}
let sealed: Uint8Array | null = null;

export function content(): ContentBundle {
  return current;
}

/** Development only (the test pilot): add some content as if it came sealed (e.g. a photo ball). */
export function devAddContent(extra: Partial<ContentBundle>): void {
  if (DEV_TOOLS) current = { ...current, ...extra };
}

/** Downloads the encrypted bundle; false if there is none. */
export async function fetchSealed(): Promise<boolean> {
  try {
    const res = await fetch('./content.enc', { cache: 'no-cache' });
    if (!res.ok) return false;
    sealed = new Uint8Array(await res.arrayBuffer());
    return sealed.length > 28;
  } catch {
    return false;
  }
}

/** Tries a passphrase; on success the content becomes available and the passphrase is kept. */
export async function unlock(passphrase: string): Promise<boolean> {
  if (!sealed) return false;
  try {
    current = JSON.parse(await openText(sealed, passphrase.trim())) as ContentBundle;
    pass = passphrase.trim();
    try {
      window.localStorage.setItem(PASS_KEY, passphrase.trim());
      window.localStorage.removeItem(SKIP_KEY);
    } catch {
      // not persisted: she'll be asked again next time
    }
    return true;
  } catch {
    return false;
  }
}

const SKIP_KEY = 'casa:frase-saltata';

/** She chose to play without the phrase: not asked again at every start (Impostazioni has it). */
export function skipPassphrase(): void {
  try {
    window.localStorage.setItem(SKIP_KEY, '1');
  } catch {
    // asked again next time
  }
}

export function passphraseSkipped(): boolean {
  try {
    return window.localStorage.getItem(SKIP_KEY) === '1';
  } catch {
    return false;
  }
}

export function savedPassphrase(): string | null {
  try {
    return window.localStorage.getItem(PASS_KEY);
  } catch {
    return null;
  }
}

/** A personal line if the bundle has it, otherwise the generic fallback. `{n}` etc. are filled in. */
export function line(key: string, fallback: readonly string[], vars: Record<string, string | number> = {}): string[] {
  const src = current.lines?.[key] ?? fallback;
  return src.map((s) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)));
}
