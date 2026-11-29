import * as Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config';

/** Placeholder scene: proves the pipeline (Vite + Phaser + pixel scaling) works. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'Ciao!', {
        fontFamily: 'monospace',
        fontSize: '16px',
        color: '#ffffff',
      })
      .setOrigin(0.5);
  }
}
