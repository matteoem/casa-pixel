/**
 * Encryption of the personal content (bundle and music). Used by the game (browser) and by
 * tools/seal.mjs (Node, which imports this file directly), so it has no imports and only
 * erasable TypeScript.
 *
 * Format: salt (16 bytes) | iv (12 bytes) | AES-256-GCM ciphertext.
 * Key: PBKDF2-SHA256 of the passphrase (lower case, single spaces), 150k iterations.
 */
const ITERATIONS = 150_000;
const keyCache = new Map<string, Promise<CryptoKey>>();

/**
 * Typed on a phone: case, punctuation and extra spaces must not matter, only the words (the
 * length of the phrase is what protects it).
 */
export function normalizePassphrase(p: string): string {
  return p
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function deriveKey(raw: string, salt: Uint8Array): Promise<CryptoKey> {
  const passphrase = normalizePassphrase(raw);
  const id = `${passphrase}\u0000${Array.from(salt).join(',')}`;
  const cached = keyCache.get(id);
  if (cached) return cached;
  const key = crypto.subtle
    .importKey('raw', new TextEncoder().encode(passphrase), 'PBKDF2', false, ['deriveKey'])
    .then((material) =>
      crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: salt as BufferSource, iterations: ITERATIONS, hash: 'SHA-256' },
        material,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt'],
      ),
    );
  keyCache.set(id, key);
  return key;
}

export async function sealBytes(plain: Uint8Array, passphrase: string): Promise<Uint8Array> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain as BufferSource));
  const out = new Uint8Array(16 + 12 + ct.length);
  out.set(salt, 0);
  out.set(iv, 16);
  out.set(ct, 28);
  return out;
}

/** Throws if the passphrase is wrong or the data was tampered with. */
export async function openBytes(sealed: Uint8Array, passphrase: string): Promise<Uint8Array> {
  const key = await deriveKey(passphrase, sealed.slice(0, 16));
  return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sealed.slice(16, 28) }, key, sealed.slice(28)));
}

export async function sealText(text: string, passphrase: string): Promise<Uint8Array> {
  return sealBytes(new TextEncoder().encode(text), passphrase);
}

export async function openText(sealed: Uint8Array, passphrase: string): Promise<string> {
  return new TextDecoder().decode(await openBytes(sealed, passphrase));
}
