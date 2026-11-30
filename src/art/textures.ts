import { COOKING_ART } from './cooking';
import type * as Phaser from 'phaser';
import playerSheet from '../assets/player.json';
import { FURNITURE } from './furniture';
import { gridSize, paint, type Grid } from './grid';
import { TILES } from './tiles';
import { isTint, TINTABLE, tintGrid } from './tints';
import type { FurnitureKey, PieceSprite } from './furniture';
import { hasSprite, spriteKey, spriteUrl } from './sprites';
import { setSpriteCheck, setSpriteWidth } from '../core/home';
import { baseOf, PNG_FABRIC, recolor } from './pngTint';

// a saved piece whose drawing is gone is kept aside instead of breaking the house (core/home.ts)
setSpriteCheck((s) => (s.startsWith('gen:') ? hasSprite('furniture', s.slice(4)) : s in FURNITURE));
// a mirrored piece is mirrored inside its footprint: that needs the width of its drawing
setSpriteWidth((s) => {
  if (!s.startsWith('gen:')) return FURNITURE[s as FurnitureKey] ? gridSize(FURNITURE[s as FurnitureKey]).width : 0;
  const key = spriteKey('furniture', s.slice(4));
  return textureManager?.exists(key) ? textureManager.get(key).getSourceImage().width : 0;
});

/**
 * The player sprite sheet comes from the chosen reference (tools/extract_sheet.py):
 * frames side by side, named in player.json. Missing poses (blink) fall back to standing.
 */
export const PLAYER_SHEET_KEY = 'player-sheet';
export const PLAYER_FRAME = { width: playerSheet.frameWidth, height: playerSheet.frameHeight };

const FACINGS = ['down', 'up', 'left', 'right'] as const;

/** Turns all pixel-art grids into Phaser textures and names the player frames. Called once at boot. */
export function registerTextures(scene: Phaser.Scene): void {
  textureManager = scene.textures;
  for (const [key, grid] of Object.entries(TILES)) addGrid(scene, `tile:${key}`, grid);
  for (const [key, grid] of Object.entries(FURNITURE)) addGrid(scene, `furn:${key}`, grid);
  for (const [key, grid] of Object.entries(COOKING_ART)) addGrid(scene, `cook:${key}`, grid);
  registerPlayerFrames(scene);
}

function registerPlayerFrames(scene: Phaser.Scene): void {
  const texture = scene.textures.get(PLAYER_SHEET_KEY);
  const { width, height } = PLAYER_FRAME;
  playerSheet.frames.forEach((name, i) => texture.add(name, 0, i * width, 0, width, height));
  for (const f of FACINGS) {
    const i = playerSheet.frames.indexOf(`${f}-0`);
    texture.add(`${f}-blink`, 0, i * width, 0, width, height);
  }
}

/** Texture of a piece of furniture, in its fabric colour (made the first time it is needed). */
/** The texture manager, kept at boot so the DOM can get recoloured pictures too. */
let textureManager: Phaser.Textures.TextureManager | null = null;

/** A generated piece in another fabric colour: made once from its loaded picture. */
function recoloredKey(textures: Phaser.Textures.TextureManager, sprite: PieceSprite, tint: string): string {
  const key = spriteKey('furniture', sprite.slice(4));
  const base = PNG_FABRIC[baseOf(sprite)];
  if (!base || !isTint(tint) || tint === base.from || !textures.exists(key)) return key;
  const out = `${key}#${tint}`;
  if (!textures.exists(out)) {
    const canvas = recolor(textures.get(key).getSourceImage() as HTMLImageElement, sprite, tint);
    if (!canvas) return key;
    textures.addCanvas(out, canvas);
  }
  return out;
}

export function furnitureTexture(scene: Phaser.Scene, sprite: PieceSprite, tint?: string): string {
  if (sprite.startsWith('gen:')) return tint ? recoloredKey(scene.textures, sprite, tint) : spriteKey('furniture', sprite.slice(4));
  if (!tint || !isTint(tint) || !TINTABLE[sprite as FurnitureKey]) return `furn:${sprite}`;
  const key = `furn:${sprite}@${tint}`;
  if (!scene.textures.exists(key)) addGrid(scene, key, tintGrid(sprite as FurnitureKey, FURNITURE[sprite as FurnitureKey], tint));
  return key;
}

/** A piece of furniture as an image URL, for the DOM (unboxing, backpack, shop). */
export function furnitureDataUrl(piece: PieceSprite, tint?: string): string {
  if (piece.startsWith('gen:')) {
    if (!tint || !textureManager) return spriteUrl('furniture', piece.slice(4));
    const key = recoloredKey(textureManager, piece, tint);
    const src = textureManager.get(key).getSourceImage() as HTMLCanvasElement | HTMLImageElement;
    return src instanceof HTMLCanvasElement ? src.toDataURL() : spriteUrl('furniture', piece.slice(4));
  }
  const sprite = piece as FurnitureKey;
  if (!FURNITURE[sprite]) return '';
  const grid = tint && isTint(tint) ? tintGrid(sprite, FURNITURE[sprite], tint) : FURNITURE[sprite];
  const { width, height } = gridSize(grid);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  paint(ctx, grid);
  return canvas.toDataURL();
}

function addGrid(scene: Phaser.Scene, key: string, grid: Grid): void {
  const { width, height } = gridSize(grid);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas not available');
  paint(ctx, grid);
  scene.textures.addCanvas(key, canvas);
}
