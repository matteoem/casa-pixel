import * as Phaser from 'phaser';
import playerUrl from '../assets/player.png';
import rodUrl from '../assets/player-rod.png';
import ghostUrl from '../assets/ghost.png';
import merchantUrl from '../assets/merchant.png';
import { allSprites } from '../art/sprites';
import { PLAYER_RAW_KEY, registerTextures } from '../art/textures';
import { ROD_CELL } from '../art/rod';
import { ROD_SHEET_KEY } from './fishingStage';
import { GHOST_FRAME, GHOST_SHEET_KEY } from './ghostStage';

/** Loads the image assets, turns the pixel-art data into textures, then starts the house. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    this.load.image(PLAYER_RAW_KEY, playerUrl);
    // her fishing poses, from behind with the rod (tools/cut_rod.py)
    this.load.spritesheet(ROD_SHEET_KEY, rodUrl, { frameWidth: ROD_CELL, frameHeight: ROD_CELL });
    // the ghost of the lake (tools/cut_ghost.py)
    this.load.spritesheet(GHOST_SHEET_KEY, ghostUrl, { frameWidth: GHOST_FRAME.w, frameHeight: GHOST_FRAME.h });
    // the weekend merchant (tools/cut_merchant.py): front, front-2, wave, gift, walk-1, walk-2, left, back
    this.load.spritesheet('merchant', merchantUrl, { frameWidth: 23, frameHeight: 32 });
    // ingredients, dishes, tools, app icons, emotes (cut from the generated sheets)
    for (const s of allSprites()) this.load.image(s.key, s.url);
  }

  create(): void {
    registerTextures(this);
    this.scene.start('House');
  }
}
