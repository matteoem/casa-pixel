import { noise } from './kit';

/**
 * The ground of the recipe lake, painted pixel by pixel from its map (content/lake.ts), the way the
 * reference draws it (reference/pacchetti/lago/01-02): meadow in patches, the dirt path, golden
 * wheat, flowers, sand, the water lighter by the shore and deep in the middle with short wavelets,
 * an earth bank where the land drops into the water, the forest as a mass of round crowns. The
 * borders between grounds are round and wobble a little, but the middle of a tile (SURE) is always
 * its own ground, so what she sees matches where she can walk. Pure: no Phaser, no DOM.
 */
export interface Painted {
  readonly w: number;
  readonly h: number;
  readonly data: Uint8ClampedArray;
}

const T = 16;
/** the middle of a tile that is always its own ground: pixels SURE..15-SURE of each tile */
export const SURE = 5;

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

const LAKE_COLORS = {
  grass: ['#5d9a43', '#6aa84a', '#79b753', '#8cc65e'].map(hex),
  blade: hex('#4b8538'),
  under: ['#4a7d3a', '#557f3c', '#62913f'].map(hex),
  litter: ['#8a5a32', '#a87240'].map(hex),
  orchard: ['#6aa84a', '#79b753', '#86c25a'].map(hex),
  path: ['#c99a5e', '#d6a96b', '#e2b97c'].map(hex),
  pathEdge: hex('#b5844d'),
  pebble: hex('#a7845e'),
  sand: ['#e4cc94', '#ecd7a3', '#f3e2b5'].map(hex),
  wheat: ['#c99a2e', '#ddb33f', '#eccb5a', '#f6df85'].map(hex),
  flowers: ['#f2a7c3', '#fff7e0', '#ffe07a', '#c9a7f2', '#f28f8f'].map(hex),
  water: ['#2b6a95', '#31789f', '#3a8db0', '#4ba6c2', '#68bfd0'].map(hex),
  wave: hex('#8fd3e0'),
  foam: hex('#cdeff2'),
  bank: ['#5c3a22', '#7a4f2c'].map(hex),
  reedWater: ['#3a8a9a', '#4a9c9c'].map(hex),
  canopyDark: hex('#183526'),
  crowns: [
    ['#183526', '#23502f', '#2f6b38', '#44833c', '#6fae4c'],
    ['#14302c', '#1d463a', '#285c45', '#367354', '#5a9a6a'],
    ['#183526', '#2a5732', '#3a7038', '#548f42', '#7fb955'],
  ].map((r) => r.map(hex)),
};

/** smooth value noise, cells of `k` px */
function smooth(x: number, y: number, seed: number, k: number): number {
  const fx = x / k;
  const fy = y / k;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = noise(x0, y0, seed);
  const b = noise(x0 + 1, y0, seed);
  const c = noise(x0, y0 + 1, seed);
  const d = noise(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/**
 * The ground at a pixel: of the four tiles around it, the one that weighs most (the nearer its
 * middle, the more it weighs), the borders wobbled a little. So corners come out round and
 * diagonals slanted, and in the middle of a tile (SURE) it is always its own.
 */
export function groundAt(map: readonly string[], px: number, py: number): string {
  const wx = (smooth(px, py, 11, 7) - 0.5) * 3;
  const wy = (smooth(px, py, 12, 7) - 0.5) * 3;
  const fx = (px + 0.5 + wx) / T - 0.5;
  const fy = (py + 0.5 + wy) / T - 0.5;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const ax = fx - x0;
  const ay = fy - y0;
  const tile = (x: number, y: number) => {
    const row = map[Math.max(0, Math.min(map.length - 1, y))]!;
    return row[Math.max(0, Math.min(row.length - 1, x))]!;
  };
  const ks = [tile(x0, y0), tile(x0 + 1, y0), tile(x0, y0 + 1), tile(x0 + 1, y0 + 1)];
  const ws = [(1 - ax) * (1 - ay), ax * (1 - ay), (1 - ax) * ay, ax * ay];
  let best = ks[0]!;
  let most = -1;
  for (let i = 0; i < 4; i++) {
    let sum = 0;
    for (let j = 0; j < 4; j++) if (ks[j] === ks[i]) sum += ws[j]!;
    if (sum > most) {
      most = sum;
      best = ks[i]!;
    }
  }
  return best;
}

/** water: the lake's and the canal's, the reeds' and, in the Deep Waters, the fog's */
const isWet = (c: string) => c === 'w' || c === 'r' || c === 'n';

/**
 * The Deep Waters' water (8/12): the same painting, darker and colder (the night-blue ramp side of
 * the palette, Art Bible §4: blue for magic), the foam and the wavelets dimmer.
 */
const DEEP = {
  water: ['#0f2840', '#143250', '#1a3e60', '#245272', '#2f6886'].map(hex),
  wave: hex('#4f8fae'),
  foam: hex('#8cc3d2'),
  reedWater: ['#173d56', '#1c4862'].map(hex),
};

/**
 * The Prato Alto (8/12): she is as small as an ant, so the ground is bare earth, the colours of
 * the wood and leaf ramps of art/ramps.ts (w e r t, A S D F G): the earth in patches with little
 * grains, the trodden lane lighter, moss in the corners, and under the tufts of the walls a dense
 * mass of blades (the tufts are drawn over it by the scene).
 */
const PRATO = {
  grass: ['#6e3a27', '#94532f', '#94532f', '#a8653a'].map(hex),
  blade: hex('#4a2621'),
  path: ['#b8703c', '#c47e44', '#d8924f'].map(hex),
  pathEdge: hex('#94532f'),
  pebble: hex('#c4b8a8'),
  under: ['#2a5732', '#44833c', '#44833c'].map(hex),
  litter: ['#6e3a27', '#94532f'].map(hex),
  blades: ['#183526', '#2a5732', '#44833c', '#6fae4c', '#a8d566'].map(hex),
};

/** for each water tile, how many tiles to the nearest land (0 on land) */
function depthOf(map: readonly string[]): number[][] {
  const h = map.length;
  const w = map[0]!.length;
  const d = map.map((r) => [...r].map((c) => (isWet(c) ? Infinity : 0)));
  const todo: [number, number][] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[y]![x] === 0) todo.push([x, y]);
  for (let i = 0; i < todo.length; i++) {
    const [x, y] = todo[i]!;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx;
      const ny = y + dy;
      if (ny < 0 || ny >= h || nx < 0 || nx >= w || d[ny]![nx]! <= d[y]![x]! + 1) continue;
      d[ny]![nx] = d[y]![x]! + 1;
      todo.push([nx, ny]);
    }
  }
  return d;
}

export function paintLake(map: readonly string[], look: 'lake' | 'deep' | 'prato' = 'lake'): Painted {
  const C = look === 'deep' ? { ...LAKE_COLORS, ...DEEP } : look === 'prato' ? { ...LAKE_COLORS, ...PRATO } : LAKE_COLORS;
  const tw = map[0]!.length;
  const th = map.length;
  const W = tw * T;
  const H = th * T;
  const data = new Uint8ClampedArray(W * H * 4);
  const ground = new Array<string>(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) ground[y * W + x] = groundAt(map, x, y);
  const g = (x: number, y: number) => ground[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))]!;
  const depth = depthOf(map);
  // the water's depth, smooth between tile centres (tiles from the shore)
  const deep = (x: number, y: number) => {
    const fx = x / T - 0.5;
    const fy = y / T - 0.5;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const at = (i: number, j: number) => Math.min(4, depth[Math.max(0, Math.min(th - 1, j))]![Math.max(0, Math.min(tw - 1, i))]!);
    const ax = fx - x0;
    const ay = fy - y0;
    return (at(x0, y0) * (1 - ax) + at(x0 + 1, y0) * ax) * (1 - ay) + (at(x0, y0 + 1) * (1 - ax) + at(x0 + 1, y0 + 1) * ax) * ay;
  };
  const put = (x: number, y: number, c: readonly number[], k = 1) => {
    const i = (y * W + x) * 4;
    data[i] = c[0]! * k;
    data[i + 1] = c[1]! * k;
    data[i + 2] = c[2]! * k;
    data[i + 3] = 255;
  };

  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const c = g(x, y);
      const n = noise(x, y, 5);
      const patch = smooth(x, y, 21, 14);
      if (isWet(c)) {
        // the land above drops into the water: a strip of earth bank, then foam on the water line
        const nearLand = !isWet(g(x, y - 1)) || !isWet(g(x - 1, y)) || !isWet(g(x + 1, y)) || !isWet(g(x, y + 1));
        if (nearLand) {
          put(x, y, C.foam);
          continue;
        }
        const d = deep(x, y) + (smooth(x, y, 31, 10) - 0.5) * 0.8;
        // (the fog is painted over it by the scene)
        let tone = d < 0.9 ? 4 : d < 1.5 ? 3 : d < 2.2 ? 2 : d < 3 ? 1 : 0;
        if (c === 'r') {
          put(x, y, C.reedWater[(x >> 2) % 2 === 0 && n < 0.5 ? 0 : 1]!);
          continue;
        }
        // short horizontal wavelets, fewer where it is deep
        if (noise(x >> 2, y, 41) < 0.1 + 0.03 * tone && noise(x, y, 42) < 0.75) {
          put(x, y, tone >= 3 ? C.wave : C.water[Math.min(4, tone + 2)]!);
          continue;
        }
        if (n < 0.04) tone = Math.min(4, tone + 1);
        put(x, y, C.water[tone]!);
        continue;
      }
      if (c === 'T') {
        if (look === 'prato') {
          // blades side by side, 2-3 px wide, lit towards their tips at the top of each wall
          const k = Math.floor(x / 3 + noise(x >> 2, 0, 81) * 2);
          const tone = (k * 7 + (y >> 3)) % 4;
          put(x, y, (x % 3 === 0 ? PRATO.blades[0] : PRATO.blades[Math.min(4, tone + (noise(k, y >> 2, 82) < 0.3 ? 1 : 0))])!);
          continue;
        }
        put(x, y, C.canopyDark);
        continue;
      }
      // the earth bank: land with the water just below it
      if (isWet(g(x, y + 1)) || isWet(g(x, y + 2)) || isWet(g(x, y + 3))) {
        put(x, y, C.bank[isWet(g(x, y + 1)) ? 0 : 1]!);
        continue;
      }
      // the forest's shade on the ground right below it
      const shade = g(x, y - 1) === 'T' || g(x, y - 2) === 'T' || g(x, y - 3) === 'T' || g(x, y - 4) === 'T' ? 0.78 : 1;
      let col: readonly number[];
      if (c === 'p') {
        const edge = g(x - 1, y) !== 'p' || g(x + 1, y) !== 'p' || g(x, y - 1) !== 'p' || g(x, y + 1) !== 'p';
        col = edge ? C.pathEdge : n < 0.05 ? C.pebble : C.path[patch < 0.35 ? 0 : patch < 0.7 ? 1 : 2]!;
      } else if (c === 's') {
        col = n < 0.04 ? C.sand[0]! : C.sand[patch < 0.5 ? 1 : 2]!;
      } else if (c === 'h') {
        // rows of stalks: a dark gap between them, the ears light at the top of each band
        const band = (y + ((x * 7) % 3)) % 6;
        col = (x + (y >> 2)) % 3 === 0 ? C.wheat[0]! : band < 2 ? C.wheat[3]! : band < 4 ? C.wheat[2]! : C.wheat[1]!;
      } else if (c === 'f') {
        const f = noise(x >> 1, y >> 1, 61) + (smooth(x, y, 63, 12) - 0.5) * 0.3;
        col = f < 0.09 ? C.flowers[Math.floor(noise(x >> 1, y >> 1, 62) * C.flowers.length)]! : n < 0.06 ? C.blade : C.grass[patch < 0.4 ? 1 : 2]!;
      } else if (c === 'm') {
        col = n < 0.05 ? C.litter[n < 0.025 ? 0 : 1]! : C.under[patch < 0.35 ? 0 : patch < 0.7 ? 1 : 2]!;
      } else if (c === 'o') {
        col = n < 0.05 ? C.blade : C.orchard[patch < 0.35 ? 0 : patch < 0.7 ? 1 : 2]!;
      } else {
        // the meadow: patches of lighter and darker green, little dark blades
        col = n < 0.06 ? C.blade : C.grass[patch < 0.25 ? 0 : patch < 0.55 ? 1 : patch < 0.85 ? 2 : 3]!;
      }
      put(x, y, col, shade);
    }

  // the forest: round crowns, the lower ones over the upper ones, lit from the top left
  if (look === 'prato') return { w: W, h: H, data };
  const crowns: { x: number; y: number; r: number; p: number }[] = [];
  for (let cy = 0; cy < H + 12; cy += 10)
    for (let cx = 0; cx < W + 12; cx += 11) {
      const x = cx + Math.floor((noise(cx, cy, 71) - 0.5) * 8);
      const y = cy + Math.floor((noise(cx, cy, 72) - 0.5) * 8);
      if (g(x, y) !== 'T') continue;
      crowns.push({ x, y, r: 8 + Math.floor(noise(cx, cy, 73) * 5), p: Math.floor(noise(cx, cy, 74) * C.crowns.length) });
    }
  crowns.sort((a, b) => a.y - b.y || a.x - b.x);
  for (const k of crowns) {
    const ramp = C.crowns[k.p]!;
    for (let y = k.y - k.r - 1; y <= k.y + k.r + 1; y++)
      for (let x = k.x - k.r - 1; x <= k.x + k.r + 1; x++) {
        if (x < 0 || y < 0 || x >= W || y >= H || g(x, y) !== 'T') continue;
        const dx = x - k.x;
        const dy = y - k.y;
        const d = Math.hypot(dx, dy);
        // a lumpy edge: little bunches of leaves
        const edge = k.r + (noise(Math.round(Math.atan2(dy, dx) * 4), k.x, 75) - 0.5) * 2.4;
        if (d > edge) continue;
        if (d > edge - 1) {
          put(x, y, ramp[0]!);
          continue;
        }
        const light = (-dx * 0.6 - dy * 0.8) / k.r + (noise(x >> 1, y >> 1, 76) - 0.5) * 0.5;
        put(x, y, ramp[light > 0.55 ? 4 : light > 0.15 ? 3 : light > -0.35 ? 2 : 1]!);
      }
  }
  return { w: W, h: H, data };
}
