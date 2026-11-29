import * as Phaser from 'phaser';
import playerUrl from '../assets/player.png';
import { allSprites } from '../art/sprites';
import { PLAYER_SHEET_KEY, registerTextures } from '../art/textures';

/** Loads the image assets, turns the pixel-art data into textures, then starts the house. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.image(PLAYER_SHEET_KEY, playerUrl);
    // ingredients, dishes, tools, app icons, emotes (cut from the generated sheets)
    for (const s of allSprites()) this.load.image(s.key, s.url);
  }

  create(): void {
    registerTextures(this);
    this.scene.start('House');
  }
}
