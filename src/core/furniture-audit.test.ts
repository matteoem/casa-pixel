import { describe, expect, it } from 'vitest';
import { TILE_SIZE } from '../config';
import { ROOMS } from '../world/rooms';
import type { RoomDef } from '../world/types';
import { FURNITURE_SHOP } from './catalog';
import './advent';
import { composeRoom, setSpriteWidth, turnsOf, type HomeItem } from './home';

/**
 * Every movable piece, turned every way it can: its drawing fills its footprint (so it can go
 * flush against a wall or another piece), and a piece that only mirrors must have no front.
 * Measured on the opaque pixels of the PNGs.
 */
const PNGS = import.meta.glob('../assets/sprites/furniture/*.png', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;
/** The opaque columns of a drawing (8-bit RGBA PNG, as every furniture sprite is): [left, right). */
async function opaqueSpan(sprite: string): Promise<[number, number] | null> {
  const url = PNGS[`../assets/sprites/furniture/${sprite.slice(4)}.png`];
  if (!url) return null;
  const bin = atob(url.slice(url.indexOf(',') + 1));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const u32 = (o: number) => ((bytes[o]! << 24) | (bytes[o + 1]! << 16) | (bytes[o + 2]! << 8) | bytes[o + 3]!) >>> 0;
  const width = u32(16);
  const height = u32(20);
  const idat: Uint8Array[] = [];
  for (let o = 8; o < bytes.length; ) {
    const len = u32(o);
    const type = String.fromCharCode(...bytes.slice(o + 4, o + 8));
    if (type === 'IDAT') idat.push(bytes.slice(o + 8, o + 8 + len));
    o += 12 + len;
  }
  const raw = new Uint8Array(await new Response(new Blob(idat as BlobPart[]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
  const stride = width * 4;
  const px = new Uint8Array(height * stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)]!;
    for (let i = 0; i < stride; i++) {
      const x = raw[y * (stride + 1) + 1 + i]!;
      const a = i >= 4 ? px[y * stride + i - 4]! : 0;
      const b = y > 0 ? px[(y - 1) * stride + i]! : 0;
      const c = i >= 4 && y > 0 ? px[(y - 1) * stride + i - 4]! : 0;
      const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
      const pred = f === 1 ? a : f === 2 ? b : f === 3 ? (a + b) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? a : pb <= pc ? b : c) : 0;
      px[y * stride + i] = (x + pred) & 255;
    }
  }
  let left = width;
  let right = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (px[y * stride + x * 4 + 3]! > 0) {
        left = Math.min(left, x);
        right = Math.max(right, x + 1);
      }
  return [left, right];
}

function canvasWidth(sprite: string): number {
  const url = PNGS[`../assets/sprites/furniture/${sprite.slice(4)}.png`];
  if (!url) return 0;
  const bin = atob(url.slice(url.indexOf(',') + 1, url.indexOf(',') + 40));
  return ((bin.charCodeAt(16) << 24) | (bin.charCodeAt(17) << 16) | (bin.charCodeAt(18) << 8) | bin.charCodeAt(19)) >>> 0;
}
// the same mirroring the game does (art/textures.ts registers the real widths)
setSpriteWidth((s) => (s.startsWith('gen:') ? canvasWidth(s) : 0));

/** No front: turning them changes nothing, the mirror is enough. */
const NO_FRONT = new Set(['plantBushySmall', 'snakePlant', 'plantBushy', 'monstera', 'cactus', 'fiddleFig', 'paperLamp', 'floorLamp', 'sideTable', 'beanbag', 'floorCushion', 'potGeranium', 'potLemon', 'potLavender', 'wateringCan', 'gardenLantern', 'birdBath']);

/**
 * Known gaps, waiting for new drawings. This list may only get SHORTER.
 * - cozyArmchair: 24px wide on one tile, by design (it overflows 4px each side)
 * - sofa: seen from the side it is 21px deep on two tiles, the room in front is for her legs
 * - plants, lamps and the like: older drawings with margins, no front
 */
const KNOWN: ReadonlySet<string> = new Set(['gen:cozyArmchair', 'gen:sofa', 'gen:cactus', 'gen:paperLamp', 'gen:sideTable', 'gen:monstera', 'gen:fiddleFig', 'gen:potGeranium', 'gen:potLemon', 'gen:potLavender', 'gen:wateringCan', 'gen:gardenLantern', 'gen:birdBath', 'gen:beanbag', 'gen:floorCushion', 'gen:plantBushy', 'gen:plantBushySmall', 'gen:snakePlant', 'gen:floorLamp']);

const items = new Map<string, HomeItem & { room: string }>();
for (const def of Object.values(ROOMS))
  for (const [i, p] of (def?.placements ?? []).entries())
    if (!p.fixed && (p.layer ?? 'object') === 'object' && p.sprite.startsWith('gen:')) items.set(p.sprite, { uid: p.id ? `${def!.id}:${p.id}` : `${def!.id}#${i}`, sprite: p.sprite, room: def!.id });
for (const e of FURNITURE_SHOP)
  if ((e.template.layer ?? 'object') === 'object' && !items.has(e.sprite)) items.set(e.sprite, { uid: `${e.sprite}#1`, sprite: e.sprite, room: 'salone' });

describe('every movable piece turns for real and fills its tiles', () => {
  for (const [sprite, item] of items) {
    it(sprite, async () => {
      if (turnsOf(sprite as HomeItem['sprite']) === 2) expect(NO_FRONT.has(sprite.slice(4)), `${sprite} only mirrors: it needs its views (or is it really without a front?)`).toBe(true);
      if (KNOWN.has(sprite)) return;
      const def = ROOMS[item.room as 'salone'] as RoomDef;
      for (let t = 0; t < turnsOf(item.sprite); t++) {
        const home = { placed: [{ ...item, turn: t, room: def.id, x: 3, y: 4 }], backpack: [] };
        const p = composeRoom({ ...def, placements: [] }, home, ROOMS).placements[0]!;
        const span0 = await opaqueSpan(p.sprite);
        expect(span0, `${p.sprite} has no drawing`).not.toBeNull();
        const [l, r] = span0 ?? [0, 0];
        const W = canvasWidth(p.sprite);
        // mirrored: the drawing is flipped inside its own canvas
        const left = (p.dx ?? 0) + (p.flip ? W - r : l);
        const right = (p.dx ?? 0) + (p.flip ? W - l : r);
        const span = (p.w ?? 1) * TILE_SIZE;
        expect(Math.abs(left), `${p.sprite} turn ${t}: starts ${left}px off its tile`).toBeLessThanOrEqual(3);
        expect(Math.abs(right - span), `${p.sprite} turn ${t}: ends at ${right}px, its tiles end at ${span}px`).toBeLessThanOrEqual(3);
      }
    });
  }
});

describe('a pier or bridge is walkable only where it is drawn', () => {
  // the lake's pier once took 3 tiles with a 36 px drawing: on its right she walked on the water
  const bridges = Object.values(ROOMS).flatMap((room) => (room?.placements ?? []).filter((p) => p.bridge).map((p) => ({ room: room!.id, p })));
  for (const { room, p } of bridges) {
    it(`${room}: ${p.sprite}`, async () => {
      const span = await opaqueSpan(p.sprite);
      expect(span, `${p.sprite}: no drawing`).not.toBeNull();
      const [left, right] = span!;
      const dx = p.dx ?? 0;
      for (let c = 0; c < (p.w ?? 1); c++) {
        const covered = Math.min(right + dx, (c + 1) * TILE_SIZE) - Math.max(left + dx, c * TILE_SIZE);
        expect(covered, `${p.sprite}: column ${c} of its footprint has ${covered}px of pier out of ${TILE_SIZE}`).toBeGreaterThanOrEqual(TILE_SIZE / 2);
      }
    });
  }
});
