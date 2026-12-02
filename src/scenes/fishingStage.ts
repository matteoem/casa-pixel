import * as Phaser from 'phaser';
import { ROD_CELL, ROD_POSES, rodTip, type RodPose } from '../art/rod';
import { sfx } from '../audio/sfx';
import { TILE_SIZE as T } from '../config';
import type { FishKind } from '../core/books';
import type { FishingStage } from '../game/fishingCast';
import type { Dir } from '../input/input';
import { DELTA, isWater } from '../world/geometry';
import type { RoomDef } from '../world/types';

export const ROD_SHEET_KEY = 'player-rod';

/** What the stage needs from the house scene. */
export interface StageHost {
  readonly scene: Phaser.Scene;
  readonly player: Phaser.GameObjects.Sprite;
  facing(): Dir;
  tile(): { x: number; y: number };
  room(): { def: RoomDef; ox: number; oy: number };
  emote(name: string): void;
  /** "Meno animazioni": no micro-shake */
  calm(): boolean;
  /** the depth of the water's surface (over the water tiles, under what stands in the room) */
  readonly surface: number;
}

/** The fish's shadow in the water: the rarer, the bigger (Animal Crossing's "it's a big one!"). */
const SHADOW: Record<FishKind, { w: number; h: number }> = {
  comune: { w: 6, h: 3 },
  noncomune: { w: 8, h: 4 },
  raro: { w: 11, h: 5 },
  leggendario: { w: 15, h: 7 },
};
/** The little fish that jumps out on a catch (world grain: the real drawing comes in the reward). */
const JUMPER: Record<FishKind, readonly [string, string]> = {
  comune: ['#9bc0ea', '#5b83bf'],
  noncomune: ['#9bc0ea', '#36508a'],
  raro: ['#d9b3f2', '#9b6bc4'],
  leggendario: ['#fde07a', '#e3ae3d'],
};
const WATER_LIGHT = 0xc9f2ff;
const WATER_DEEP = 0x141631;
const LINE = 0xfffbe6;
const WOOD = 0xd8924f;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** The water tile closest to (x, y). */
function nearestWater(def: RoomDef, x: number, y: number): { x: number; y: number } {
  let best = { x, y };
  let dist = Infinity;
  for (let ty = 0; ty < def.height; ty++) {
    for (let tx = 0; tx < def.width; tx++) {
      const d = Math.abs(tx - x) + Math.abs(ty - y);
      if (d < dist && isWater(def, tx, ty)) {
        dist = d;
        best = { x: tx, y: ty };
      }
    }
  }
  return best;
}

/**
 * Fishing in the lake itself (Art Bible §7: the cozy vocabulary, the one allowed micro-shake):
 * she casts from where she stands, the float flies and lands half under the water, a shadow
 * comes, nibbles, bites. Everything here is shown, nothing decided (game/fishingCast.ts).
 */
export class LakeStage implements FishingStage {
  private objects: Phaser.GameObjects.GameObject[] = [];
  private events: Phaser.Time.TimerEvent[] = [];
  private rod: Phaser.GameObjects.Sprite | null = null;
  private float: Phaser.GameObjects.Image | null = null;
  private waterline: Phaser.GameObjects.Graphics | null = null;
  private line: Phaser.GameObjects.Graphics | null = null;
  private shadow: Phaser.GameObjects.Ellipse | null = null;
  private bob: Phaser.Tweens.Tween | null = null;
  private target = { x: 0, y: 0 };
  private kind: FishKind = 'comune';
  private lineOn = false;
  private tips: Partial<Record<RodPose, { x: number; y: number }>> = {};

  constructor(private readonly host: StageHost) {}

  private get scene(): Phaser.Scene {
    return this.host.scene;
  }

  private keep<O extends Phaser.GameObjects.GameObject>(o: O): O {
    this.objects.push(o);
    return o;
  }

  /** A repeating timer of the stage: stopped by reset(). */
  private every(ms: number, fn: () => void): void {
    this.events.push(this.scene.time.addEvent({ delay: ms, loop: true, callback: fn }));
  }

  begin(kind: FishKind): void {
    this.reset();
    this.kind = kind;
    const { def, ox, oy } = this.host.room();
    const { x, y } = this.host.tile();
    const { dx, dy } = DELTA[this.host.facing()];
    // the float goes as far as the water lets it, two tiles at most (or, if she is not facing
    // the water at all, into the nearest water)
    const far = isWater(def, x + 2 * dx, y + 2 * dy) ? 2 : isWater(def, x + dx, y + dy) ? 1 : 0;
    const spot = far ? { x: x + far * dx, y: y + far * dy } : nearestWater(def, x, y);
    // one tile ahead, up: the top of that tile, or the float would sit on her head
    const top = far === 1 && dy < 0 ? 5 : 9;
    this.target = { x: Math.round(ox + spot.x * T + 8 + rand(-3, 3)), y: Math.round(oy + spot.y * T + top + rand(-1, 1)) };
    const p = this.host.player;
    if (this.host.facing() === 'up' && this.scene.textures.exists(ROD_SHEET_KEY)) {
      this.measureTips();
      p.setVisible(false);
      this.rod = this.keep(this.scene.add.sprite(p.x, p.y, ROD_SHEET_KEY, ROD_POSES.ready).setOrigin(0.5, (ROD_CELL - 1) / ROD_CELL).setDepth(p.depth));
    } else {
      // to her side: her standing pose and a rod drawn in her hand
      const s = this.host.facing() === 'left' ? -1 : 1;
      const g = this.keep(this.scene.add.graphics().setDepth(p.depth + 0.02)); // (gone with reset)
      g.lineStyle(1, 0x2a1719, 1).lineBetween(p.x + s * 4, p.y - 8, p.x + s * 14, p.y - 21);
      g.lineStyle(1, WOOD, 1).lineBetween(p.x + s * 4, p.y - 9, p.x + s * 14, p.y - 22);
    }
    this.line = this.keep(this.scene.add.graphics().setDepth(p.depth + 0.01));
    this.every(40, () => this.drawLine());
  }

  cast(): void {
    this.pose('windUp');
    this.scene.time.delayedCall(170, () => this.pose('cast'));
    this.scene.time.delayedCall(420, () => this.pose('ready'));
    // the float flies from the rod's tip in an arc and lands in the water
    const from = this.tip();
    const fl = this.keep(this.scene.add.image(from.x, from.y, 'ui:bobber').setDepth(this.host.player.depth + 0.02));
    this.float = fl;
    this.lineOn = true;
    const arc = { t: 0 };
    this.scene.tweens.add({
      targets: arc,
      t: 1,
      delay: 180,
      duration: 460,
      onUpdate: () => fl.setPosition(Math.round(from.x + (this.target.x - from.x) * arc.t), Math.round(from.y + (this.target.y - from.y) * arc.t - Math.sin(Math.PI * arc.t) * 16)),
      onComplete: () => this.land(),
    });
  }

  /** Down in the water: half under, a splash, rings, then it bobs; the shadow comes. */
  private land(): void {
    const fl = this.float;
    if (!fl?.active) return;
    sfx.blip();
    fl.setPosition(this.target.x, this.target.y).setOrigin(0.5, 0.5).setCrop(0, 0, fl.width, Math.ceil(fl.height / 2)).setDepth(this.host.surface + 2);
    this.waterline = this.keep(this.scene.add.graphics().setDepth(this.host.surface + 1));
    this.drawWaterline(0);
    this.splash(this.target.x, this.target.y, 4);
    this.ring(this.target.x, this.target.y, 9, 700);
    this.scene.time.delayedCall(250, () => this.ring(this.target.x, this.target.y, 6, 600));
    this.bob = this.scene.tweens.add({ targets: fl, y: this.target.y + 1, duration: 520, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [1] });
    this.every(1600, () => this.float?.visible && this.ring(this.target.x, this.target.y, 6, 900, 0.35));
    // the fish's shadow: from somewhere in the water, slowly to the float
    const { w, h } = SHADOW[this.kind];
    const start = this.waterPoint(28);
    const sh = this.keep(this.scene.add.ellipse(start.x, start.y, w, h, WATER_DEEP, 0).setDepth(this.host.surface - 1));
    this.shadow = sh;
    this.scene.tweens.add({ targets: sh, fillAlpha: 0.38, duration: 500 });
    this.scene.tweens.add({ targets: sh, x: this.target.x + (start.x < this.target.x ? -w : w), y: this.target.y + 2, duration: 1300, delay: 200, ease: 'Sine.easeInOut' });
  }

  nibble(): void {
    const sh = this.shadow;
    const fl = this.float;
    if (!sh?.active || !fl?.active) return;
    sfx.move();
    this.scene.tweens.add({ targets: sh, x: this.target.x, duration: 150, yoyo: true, ease: 'Sine.easeOut' });
    this.bob?.pause();
    fl.setY(this.target.y + 2);
    this.drawWaterline(1);
    this.ring(this.target.x, this.target.y, 5, 450, 0.6);
    this.scene.time.delayedCall(220, () => {
      if (!fl.active) return;
      fl.setY(this.target.y);
      this.drawWaterline(0);
      this.bob?.resume();
    });
  }

  bite(): void {
    const fl = this.float;
    if (fl?.active) {
      this.bob?.stop();
      fl.setVisible(false);
    }
    this.waterline?.clear();
    if (this.shadow?.active) this.shadow.setPosition(this.target.x, this.target.y + 1);
    sfx.splash();
    this.splash(this.target.x, this.target.y, 6);
    this.ring(this.target.x, this.target.y, 13, 700);
    this.host.emote('exclaim');
    this.pose('reel');
    // the fish pulls the line: the one micro-shake of the game (Art Bible §7), off with "Meno animazioni"
    if (!this.host.calm()) this.scene.cameras.main.shake(280, 0.006);
  }

  hooked(): void {
    this.pose('reel');
    this.every(700, () => this.ring(this.target.x, this.target.y, 7, 600, 0.5));
  }

  landed(): Promise<void> {
    return new Promise((resolve) => {
      this.lineOn = false;
      this.line?.clear();
      this.shadow?.setVisible(false);
      sfx.splash();
      this.splash(this.target.x, this.target.y, 8);
      this.ring(this.target.x, this.target.y, 14, 800);
      const p = this.host.player;
      const fish = this.keep(this.scene.add.image(this.target.x, this.target.y, this.jumperTexture()).setDepth(p.depth + 0.05));
      const to = { x: p.x, y: p.y - 26 };
      const arc = { t: 0 };
      this.scene.tweens.add({
        targets: arc,
        t: 1,
        duration: 620,
        ease: 'Sine.easeOut',
        onUpdate: () => {
          fish.setPosition(Math.round(this.target.x + (to.x - this.target.x) * arc.t), Math.round(this.target.y + (to.y - this.target.y) * arc.t - Math.sin(Math.PI * arc.t) * 18));
          fish.setAngle(arc.t * 300);
        },
        onComplete: () => resolve(),
      });
    });
  }

  lost(): Promise<void> {
    return new Promise((resolve) => {
      const fl = this.float;
      if (fl?.active && !fl.visible) {
        fl.setVisible(true).setY(this.target.y);
        this.drawWaterline(0);
        this.ring(this.target.x, this.target.y, 8, 600);
      }
      this.pose('ready');
      const sh = this.shadow;
      if (sh?.active) {
        const away = this.waterPoint(30);
        this.scene.tweens.add({ targets: sh, x: away.x, y: away.y, fillAlpha: 0, duration: 650, ease: 'Sine.easeIn' });
      }
      this.scene.time.delayedCall(650, () => resolve());
    });
  }

  reset(): void {
    for (const e of this.events) e.remove();
    for (const o of this.objects) o.destroy();
    this.events = [];
    this.objects = [];
    this.rod = this.float = this.waterline = this.line = this.shadow = null;
    this.bob?.stop();
    this.bob = null;
    this.lineOn = false;
    const p = this.host.player;
    if (!p.visible) p.setVisible(true).setFrame(`${this.host.facing()}-0`);
  }

  // ---- drawing --------------------------------------------------------------------------

  private pose(name: RodPose): void {
    this.rod?.setFrame(ROD_POSES[name]);
  }

  /** The rod tips of the poses, read from the picture (art/rod.ts). */
  private measureTips(): void {
    if (this.tips.ready) return;
    const src = this.scene.textures.get(ROD_SHEET_KEY).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(src, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    for (const name of Object.keys(ROD_POSES) as RodPose[]) {
      const t = rodTip(px, c.width, ROD_POSES[name]);
      if (t) this.tips[name] = t;
    }
  }

  /** Where the line starts now (the tip of the rod in the current pose, or the drawn side rod). */
  private tip(): { x: number; y: number } {
    const p = this.host.player;
    if (this.rod) {
      const name = (Object.keys(ROD_POSES) as RodPose[]).find((k) => ROD_POSES[k] === Number(this.rod?.frame.name)) ?? 'ready';
      const t = this.tips[name] ?? this.tips.ready ?? { x: 24, y: 6 };
      return { x: Math.round(p.x - ROD_CELL / 2 + t.x), y: Math.round(p.y - (ROD_CELL - 1) + t.y) };
    }
    const s = this.host.facing() === 'left' ? -1 : 1;
    return { x: p.x + s * 14, y: p.y - 22 };
  }

  private drawLine(): void {
    const g = this.line;
    if (!g?.active) return;
    g.clear();
    if (!this.lineOn || !this.float?.active) return;
    const a = this.tip();
    const b = this.float.visible ? { x: this.float.x, y: this.float.y - 3 } : this.target;
    g.lineStyle(1, LINE, 0.75).lineBetween(a.x + 0.5, a.y + 0.5, b.x + 0.5, b.y + 0.5);
  }

  /** The float's waterline: a light ring on the surface and its dark reflection below. */
  private drawWaterline(dip: number): void {
    const g = this.waterline;
    if (!g?.active) return;
    const { x, y } = this.target;
    g.clear();
    g.fillStyle(WATER_LIGHT, 0.85).fillRect(x - 4, y + dip, 8, 1);
    g.fillStyle(WATER_DEEP, 0.35).fillRect(x - 2, y + dip + 1, 4, 1);
  }

  /** A ring widening on the water and fading. */
  private ring(x: number, y: number, r: number, ms: number, alpha = 0.8): void {
    const g = this.keep(this.scene.add.graphics().setDepth(this.host.surface + 1));
    const k = { r: 1, a: alpha };
    this.scene.tweens.add({
      targets: k,
      r,
      a: 0,
      duration: ms,
      ease: 'Sine.easeOut',
      onUpdate: () => g.clear().lineStyle(1, WATER_LIGHT, k.a).strokeEllipse(x, y + 1, Math.round(k.r * 2), Math.max(2, Math.round(k.r))),
      onComplete: () => g.destroy(),
    });
  }

  /** A few drops jumping up and falling back. */
  private splash(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const d = this.keep(this.scene.add.rectangle(x, y, 1, 1, 0xe8fbff, 1).setOrigin(0, 0).setDepth(this.host.player.depth + 0.03));
      const dx = rand(-6, 6);
      const up = rand(5, 10);
      const k = { t: 0 };
      this.scene.tweens.add({
        targets: k,
        t: 1,
        duration: rand(380, 520),
        onUpdate: () => d.setPosition(Math.round(x + dx * k.t), Math.round(y - Math.sin(Math.PI * k.t) * up)),
        onComplete: () => d.destroy(),
      });
    }
  }

  /** A point in the room's water at least `min` px from the float. */
  private waterPoint(min: number): { x: number; y: number } {
    const { def, ox, oy } = this.host.room();
    const w = def.water;
    for (let i = 0; i < 30 && w; i++) {
      const tx = Math.floor(rand(w.x0, w.x1));
      const ty = Math.floor(rand(w.y0, w.y1));
      if (!isWater(def, tx, ty)) continue;
      const p = { x: ox + tx * T + 8, y: oy + ty * T + 9 };
      if (Math.hypot(p.x - this.target.x, p.y - this.target.y) >= min) return p;
    }
    return { x: this.target.x + min, y: this.target.y };
  }

  /** A 9x5 fish in the colour of its rarity, outlined in dark brown. */
  private jumperTexture(): string {
    const key = `jumper-${this.kind}`;
    if (this.scene.textures.exists(key)) return key;
    const [light, dark] = JUMPER[this.kind];
    const rows = ['..oooo...', '.oLLLLo.o', 'oLoLLLLoo', '.oDDDDo.o', '..oooo...'];
    const c = document.createElement('canvas');
    c.width = 9;
    c.height = 5;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const col = ch === 'L' ? light : ch === 'D' ? dark : ch === 'o' ? '#2a1719' : null;
      if (!col) return;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }));
    this.scene.textures.addCanvas(key, c);
    return key;
  }
}
