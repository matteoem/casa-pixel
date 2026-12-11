/**
 * The nine pieces she builds for the queen's guest room (decided 10/12): three themes of three,
 * paid in materials of the Prato Alto and 2 pinches of magic dust each (numbers from
 * reference/docs/bilancio-colonia.md: about 50 materials in all). The ids end up in the saves
 * (colony.crafted, uid `craft:<id>`): never rename them. Names are drafts; the drawings come from
 * reference/pacchetti/colonia/.
 */
import type { Material } from '../core/colony';

export type CraftTheme = 'funghi' | 'fiori' | 'rugiada';

export interface Craft {
  readonly id: string;
  readonly name: string;
  readonly theme: CraftTheme;
  readonly sprite: `gen:${string}`;
  readonly mats: Readonly<Partial<Record<Material, number>>>;
  readonly dust: number;
  /** Tiles it takes, when the drawing is wider than one. */
  readonly w?: 2;
}

export const CRAFTS: readonly Craft[] = [
  { id: 'tavoloFungo', name: 'Tavolino a cappello di fungo', theme: 'funghi', sprite: 'gen:craftMushTable', mats: { twig: 2, seed: 2, crumb: 2 }, dust: 2, w: 2 },
  { id: 'sgabelloFungo', name: 'Sgabello di fungo', theme: 'funghi', sprite: 'gen:craftMushStool', mats: { twig: 2, seed: 2 }, dust: 2 },
  { id: 'lampadaFungo', name: 'Lampada di fungo', theme: 'funghi', sprite: 'gen:craftMushLamp', mats: { resin: 2, dew: 1, twig: 2 }, dust: 2 },
  { id: 'divanoPetali', name: 'Divanetto di petali', theme: 'fiori', sprite: 'gen:craftPetalSofa', mats: { petal: 4, twig: 2, seed: 1 }, dust: 2, w: 2 },
  { id: 'lampadaBocciolo', name: 'Lampada a bocciolo', theme: 'fiori', sprite: 'gen:craftBudLamp', mats: { petal: 2, resin: 2, twig: 1 }, dust: 2 },
  { id: 'vasoPetali', name: 'Vaso di petali', theme: 'fiori', sprite: 'gen:craftPetalVase', mats: { petal: 3, resin: 1 }, dust: 2 },
  { id: 'fontanaRugiada', name: 'Fontanella di rugiada', theme: 'rugiada', sprite: 'gen:craftDewFountain', mats: { dew: 4, resin: 2, seed: 1 }, dust: 2, w: 2 },
  { id: 'lampadarioRugiada', name: 'Lampadario di gocce', theme: 'rugiada', sprite: 'gen:craftDewChandelier', mats: { dew: 3, resin: 2, twig: 1 }, dust: 2 },
  { id: 'specchioRugiada', name: 'Specchio di rugiada', theme: 'rugiada', sprite: 'gen:craftDewMirror', mats: { dew: 2, resin: 2, twig: 2 }, dust: 2 },
];

/** The top tier's prize: a little replica of the queen's throne for the house (uid in the saves). */
export const QUEEN_THRONE = { uid: 'regina:trono', sprite: 'gen:queenThroneMini' as const, name: 'Trono della regina in miniatura' };
