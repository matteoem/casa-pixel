import * as Phaser from 'phaser';
import { GHOST_FRAMES, GHOST_SPOTS } from '../world/lake';

/** the strip of his poses (src/assets/ghost.png, tools/cut_ghost.py): 17 x 27 frames */
export const GHOST_SHEET_KEY = 'ghost';
export const GHOST_FRAME = { w: 17, h: 27 } as const;

/** how see-through he is: there, but not quite */
const ALPHA = 0.78;

/**
 * The ghost of the lake on screen (core/lakeGhost.ts decides): standing at his spot, a little
 * see-through, breathing (the cloak sways, he floats by a pixel) with a few motes of light rising
 * around him; when he has spoken he fades among them. Calm mode: still, no motes, a plain fade.
 */
export class GhostStage {
  private sprite: Phaser.GameObjects.Sprite | null = null;
  private motes: Phaser.Time.TimerEvent | null = null;
  private tile: { x: number; y: number } | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly worldOf: (x: number, y: number) => { x: number; y: number },
    private readonly calm: () => boolean,
  ) {}

  /** Puts him at spot k (world/lake.ts GHOST_SPOTS). `keep` collects what the room destroys on leaving. */
  show(spot: number, keep: (o: Phaser.GameObjects.GameObject) => void): void {
    this.clear();
    const g = GHOST_SPOTS[spot];
    if (!g || !this.scene.textures.exists(GHOST_SHEET_KEY)) return;
    const w = this.worldOf(g.x, g.y);
    // on the bench he sits a little back, on the seat
    const y = g.onFurniture ? w.y - 4 : w.y;
    const s = this.scene.add.sprite(w.x, y, GHOST_SHEET_KEY, GHOST_FRAMES.indexOf(g.pose)).setOrigin(0.5, 1).setFlipX(Boolean(g.flip)).setAlpha(ALPHA).setDepth(w.y + 0.3);
    keep(s);
    this.sprite = s;
    this.tile = { x: g.x, y: g.y };
    if (this.calm()) return;
    // breathing: the cloak sways (front pose: its second frame), he floats by a pixel
    const front = g.pose === 'front';
    keep(this.scene.tweens.add({ targets: s, y: y - 1, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }) as unknown as Phaser.GameObjects.GameObject);
    if (front) {
      const sway = this.scene.time.addEvent({ delay: 700, loop: true, callback: () => s.active && s.setFrame(s.frame.name === '0' ? 1 : 0) });
      s.once('destroy', () => sway.remove());
    }
    this.motes = this.scene.time.addEvent({ delay: 450, loop: true, callback: () => this.mote(s, 1) });
    s.once('destroy', () => this.motes?.remove());
  }

  /** Is he on this tile? */
  at(x: number, y: number): boolean {
    return Boolean(this.sprite?.active && this.tile && this.tile.x === x && this.tile.y === y);
  }

  /** He fades among the motes, the hood last; then he is gone. */
  vanish(): Promise<void> {
    const s = this.sprite;
    this.tile = null;
    if (!s?.active) return Promise.resolve();
    this.motes?.remove();
    return new Promise((resolve) => {
      if (!this.calm()) for (let i = 0; i < 10; i++) this.scene.time.delayedCall(i * 90, () => this.mote(s, 2));
      this.scene.tweens.add({
        targets: s,
        alpha: 0,
        y: s.y - 4,
        duration: this.calm() ? 400 : 1600,
        ease: 'Sine.easeIn',
        onComplete: () => {
          s.destroy();
          if (this.sprite === s) this.sprite = null;
          resolve();
        },
      });
    });
  }

  clear(): void {
    this.motes?.remove();
    this.motes = null;
    this.sprite?.destroy();
    this.sprite = null;
    this.tile = null;
  }

  /** a mote of pale light rising from his cloak and going out */
  private mote(s: Phaser.GameObjects.Sprite, n: number): void {
    if (!s.active) return;
    for (let i = 0; i < n; i++) {
      const x = s.x + Math.round((Math.random() - 0.5) * GHOST_FRAME.w);
      const y = s.y - Math.round(Math.random() * GHOST_FRAME.h * 0.7);
      const p = this.scene.add.rectangle(x, y, 1, 1, 0xdfe8f5, 0.9).setDepth(s.depth + 0.01);
      this.scene.tweens.add({ targets: p, y: y - 8 - Math.random() * 6, alpha: 0, duration: 1100 + Math.random() * 500, ease: 'Sine.easeOut', onComplete: () => p.destroy() });
    }
  }
}
