import { COOKING_ART } from './cooking';
import type * as Phaser from 'phaser';
import playerSheet from '../assets/player.json';
import { FURNITURE } from './furniture';
import { gridSize, paint, type Grid } from './grid';
import { TILES } from './tiles';

/**
 * The player sprite sheet comes from the chosen reference (tools/extract_sheet.py):
 * frames side by side, named in player.json. Missing poses (blink) fall back to standing.
 */
export const PLAYER_SHEET_KEY = 'player-sheet';
export const PLAYER_FRAME = { width: playerSheet.frameWidth, height: playerSheet.frameHeight };

const FACINGS = ['down', 'up', 'left', 'right'] as const;

/** Turns all pixel-art grids into Phaser textures and names the player frames. Called once at boot. */
export function registerTextures(scene: Phaser.Scene): void {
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
