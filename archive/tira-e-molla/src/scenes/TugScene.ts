import * as Phaser from 'phaser';
import { paintLake } from '../art/lakeGround';
import { furnitureTexture } from '../art/textures';
import { sfx } from '../audio/sfx';
import { GAME_HEIGHT as H, GAME_WIDTH as W, TILE_SIZE as T } from '../config';
import { DEEP_MAP } from '../content/deep';
import type { FishKind } from '../core/books';
import { castsLine } from '../core/deep';
import { seeded, startTug, stepTug, TUG, type Tug } from '../core/tug';
import { lessMotionNow } from '../game/motion';
import { now, store } from '../game/store';
import type { TugRequest, TugResult } from '../game/tug';
import { input } from '../input/input';
import { h } from '../ui/modal';

/** The colour of the rarity (Art Bible §4); the common ones a warm cream (no aura). */
const RARITY: Record<FishKind, number> = { comune: 0xfff6e3, noncomune: 0x6ad0ff, raro: 0xc77dff, leggendario: 0xffd84a };
const MARKS: Record<FishKind, string> = { comune: 'comune', noncomune: 'non comune', raro: 'raro ✦', leggendario: 'leggendario ✦✦✦' };
/** the fish's shadow, as big as it is rare (w x h px) */
const SHADOW: Record<FishKind, readonly [number, number]> = { comune: [12, 5], noncomune: [16, 6], raro: [22, 8], leggendario: [30, 11] };
const OUTLINE = 0x2a1719;
/** the line's colour by tension: slack cream, taut gold, about to break red (with the word, never colour alone) */
const LINE = { slack: 0xfff6e3, taut: 0xfeae34, danger: 0xc0533f };
/** where the boat is and where the line hangs from (the crane's hook) */
const BOAT = { x: W / 2, y: H - 36 };
const HOOK = { x: W / 2, y: H - 50 };
/** the fish's shadow from far (distance 1) to under the boat (0) */
const FAR_Y = 40;
const NEAR_Y = H - 66;
/** the micro-shake when the fish pulls (Art Bible §7: 1-2 px, under 0.3 s, once a pull) */
const SHAKE_MS = 260;
const SEGMENTS = 10;

interface TugData extends TugRequest {
  onDone(r: TugResult): void;
}

/**
 * "Tira e molla" (core/tug.ts decides, this shows): the trawler at the bottom, the line from its
 * crane down into the dark water, the fish's shadow at the other end, far up when it is far. A
 * held (or a finger on the screen) reels; while the fish pulls she lets go. Feedback, never one
 * channel alone: the line slack, taut or about to break (cream, gold, red, and the tension meter
 * with its label), the shadow flicking its tail before a pull (and the hint "Sta per tirare…"), a
 * splash and a micro-shake when it pulls. No timer, no "hai perso": the line breaks or it comes up.
 */
export class TugScene extends Phaser.Scene {
  private req!: TugData;
  private tug!: Tug;
  private rng: () => number = Math.random;
  private calm = false;
  private over = false;
  private ms = 0;
  private peak = 0;
  private line!: Phaser.GameObjects.Graphics;
  private fish!: Phaser.GameObjects.Ellipse;
  private glow: Phaser.GameObjects.Ellipse | null = null;
  /** where the shadow drifts to in a pull, and its sideways sway */
  private dart = 0;
  private fishX = W / 2;
  private lastTick = 0;
  private pointerDown = false;
  private ui!: { root: HTMLElement; tension: HTMLElement; distance: HTMLElement; hint: HTMLElement; banner: HTMLElement };
  private benchKeys: { r: TugResult } | null = null;

  constructor() {
    super('Tug');
  }

  init(data: TugData): void {
    this.req = data;
    this.rng = seeded(data.seed);
    this.tug = startTug(data.kind, this.rng, Boolean(data.easy));
    this.over = false;
    this.ms = 0;
    this.peak = 0;
    this.dart = 0;
    this.fishX = W / 2;
    this.pointerDown = false;
    this.benchKeys = null;
  }

  create(): void {
    this.calm = lessMotionNow();
    this.add.image(0, 0, this.background()).setOrigin(0, 0);
    this.add.rectangle(0, 0, W, H, 0x141631, 0.3).setOrigin(0, 0);
    const [fw, fh] = SHADOW[this.req.kind];
    // the water ruffled over it (it reads on the dark water), in the rarity colour when it is not a common one
    this.glow = this.add.ellipse(W / 2, FAR_Y, fw + 8, fh + 5).setStrokeStyle(1, this.req.kind === 'comune' ? 0xbfe6f2 : RARITY[this.req.kind], 0.6).setDepth(2);
    this.fish = this.add.ellipse(W / 2, FAR_Y, fw, fh, 0x050d18, 0.65).setDepth(2);
    this.line = this.add.graphics().setDepth(3);
    this.add.image(BOAT.x, BOAT.y, furnitureTexture(this, 'gen:boatSailUp')).setDepth(4);
    this.buildHud();
    this.input.on('pointerdown', () => (this.pointerDown = true));
    this.input.on('pointerup', () => (this.pointerDown = false));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ui.root.remove();
      document.getElementById('app')?.classList.remove('cooking');
      delete document.body.dataset.tira;
      delete document.body.dataset.tensione;
    });
    input.consumeA();
    input.consumeB();
    this.render();
  }

  /** A stretch of the Deep Waters' painted water, at the world's grain (one pixel size on screen). */
  private background(): string {
    const key = 'tug-bg';
    if (this.textures.exists(key)) return key;
    const groundKey = 'ground:abissi';
    let src: CanvasImageSource;
    if (this.textures.exists(groundKey)) src = this.textures.get(groundKey).getSourceImage() as CanvasImageSource;
    else {
      const p = paintLake(DEEP_MAP, 'deep');
      const c = document.createElement('canvas');
      c.width = p.w;
      c.height = p.h;
      c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0, 0);
      this.textures.addCanvas(groundKey, c);
      src = c;
    }
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    // open water in the middle of the map: nothing but the deep
    c.getContext('2d')!.drawImage(src, 24 * T - W / 2, 19 * T - H / 2, W, H, 0, 0, W, H);
    this.textures.addCanvas(key, c);
    return key;
  }

  private buildHud(): void {
    const kind = this.req.kind;
    const tension = h('div', 'chase-life tug-meter');
    const distance = h('div', 'chase-life tug-meter');
    const hint = h('div', 'tug-hint');
    const banner = h('div', 'chase-banner');
    const root = h('div', 'cook-hud chase-hud', undefined, [
      h('div', 'cook-top', undefined, [h('div', 'cook-title', `Acque Profonde · ${MARKS[kind]}`), h('div', 'chase-meters', undefined, [tension, distance])]),
      banner,
      hint,
    ]);
    document.getElementById('hud')?.append(root);
    document.getElementById('app')?.classList.add('cooking');
    this.ui = { root, tension, distance, hint, banner };
  }

  private holding(): boolean {
    return input.aHeld || this.pointerDown;
  }

  override update(_t: number, delta: number): void {
    if (this.benchKeys) {
      if (input.consumeA()) this.replay();
      else if (input.consumeB()) this.leave(this.benchKeys.r);
      return;
    }
    if (this.over) return;
    input.consumeA();
    if (input.consumeB()) return this.end(null);
    const dt = Math.min(50, delta);
    const before = this.tug;
    const holding = this.holding();
    this.tug = stepTug(before, this.req.kind, dt, holding, this.rng);
    this.ms += dt;
    this.peak = Math.max(this.peak, this.tug.tension);
    // a new pull: it darts to a side, a splash, the micro-shake (once a pull, never with "Meno animazioni")
    if (this.tug.pulls > before.pulls) {
      this.dart = (this.rng() < 0.5 ? -1 : 1) * (26 + this.rng() * 22);
      sfx.splash();
      this.ring(this.fishX, this.fishY(), RARITY[this.req.kind]);
      if (!this.calm) this.cameras.main.shake(SHAKE_MS, new Phaser.Math.Vector2(1.5 / W, 1.5 / H));
    }
    if (this.tug.phase !== 'pull') this.dart = 0;
    // the reel clicks while she winds in; the line creaks when it is about to go
    if (holding && this.time.now - this.lastTick > (this.tug.tension > 0.75 ? 180 : 300)) {
      this.lastTick = this.time.now;
      if (this.tug.tension > 0.75) sfx.blip();
      else if (this.tug.phase !== 'pull') sfx.move();
    }
    this.render();
    if (this.tug.outcome) this.end(this.tug.outcome);
  }

  private fishY(): number {
    return Math.round(NEAR_Y - (NEAR_Y - FAR_Y) * this.tug.distance);
  }

  /** Everything that follows the fight: the shadow, the line, the meters, the hint. */
  private render(): void {
    const t = this.tug;
    const clock = this.time.now;
    document.body.dataset.tira = t.outcome ? 'done' : t.phase;
    document.body.dataset.tensione = t.tension.toFixed(2);
    // the shadow: a slow sway at rest, a flick of the tail in the warning, a dart to the side in a pull
    const sway = this.calm ? 0 : Math.sin(clock / 900) * 10;
    const flick = t.phase === 'warn' && !this.calm ? (Math.floor(clock / 70) % 2 ? 2 : -2) : 0;
    const target = W / 2 + sway + this.dart;
    this.fishX += (target - this.fishX) * (t.phase === 'pull' ? 0.12 : 0.05);
    const fx = Math.round(this.fishX + flick);
    const fy = this.fishY();
    this.fish.setPosition(fx, fy);
    this.glow?.setPosition(fx, fy);
    this.drawLine(fx, fy, t.tension);
    // the meters: tension (the top two segments are the danger) and how close it is
    const on = Math.round(t.tension * SEGMENTS);
    this.ui.tension.replaceChildren(
      h('span', 'chase-label', 'tensione'),
      ...Array.from({ length: SEGMENTS }, (_, i) => h('span', `chase-seg${i < on ? (i >= SEGMENTS - 3 ? ' on danger' : ' on') : ''}`)),
    );
    const near = Math.round((1 - t.distance) * SEGMENTS);
    this.ui.distance.replaceChildren(h('span', 'chase-label', 'vicino'), ...Array.from({ length: SEGMENTS }, (_, i) => h('span', `chase-seg${i < near ? ' on near' : ''}`)));
    // the rule, never the move of the moment (9/12): she reads the line, the hint does not play for her
    const hint = t.phase === 'pull' ? 'Tira!' : t.phase === 'warn' ? 'Sta per tirare…' : 'A: riavvolgi · occhio alla tensione';
    this.ui.hint.textContent = `${hint} · ${castsLine(store.state, now())}`;
    this.ui.hint.className = `tug-hint ${t.phase}`;
  }

  /** the line from the hook to the fish: sagging when slack, straight and coloured when taut */
  private drawLine(fx: number, fy: number, tension: number): void {
    const g = this.line;
    g.clear();
    const color = tension >= 0.8 ? LINE.danger : tension >= 0.5 ? LINE.taut : LINE.slack;
    const sag = Math.round((1 - Math.min(1, tension / 0.6)) * 10);
    const pts: Phaser.Math.Vector2[] = [];
    const n = 16;
    for (let i = 0; i <= n; i++) {
      const k = i / n;
      pts.push(new Phaser.Math.Vector2(Math.round(HOOK.x + (fx - HOOK.x) * k + Math.sin(Math.PI * k) * sag), Math.round(HOOK.y + (fy - HOOK.y) * k)));
    }
    g.lineStyle(3, OUTLINE, 0.7).strokePoints(pts);
    g.lineStyle(1, color, 1).strokePoints(pts);
  }

  /** a ring that opens on the water */
  private ring(x: number, y: number, color: number): void {
    const r = this.add.ellipse(x, y, 10, 5).setStrokeStyle(1, color, 0.9).setDepth(2);
    this.tweens.add({ targets: r, scaleX: 2.2, scaleY: 2.2, alpha: 0, duration: 420, onComplete: () => r.destroy() });
  }

  private end(outcome: TugResult['outcome']): void {
    this.over = true;
    const result: TugResult = { outcome, ms: Math.round(this.ms), pulls: this.tug.pulls, peak: Math.round(this.peak * 100) / 100 };
    document.body.dataset.tira = 'done';
    const landed = outcome === 'landed';
    if (landed) {
      (this.req.kind === 'raro' || this.req.kind === 'leggendario' ? sfx.perfect : sfx.confirm)();
      this.ring(BOAT.x, HOOK.y - 6, RARITY[this.req.kind]);
      this.tweens.add({ targets: [this.fish, this.glow].filter(Boolean), y: HOOK.y - 6, x: BOAT.x, duration: 300 });
    } else if (outcome === 'snapped') {
      sfx.cancel();
      this.line.clear();
      this.tweens.add({ targets: [this.fish, this.glow].filter(Boolean), y: -20, duration: 900, ease: 'Sine.easeIn' });
    } else this.line.clear();
    this.ui.banner.textContent = landed ? 'Preso!' : outcome === 'snapped' ? 'La lenza si è spezzata…' : 'Lasciato andare';
    this.ui.banner.className = `chase-banner show${landed ? ' win' : ''}`;
    this.ui.hint.textContent = '';
    this.time.delayedCall(1100, () => (this.req.bench ? this.showNumbers(result) : this.leave(result)));
  }

  /** the test bench: the numbers of this fight; A again (another seed), B out */
  private showNumbers(r: TugResult): void {
    const again = h('button', 'picker-ok', 'Di nuovo (A)');
    const out = h('button', 'picker-ok ghost', 'Esci (B)');
    const rules = TUG[this.req.kind];
    const rows: [string, string][] = [
      ['Com’è finita', r.outcome === 'landed' ? 'preso' : r.outcome === 'snapped' ? 'lenza spezzata' : 'lasciato andare'],
      ['Durata', `${(r.ms / 1000).toFixed(1)} s`],
      ['Strattoni', String(r.pulls)],
      ['Tensione massima', `${Math.round(r.peak * 100)}%`],
      ['Forza · avviso', `${rules.strength} · ${rules.warn} ms`],
      ['Seme', String(this.req.seed)],
    ];
    const panel = h('div', 'panel chase-numbers', undefined, [
      h('div', 'panel-title', `Banco di prova · ${MARKS[this.req.kind]}`),
      ...rows.map(([k, v]) => h('div', 'chase-row', undefined, [h('span', '', k), h('b', '', v)])),
      h('div', 'panel-buttons', undefined, [again, out]),
    ]);
    this.ui.root.append(panel);
    again.onclick = () => this.replay();
    out.onclick = () => this.leave(r);
    this.benchKeys = { r };
  }

  private replay(): void {
    this.benchKeys = null;
    this.scene.restart({ ...this.req, seed: (this.req.seed * 31 + 7) % 100000 });
  }

  private leave(r: TugResult): void {
    this.benchKeys = null;
    const done = this.req.onDone;
    this.scene.stop();
    done(r);
  }
}

