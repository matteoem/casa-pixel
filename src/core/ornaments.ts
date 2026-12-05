import { newUid, receivePiece, registerPiece } from './catalog';
import type { GameState } from './state';
import { dayKey } from './time';

/**
 * The tree to decorate. It is the special of the 1st of December (free, it waits for her all the
 * season); then every full day (10 quizzes + a scheda) from the 2nd to the 24th the advent's
 * special opens: one ornament, drawn without repeats, with its rarity. The photos he collected are
 * the legendary ones and are never left to chance: they come at a pace that brings them all out by
 * the 24th, and the ones still missing come with the next full days after it.
 * The ornaments stay hers: she puts them anywhere on the branches, moves them, takes them off.
 */

export type Rarity = 'comune' | 'rara' | 'epica' | 'leggendaria';
/** ball: any hook; top: the tip of the tree; band: a garland around it */
export type OrnamentKind = 'ball' | 'top' | 'band';

export interface Ornament {
  readonly id: string;
  readonly name: string;
  readonly rarity: Rarity;
  readonly kind: OrnamentKind;
  /** the main colour: the dot on the small tree in the house, and the stand-in until the sprite */
  readonly color: string;
  readonly photo?: true;
}

/** The piece of furniture: the bare tree, in the house. */
export const TREE_SPRITE = 'gen:decoTree' as const;
registerPiece(TREE_SPRITE, 'Albero da addobbare', { w: 2, interact: 'alberoAddobbo' });

const o = (id: string, name: string, rarity: Rarity, color: string, kind: OrnamentKind = 'ball'): Ornament => ({ id, name, rarity, kind, color });

/** The sprite of an ornament: `gen:orn<Id>` (the ids are for ever: they are in the saves). */
export const ornamentSprite = (id: string): `gen:${string}` => `gen:orn${id[0]!.toUpperCase()}${id.slice(1)}`;

export const ORNAMENTS: readonly Ornament[] = [
  o('pallinaRossa', 'Pallina rossa', 'comune', '#d8433f'),
  o('pallinaOro', 'Pallina dorata', 'comune', '#e8b93a'),
  o('pallinaArgento', "Pallina d'argento", 'comune', '#c9d3dc'),
  o('pallinaVerde', 'Pallina verde', 'comune', '#4fa35a'),
  o('pallinaBlu', 'Pallina blu', 'comune', '#4a78c8'),
  o('bastoncino', 'Bastoncino di zucchero', 'comune', '#f2eeea'),
  o('omino', 'Omino di pan di zenzero', 'comune', '#b8743c'),
  o('pigna', 'Pigna innevata', 'comune', '#8a5a34'),
  o('campanella', 'Campanella', 'comune', '#f0c24a'),
  o('fiocco', 'Fiocco di neve', 'comune', '#eef6ff'),
  o('festone', 'Festone dorato', 'comune', '#f1cf55', 'band'),
  o('pallinaRighe', 'Pallina a righe', 'rara', '#e05a5a'),
  o('uccellino', 'Uccellino rosso', 'rara', '#c8343a'),
  o('muffola', 'Muffola di lana', 'rara', '#d24a4a'),
  o('orsetto', 'Orsetto', 'rara', '#9a6a44'),
  o('cuore', 'Cuore rosa', 'rara', '#f28bb4'),
  o('fioccoRosso', 'Fiocco rosso', 'rara', '#c8243a', 'top'),
  o('lucine', 'Filo di lucine', 'rara', '#ffd76a', 'band'),
  o('cetriolo', 'Il cetriolo di Natale', 'epica', '#6aa84f'),
  o('villaggio', 'Pallina col villaggio', 'epica', '#bfe3f2'),
  o('macchinina', 'Macchinina rossa', 'epica', '#e0302a'),
  o('semaforo', 'Semaforo', 'epica', '#f2c230'),
  o('stella', 'Stella dorata', 'leggendaria', '#ffd84a', 'top'),
];

/** A photo ball: `foto:<id>` (the photo, who sent it and its story are in the sealed content). */
export const photoOrnament = (id: string, name = 'Un ricordo'): Ornament => ({ id: `foto:${id}`, name, rarity: 'leggendaria', kind: 'ball', color: '#ffe9a8', photo: true });

/** Any ornament by id (a photo ball even when its photo is not unlocked on this device). */
export function ornamentOf(id: string): Ornament | null {
  if (id.startsWith('foto:')) return photoOrnament(id.slice(5));
  return ORNAMENTS.find((x) => x.id === id) ?? null;
}

/** A point on the tree's picture, in fractions (0,0 top left). */
export type Point = readonly [number, number];

/**
 * An ornament on the tree, free where she put it (on the branches). The garlands (lights, the
 * gold tinsel) are chains she bends: `chain` holds each bulb / bead.
 */
export interface PlacedOrnament {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly chain?: readonly Point[];
}

export interface TreeState {
  readonly given: boolean;
  /** ornaments she has (ids), on the tree or in the box */
  readonly owned: readonly string[];
  /** what is on the tree, in drawing order (the last one on top) */
  readonly placed: readonly PlacedOrnament[];
  /** the real days whose special she collected (also the photos after the 24th) */
  readonly specials: readonly string[];
}

export const newTree = (): TreeState => ({ given: false, owned: [], placed: [], specials: [] });

/** The season of the tree: December, and January until Epiphany (it stays hers after). */
function season(now: Date): { year: string; day: number } | null {
  const key = dayKey(now);
  const mm = key.slice(5, 7);
  const dd = Number(key.slice(8, 10));
  if (mm === '12') return { year: key.slice(0, 4), day: dd };
  if (mm === '01' && dd <= 6) return { year: String(Number(key.slice(0, 4)) - 1), day: 31 + dd };
  return null;
}

export type SpecialStatus = 'claimed' | 'ready' | 'today' | 'missed' | 'future';
export interface SpecialsView {
  readonly tree: 'none' | 'ready' | 'claimed';
  /** the 23 specials of the 2nd-24th December (index 0 = the 2nd) */
  readonly days: readonly SpecialStatus[];
  /** after the 24th: a photo still to come (waiting for a full day, or ready today) */
  readonly leftover: 'none' | 'waiting' | 'ready';
}

/** The photos not hers yet. */
const photosLeft = (state: GameState, photos: readonly string[]): string[] => photos.map((p) => `foto:${p}`).filter((id) => !state.tree.owned.includes(id));

export function specialsView(state: GameState, now: Date, photos: readonly string[] = []): SpecialsView {
  const s = season(now);
  const t = state.tree;
  const tree = t.given ? 'claimed' : s ? 'ready' : 'none';
  const fullToday = state.streakDays.includes(dayKey(now));
  const days = Array.from({ length: 23 }, (_, i): SpecialStatus => {
    const d = i + 2;
    if (s && t.specials.includes(`${s.year}-12-${String(d).padStart(2, '0')}`)) return 'claimed';
    const today = s?.day ?? 0;
    if (d === today) return fullToday && t.given ? 'ready' : 'today';
    return d < today ? 'missed' : 'future';
  });
  // after the 24th (and after the season too, once the tree is hers): the photos still missing
  const after = s ? s.day > 24 : t.given;
  const left = after && t.given && photosLeft(state, photos).length > 0;
  const leftover = !left ? 'none' : fullToday && !t.specials.includes(dayKey(now)) ? 'ready' : 'waiting';
  return { tree, days, leftover };
}

/** The tree: into the backpack, to put where she likes with Arreda. */
export function claimTree(state: GameState, now: Date): GameState | null {
  if (state.tree.given || !season(now)) return null;
  const s = receivePiece(state, { uid: newUid(state, TREE_SPRITE), sprite: TREE_SPRITE });
  return { ...s, tree: { ...state.tree, given: true } };
}

/** A number in [0, 1) fixed for a text (the date): the same day always draws the same thing. */
function rnd(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h ^= h >>> 12;
  return (h >>> 0) / 4294967296;
}

const WEIGHTS: Readonly<Record<Rarity, number>> = { comune: 55, rara: 30, epica: 12, leggendaria: 3 };

/** What today's special holds: a photo when its turn comes, otherwise a surprise by rarity. */
function draw(state: GameState, photos: readonly string[], key: string, daysLeft: number): Ornament | null {
  const left = photosLeft(state, photos);
  // the photos: never lost, spread over the days left (all the last days if they are as many)
  if (left.length && (daysLeft <= left.length || rnd(`${key}:foto`) < left.length / daysLeft)) return photoOrnament(left[0]!.slice(5));
  const rest = ORNAMENTS.filter((x) => !state.tree.owned.includes(x.id));
  if (!rest.length) return left.length ? photoOrnament(left[0]!.slice(5)) : null;
  const tiers = (Object.keys(WEIGHTS) as Rarity[]).filter((r) => rest.some((x) => x.rarity === r));
  const total = tiers.reduce((a, r) => a + WEIGHTS[r], 0);
  let pick = rnd(`${key}:rarita`) * total;
  const rarity = tiers.find((r) => (pick -= WEIGHTS[r]) < 0) ?? tiers[tiers.length - 1]!;
  const pool = rest.filter((x) => x.rarity === rarity);
  return pool[Math.floor(rnd(`${key}:pezzo`) * pool.length)] ?? null;
}

/** Collects today's special (or, after the 24th, a photo still missing). Null if there is none. */
export function claimSpecial(state: GameState, now: Date, photos: readonly string[]): { state: GameState; ornament: Ornament } | null {
  const s = season(now);
  const v = specialsView(state, now, photos);
  const key = dayKey(now);
  let ornament: Ornament | null = null;
  if (s && s.day >= 2 && s.day <= 24) {
    if (v.days[s.day - 2] !== 'ready') return null;
    ornament = draw(state, photos, key, 24 - s.day + 1);
  } else if (v.leftover === 'ready') {
    const left = photosLeft(state, photos);
    ornament = left.length ? photoOrnament(left[0]!.slice(5)) : null;
  }
  if (!ornament) return null;
  const tree = state.tree;
  return { ornament, state: { ...state, tree: { ...tree, owned: [...tree.owned, ornament.id], specials: [...tree.specials, key] } } };
}

/**
 * The star of a missed day bought from the weekend merchant (core/merchant.ts): an ornament drawn
 * for that day as the special would have been, never a photo (those come anyway). Null when every
 * ornament is hers already.
 */
export function recoverSpecial(state: GameState, key: string): { state: GameState; ornament: Ornament } | null {
  const ornament = draw(state, [], key, 1);
  if (!ornament || ornament.photo) return null;
  const tree = state.tree;
  return { ornament, state: { ...state, tree: { ...tree, owned: [...tree.owned, ornament.id], specials: [...tree.specials, key] } } };
}

/** The ornament that came with the special of that real day, if she collected it. */
export function specialOn(state: GameState, key: string): string | null {
  const i = state.tree.specials.indexOf(key);
  return i >= 0 ? (state.tree.owned[i] ?? null) : null;
}

/** The garlands are chains of bulbs / beads she bends around the tree. */
export const CHAIN_LENGTH: Readonly<Record<string, number>> = { lucine: 10, festone: 14 };
/** The wire between two links (in widths of the tree; heights count 1.5, the picture is 2:3). */
export const CHAIN_LINK = 0.07;
const ASPECT = 1.5;

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** A garland laid down: straight and level, centred where she touched. */
function straightChain(id: string, x: number, y: number): Point[] {
  const n = CHAIN_LENGTH[id] ?? 0;
  const step = CHAIN_LINK * 0.95;
  return Array.from({ length: n }, (_, i): Point => [clamp(x + (i - (n - 1) / 2) * step), clamp(y)]);
}

/** Ornaments she has that are not on the tree. */
export function inBox(state: GameState): string[] {
  const on = new Set(state.tree.placed.map((p) => p.id));
  return state.tree.owned.filter((id) => !on.has(id));
}

/** Where it is on the tree, if it is. */
export const placedOf = (state: GameState, id: string): PlacedOrnament | null => state.tree.placed.find((p) => p.id === id) ?? null;

/**
 * Puts an ornament on the tree where she touched (or moves it there: it comes on top). Only on
 * the branches (`onTree`: the shape of the picture). A garland is laid straight, then bent;
 * moving it shifts the whole chain. Null: not hers, or off the branches.
 */
export function place(state: GameState, id: string, x: number, y: number, onTree: (x: number, y: number) => boolean): GameState | null {
  if (!state.tree.owned.includes(id) || !ornamentOf(id) || !onTree(x, y)) return null;
  const before = placedOf(state, id);
  const rest = state.tree.placed.filter((p) => p.id !== id);
  let item: PlacedOrnament = { id, x, y };
  if (CHAIN_LENGTH[id]) {
    const chain = before?.chain ? before.chain.map(([px, py]): Point => [clamp(px + x - before.x), clamp(py + y - before.y)]) : straightChain(id, x, y);
    item = { id, x, y, chain };
  }
  return { ...state, tree: { ...state.tree, placed: [...rest, item] } };
}

/** Back in the box (a garland starts over, straight, the next time). */
export function takeOff(state: GameState, id: string): GameState {
  if (!placedOf(state, id)) return state;
  return { ...state, tree: { ...state.tree, placed: state.tree.placed.filter((p) => p.id !== id) } };
}

/** Drags link `i` of a garland to (x, y): the wire pulls its neighbours along, never longer. */
export function bendChain(state: GameState, id: string, i: number, x: number, y: number): GameState {
  const it = placedOf(state, id);
  if (!it?.chain || i < 0 || i >= it.chain.length) return state;
  const pts = it.chain.map((p) => [p[0], p[1] * ASPECT] as [number, number]);
  pts[i] = [clamp(x), clamp(y) * ASPECT];
  const follow = (j: number, k: number) => {
    const [ax, ay] = pts[k]!;
    const [bx, by] = pts[j]!;
    const d = Math.hypot(bx - ax, by - ay);
    if (d > CHAIN_LINK) pts[j] = [ax + ((bx - ax) * CHAIN_LINK) / d, ay + ((by - ay) * CHAIN_LINK) / d];
  };
  for (let j = i + 1; j < pts.length; j++) follow(j, j - 1);
  for (let j = i - 1; j >= 0; j--) follow(j, j + 1);
  // the dragged one exactly where she put it
  const chain = pts.map(([px, py], j): Point => (j === i ? [clamp(x), clamp(y)] : [px, py / ASPECT]));
  const mid = chain[Math.floor(chain.length / 2)]!;
  return { ...state, tree: { ...state.tree, placed: state.tree.placed.map((p) => (p.id === id ? { ...p, x: mid[0], y: mid[1], chain } : p)) } };
}
