/**
 * The queen's shop (decided 10/12): furniture for the house made by the ants, paid in coins,
 * materials of the Prato Alto and magic dust (reference/docs/bilancio-colonia.md). The ids end up
 * in the saves (colony.shop.bought, uid `regina:<id>`): never rename them. Names are drafts; the
 * drawings come from reference/pacchetti/colonia/.
 */
import type { Material } from '../core/colony';
import type { Template } from '../core/home';

export interface QueenWare {
  readonly id: string;
  readonly name: string;
  readonly sprite: `gen:${string}`;
  readonly coins: number;
  readonly mats: Readonly<Partial<Record<Material, number>>>;
  readonly dust: number;
  readonly template: Template;
}

export const QUEEN_WARES: readonly QueenWare[] = [
  { id: 'tappetoErba', name: 'Tappeto d’erba intrecciata', sprite: 'gen:antGrassRug', coins: 120, mats: { twig: 2, seed: 1 }, dust: 3, template: { layer: 'floor', w: 2, h: 2 } },
  { id: 'lampadaResina', name: 'Lampada di resina', sprite: 'gen:antResinLamp', coins: 140, mats: { resin: 2, dew: 1 }, dust: 3, template: { interact: 'lampada', light: { r: 50, cx: 8, cy: 6 } } },
  { id: 'mosaicoSemi', name: 'Mosaico di semi', sprite: 'gen:antSeedMosaic', coins: 130, mats: { seed: 2, resin: 1 }, dust: 3, template: { layer: 'wall', dy: 12, interact: 'quadroNuovo' } },
  { id: 'sediaPetali', name: 'Sedia di rametti e petali', sprite: 'gen:antPetalChair', coins: 100, mats: { twig: 2, petal: 1 }, dust: 3, template: { interact: 'sedia' } },
  { id: 'tavolinoFungo', name: 'Tavolino a fungo', sprite: 'gen:antMushTable', coins: 110, mats: { crumb: 1, twig: 2 }, dust: 3, template: { interact: 'tavolinoTondo', surface: { dy: -9 } } },
  { id: 'vasoMiele', name: 'Vaso d’ambra con fiori secchi', sprite: 'gen:antAmberVase', coins: 120, mats: { resin: 1, petal: 2 }, dust: 3, template: { layer: 'surface', interact: 'fiori' } },
  { id: 'arazzoFoglie', name: 'Arazzo di foglie', sprite: 'gen:antLeafHanging', coins: 150, mats: { petal: 1, twig: 1, dew: 1 }, dust: 3, template: { layer: 'wall', dy: 6, interact: 'quadroNuovo' } },
  { id: 'mensolaFormicaio', name: 'Mensola a formicaio', sprite: 'gen:antHillShelf', coins: 160, mats: { crumb: 1, seed: 1, resin: 1 }, dust: 3, template: { w: 2, interact: 'mensolaLibri', againstWall: true, surface: { dy: -14 } } },
];
