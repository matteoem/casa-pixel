import * as Phaser from 'phaser';
import { furnitureTexture } from '../art/textures';
import type { PieceSprite } from '../art/furniture';
import type { Dir } from '../input/input';

/** the trawler under way, one drawing a direction (left: the side one mirrored) */
const VIEWS: Readonly<Record<Dir, PieceSprite>> = { down: 'gen:boatSailDown', up: 'gen:boatSailUp', right: 'gen:boatSailSide', left: 'gen:boatSailSide' };
/** the wake: a fleck of foam this often while it moves (ms), and how long one lives */
const WAKE_EVERY = 70;
const WAKE_MS = 650;
const FOAM = 0xcdeff2;
/** under the bridge: the boat in its shade (a veil, never a recolour: Art Bible §4) */
const SHADE = 0x8088a8;

/**
 * The trawler she steers (decided 8/12): she is inside it (her sprite is hidden by the scene), the
 * boat drawn for the way it heads, a wake of foam behind it while it moves and a gentle bob when
 * it stands still. Only shows: where it can go and where it is are the scene's (geometry
 * isSailable). Not part of a room: it stays across the canal into the Deep Waters. With "Meno
 * animazioni" no wake and no bob.
 */
export class BoatStage {
  private img: Phaser.GameObjects.Image | null = null;
  private facing: Dir = 'up';
  private lastWake = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly calm: () => boolean,
    /** the depth of the foam: on the water, under everything that stands */
    private readonly wakeDepth: number,
  ) {}

  get on(): boolean {
    return this.img !== null;
  }

  board(facing: Dir): void {
    this.img?.destroy();
    this.img = this.scene.add.image(0, 0, furnitureTexture(this.scene, VIEWS[facing])).setOrigin(0.5, 0.5);
    this.face(facing);
  }

  leave(): void {
    this.img?.destroy();
    this.img = null;
  }

  face(dir: Dir): void {
    this.facing = dir;
    if (!this.img) return;
    this.img.setTexture(furnitureTexture(this.scene, VIEWS[dir])).setFlipX(dir === 'left');
  }

  /**
   * Every frame: the middle of the tile it is on (px), whether it is moving, its depth and whether
   * it is in the shade of the bridge.
   */
  sync(x: number, y: number, moving: boolean, depth: number, shaded: boolean): void {
    const img = this.img;
    if (!img) return;
    const calm = this.calm();
    const now = this.scene.time.now;
    // standing still it rocks by a pixel, slowly (Art Bible §7: slow rhythms)
    const bob = moving || calm ? 0 : Math.round(Math.sin(now / 700));
    img.setPosition(Math.round(x), Math.round(y) + bob).setDepth(depth);
    if (shaded) img.setTint(SHADE);
    else img.clearTint();
    if (moving && !calm && now - this.lastWake >= WAKE_EVERY) {
      this.lastWake = now;
      this.wake(x, y);
    }
  }

  /** a fleck of foam at the stern, spreading out and fading */
  private wake(x: number, y: number): void {
    const img = this.img!;
    const back: Record<Dir, { x: number; y: number }> = {
      up: { x: 0, y: img.height / 2 - 3 },
      down: { x: 0, y: -img.height / 2 + 6 },
      left: { x: img.width / 2 - 3, y: 5 },
      right: { x: -img.width / 2 + 3, y: 5 },
    };
    const b = back[this.facing];
    const side = Math.random() < 0.5 ? -1 : 1;
    const across = this.facing === 'up' || this.facing === 'down';
    const f = this.scene.add.rectangle(Math.round(x + b.x + (across ? side * Math.random() * 3 : 0)), Math.round(y + b.y + (across ? 0 : side * Math.random() * 2)), 2, 1, FOAM, 0.9).setDepth(this.wakeDepth);
    this.scene.tweens.add({
      targets: f,
      x: f.x + (across ? side * 4 : 0),
      y: f.y + (across ? 0 : side * 3),
      alpha: 0,
      duration: WAKE_MS,
      ease: 'Sine.easeOut',
      onComplete: () => f.destroy(),
    });
  }
}
