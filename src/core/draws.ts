/**
 * Which fish bites, which insect flies in (decided 4/12 on the simulations of her real pace):
 *   1. the rarity by the fish weights (60/25/12/3), among the rarities there are in the pool;
 *   2. within it, a species she never caught is PREFER_NEW times as likely as one she has (fewer
 *      duplicates at the end of a collection);
 *   3. after LEGEND_PITY draws with no legendary, the next one is a legendary she misses, from
 *      any part of the day (no weeks of bad luck at the end). Seen, not caught: she still has to
 *      land it.
 */
import { FISH, type FishKind } from './books';

export const PREFER_NEW = 4;
export const LEGEND_PITY = 40;

const KINDS = Object.keys(FISH) as FishKind[];

/** One of the list, the ones she never caught PREFER_NEW times as likely. */
export function pickSpecies<T extends { readonly id: string }>(list: readonly T[], caught: (id: string) => boolean, rng: () => number): T {
  const weights = list.map((s) => (caught(s.id) ? 1 : PREFER_NEW));
  let roll = rng() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < list.length; i++) {
    roll -= weights[i]!;
    if (roll < 0) return list[i]!;
  }
  return list[list.length - 1]!;
}

/**
 * A creature from the pool (the ones that can come now), with the guarantee counted on all of
 * them (`all`: the legendaries of any part of the day). Returns it and the new count of draws
 * since the last legendary.
 */
export function drawCreature<T extends { readonly id: string; readonly kind: FishKind }>(
  pool: readonly T[],
  all: readonly T[],
  caught: (id: string) => boolean,
  pity: number,
  rng: () => number,
): { item: T; pity: number } {
  const missing = all.filter((s) => s.kind === 'leggendario' && !caught(s.id));
  if (pity >= LEGEND_PITY && missing.length) return { item: missing[Math.min(missing.length - 1, Math.floor(rng() * missing.length))]!, pity: 0 };
  const kinds = KINDS.filter((k) => pool.some((s) => s.kind === k));
  let roll = rng() * kinds.reduce((t, k) => t + FISH[k].weight, 0);
  let kind = kinds[kinds.length - 1]!;
  for (const k of kinds) {
    roll -= FISH[k].weight;
    if (roll < 0) {
      kind = k;
      break;
    }
  }
  const item = pickSpecies(
    pool.filter((s) => s.kind === kind),
    caught,
    rng,
  );
  return { item, pity: kind === 'leggendario' ? 0 : pity + 1 };
}
