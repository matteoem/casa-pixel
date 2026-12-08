import { describe, expect, it } from 'vitest';
import { FISH_SPECIES } from '../content/fish';
import { ALL_INSECTS } from '../content/insects';
import { caseFor, swimBox } from './museum';

const PNGS = import.meta.glob('../assets/sprites/{museum,insects}/*.png', { eager: true, query: '?inline', import: 'default' }) as Record<string, string>;

/** width and height of a PNG, from its header */
function pngSize(file: string): { w: number; h: number } {
  const url = PNGS[`../assets/sprites/${file}`];
  if (!url) throw new Error(`${file} missing`);
  const bytes = atob(url.slice(url.indexOf(',') + 1, url.indexOf(',') + 40));
  const u32 = (at: number) => ((bytes.charCodeAt(at) << 24) | (bytes.charCodeAt(at + 1) << 16) | (bytes.charCodeAt(at + 2) << 8) | bytes.charCodeAt(at + 3)) >>> 0;
  return { w: u32(16), h: u32(20) };
}

/** the bigger of the two poses, as the museum draws them */
function drawn(group: string, id: string): { w: number; h: number } {
  const a = pngSize(`${group}/${id}.png`);
  const b = pngSize(`${group}/${id}-2.png`);
  return { w: Math.max(a.w, b.w), h: Math.max(a.h, b.h) };
}

describe('a creature stays inside its case', () => {
  const creatures = [
    ...FISH_SPECIES.map((f) => ({ id: f.id, size: drawn('museum', f.id) })),
    ...ALL_INSECTS.filter((i) => !caseFor(i.id).open).map((i) => ({ id: i.id, size: drawn('insects', i.id) })),
  ];

  it('at both ends of its swim, in both poses, it is all inside the water (or the glass)', () => {
    for (const { id, size } of creatures) {
      const c = caseFor(id);
      const box = swimBox(c, size);
      expect(box.left, `${id} (${size.w}x${size.h}) does not fit in ${c.sprite}`).toBeLessThanOrEqual(box.right);
      for (const cx of [box.left, box.right]) {
        expect(cx - size.w / 2, `${id} left`).toBeGreaterThanOrEqual(c.inside.x0);
        expect(cx + size.w / 2, `${id} right`).toBeLessThanOrEqual(c.inside.x1);
        expect(box.y - size.h / 2, `${id} top`).toBeGreaterThanOrEqual(c.inside.y0);
        expect(box.y + size.h / 2, `${id} bottom`).toBeLessThanOrEqual(c.inside.y1);
      }
    }
  });

  it('whole pixels: the swim goes from one whole pixel to another', () => {
    for (const { id, size } of creatures) {
      const box = swimBox(caseFor(id), size);
      expect(Number.isInteger(box.left - size.w / 2) && Number.isInteger(box.y - size.h / 2), id).toBe(true);
    }
  });
});
