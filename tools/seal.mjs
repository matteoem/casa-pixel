// Encrypts the personal content for the public build.
//
//   npm run seal
//
// Reads reference/content/bundle.json (private repo), inlines the images it points to as
// data: URLs, encrypts everything with the passphrase in reference/.passphrase (or the
// CASA_PASSPHRASE env var) and writes public/content.enc, which is safe to commit.
// Music tracks are encrypted one file each into public/music/<id>.enc, and only when the track
// or the passphrase changed (every encryption gives different bytes: re-sealing 12 MB of music
// at each run would bloat the repository).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sealBytes, sealText } from '../src/content/crypto.ts';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = (p) => `${root}${p}`;

const bundlePath = at('reference/content/bundle.json');
if (!existsSync(bundlePath)) {
  console.error('reference/content/bundle.json not found: clone the private content repo into reference/');
  process.exit(1);
}
const passphrase = (process.env.CASA_PASSPHRASE ?? readFileSync(at('reference/.passphrase'), 'utf8')).trim();
if (!passphrase) throw new Error('empty passphrase');

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
const inline = (rel) => {
  const file = at(`reference/${rel}`);
  return `data:${MIME[extname(file).toLowerCase()] ?? 'application/octet-stream'};base64,${readFileSync(file).toString('base64')}`;
};
const sha = (data) => createHash('sha256').update(data).digest('hex');

const src = JSON.parse(readFileSync(bundlePath, 'utf8'));

// ---- music: one encrypted file per track, re-sealed only when needed -------------------------
mkdirSync(at('public/music'), { recursive: true });
const manifestPath = at('reference/content/.music-sealed.json');
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};
let sealedTracks = 0;
for (const m of src.music ?? []) {
  const bytes = readFileSync(at(`reference/${m.src}`));
  const fingerprint = sha(Buffer.concat([bytes, Buffer.from(`\u0000${sha(passphrase)}`)]));
  const out = at(`public/music/${m.id}.enc`);
  if (manifest[m.id] === fingerprint && existsSync(out)) continue;
  writeFileSync(out, await sealBytes(new Uint8Array(bytes), passphrase));
  manifest[m.id] = fingerprint;
  sealedTracks++;
}
writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

// ---- everything else in one bundle -------------------------------------------------------
const bundle = {
  intro: src.intro,
  messages: src.messages,
  chats: src.chats,
  guests: Object.fromEntries(Object.entries(src.guests ?? {}).map(([k, g]) => [k, { sheet: inline(g.sheet) }])),
  lines: src.lines,
  portraits: Object.fromEntries(Object.entries(src.portraits ?? {}).map(([k, p]) => [k, inline(p)])),
  gallery: (src.gallery ?? []).map((g) => ({ id: g.id, title: g.title, level: g.level, src: inline(g.src) })),
  shop: (src.shop ?? []).map((s) => ({ id: s.id, title: s.title, price: s.price, ...(s.gift ? { gift: true } : {}), ...(s.friend ? { friend: s.friend, heart: s.heart } : {}), ...(s.caption ? { caption: s.caption } : {}), src: inline(s.src), big: inline(s.big) })),
  music: (src.music ?? []).map((m) => ({ id: m.id, title: m.title, price: m.price, ...(m.gift ? { gift: true } : {}), ...(m.place ? { place: true } : {}), file: `music/${m.id}.enc` })),
  // the photo balls of the tree: who sent the photo and its story (optional) travel sealed too
  ornaments: (src.ornaments ?? []).map((o) => ({ id: o.id, from: o.from, ...(o.story ? { story: o.story } : {}), src: inline(o.src), big: inline(o.big) })),
};

// the online backup turns on by itself once the phrase is entered: its token travels sealed here
const tokenPath = at('reference/.backup-token');
if (existsSync(tokenPath)) {
  const token = readFileSync(tokenPath, 'utf8').trim();
  if (token) bundle.backup = { token };
}
const sealed = await sealText(JSON.stringify(bundle), passphrase);
writeFileSync(at('public/content.enc'), sealed);
console.log(
  `sealed ${Object.keys(bundle.portraits).length} portraits, ${bundle.gallery.length} photos, ${bundle.shop.length} posters, ` +
    `${bundle.music.length} tracks (${sealedTracks} re-encrypted), ${bundle.ornaments.length} photo balls, ${Object.keys(bundle.lines ?? {}).length} lines ` +
    `-> public/content.enc (${(sealed.length / 1024).toFixed(0)} KB)`,
);
