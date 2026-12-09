import * as Phaser from 'phaser';
import { paintLake } from '../art/lakeGround';
import { sfx } from '../audio/sfx';
import { GAME_HEIGHT as H, GAME_WIDTH as W, TILE_SIZE as T } from '../config';
import { DEEP_MAP } from '../content/deep';
import type { FishKind } from '../core/books';
import { castsLine } from '../core/deep';
import { FADE_MS, FIELD, LINE_LOOP, seeded, startLoop, stepLoop, type Hazard, type LoopFight, type Point } from '../core/lineLoop';
import { keepHooked, tutorialBeat, type TutorialBeat } from '../core/lineTutorial';
import { lessonLines, type LineRequest, type LineResult } from '../game/lineFight';
import { logEvent } from '../game/log';
import { services } from '../services';
import { think } from '../ui/overlays';
import { lessMotionNow } from '../game/motion';
import { now, store } from '../game/store';
import { input } from '../input/input';
import { h } from '../ui/modal';

/** The colour of the rarity (Art Bible §4); the common ones a warm cream (no aura). */
const RARITY: Record<FishKind, number> = { comune: 0xfff6e3, noncomune: 0x6ad0ff, raro: 0xc77dff, leggendario: 0xffd84a };
const MARKS: Record<FishKind, string> = { comune: 'comune', noncomune: 'non comune', raro: 'raro ✦', leggendario: 'leggendario ✦✦✦' };
/** the fish's shadow, as big as it is rare (length x thickness, px) */
const SHADOW: Record<FishKind, readonly [number, number]> = { comune: [12, 5], noncomune: [16, 6], raro: [22, 8], leggendario: [30, 11] };
const OUTLINE = 0x2a1719;
const SHADOW_COLOR = 0x050d18;
/** the line: a pale glowing core on a dark edge; gold when a loop counts */
const LINE = { core: 0xdff6ff, glow: 0x6ad0ff, good: 0xffd84a };
/** the hazards: foam white, the whirlpool's deep teal, the warning in amber */
const HAZARD = { foam: 0xeaf6ff, teal: 0x3f8fa8, warn: 0xfeae34 };
/** px/s of the tip moved with the D-pad (the fish swim fast: a square round one in under a second) */
const KEY_SPEED = 200;
/** the micro-shake when the line breaks or the legendary rages (Art Bible §7: 1-2 px, under 0.3 s) */
const SHAKE_MS = 220;
/** the meter he talks about in the tutorial grows this much (from its top, see .tut-zoom) */
const ZOOM = 1.5;

/** the rule, never the move of the moment (9/12); the rare one adds its whirlpools, the legendary whirlpools and waves */
const HINT = 'Giragli intorno · non farti toccare la lenza';
const HINT_WHIRLS = 'Giragli intorno · lenza lontana da lui e dai vortici';
const HINT_BOSS = 'Giragli intorno · lenza lontana da lui, vortici e onde';

interface LineData extends LineRequest {
  onDone(r: LineResult): void;
}

/**
 * "Giro di lenza" (core/lineLoop.ts decides, this shows): the dark water of the Deep Waters from
 * above, the fish's shadow swimming fast. A finger (or A held, the D-pad moving the tip) draws a
 * glowing line that fades behind it. Feedback, never one channel alone: a loop that counts
 * flashes gold, rings on the fish and fills the bar; the tell before a dash is the fish almost
 * stopping with its tail flicking and ripples in the rarity colour; a dive is bubbles, then
 * nothing, then a splash elsewhere; the hazards (rare and legendary) are shown in amber before they bite;
 * a broken line is a sound, a splash, a micro-shake, a heart gone and the bar dropping.
 */
export class LineScene extends Phaser.Scene {
  private req!: LineData;
  private fight!: LoopFight;
  private rng: () => number = Math.random;
  private calm = false;
  private over = false;
  private fishG!: Phaser.GameObjects.Graphics;
  private hazardG!: Phaser.GameObjects.Graphics;
  private lineG!: Phaser.GameObjects.Graphics;
  private flashG!: Phaser.GameObjects.Graphics;
  private tipG!: Phaser.GameObjects.Graphics;
  private pointer: { down: boolean; at: Point } = { down: false, at: { x: 0, y: 0 } };
  private keyTip: Point = { x: W / 2, y: H - 40 };
  /** the D-pad was the last used: the tip is drawn (with the finger, the finger is the tip) */
  private keys = false;
  private lastRipple = 0;
  private ui!: { root: HTMLElement; fill: HTMLElement; bar: HTMLElement; hearts: HTMLElement; hint: HTMLElement; banner: HTMLElement };
  private benchKeys: { r: LineResult } | null = null;
  /** the tutorial (the first deep cast): the stops already explained, and the fight stopped while he talks */
  private shown: TutorialBeat[] = [];
  private teaching = false;

  constructor() {
    super('Line');
  }

  init(data: LineData): void {
    this.req = data;
    this.rng = seeded(data.seed);
    this.fight = startLoop(data.kind, this.rng, Boolean(data.extraHeart));
    this.over = false;
    this.pointer = { down: false, at: { x: 0, y: 0 } };
    this.keyTip = { x: W / 2, y: H - 40 };
    this.keys = false;
    this.benchKeys = null;
    this.shown = [];
    this.teaching = false;
  }

  create(): void {
    this.calm = lessMotionNow();
    this.add.image(0, 0, this.background()).setOrigin(0, 0);
    this.add.rectangle(0, 0, W, H, 0x141631, 0.35).setOrigin(0, 0);
    this.hazardG = this.add.graphics().setDepth(1);
    this.fishG = this.add.graphics().setDepth(2);
    this.flashG = this.add.graphics().setDepth(3);
    this.lineG = this.add.graphics().setDepth(4);
    this.tipG = this.add.graphics().setDepth(5);
    this.buildHud();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointer = { down: true, at: { x: p.x, y: p.y } };
      this.keys = false;
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => (this.pointer.at = { x: p.x, y: p.y }));
    this.input.on('pointerup', () => (this.pointer.down = false));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ui.root.remove();
      document.getElementById('app')?.classList.remove('cooking');
      for (const k of ['lenza', 'pesce', 'punta', 'barra', 'cuori', 'pericoli', 'furia', 'lezione']) delete document.body.dataset[k];
    });
    input.consumeA();
    input.consumeB();
    this.say('Giro di lenza', 900);
    this.render();
    if (this.req.tutorial) void this.teach('start');
  }

  /** A stretch of the Deep Waters' painted water, at the world's grain (one pixel size on screen). */
  private background(): string {
    const key = 'line-bg';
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
    const fill = h('span', 'line-fill');
    const bar = h('div', 'chase-life', undefined, [h('span', 'chase-label', 'vicino'), h('span', 'line-track', undefined, [fill])]);
    const hearts = h('div', 'chase-hearts');
    const hint = h('div', 'line-hint');
    const banner = h('div', 'chase-banner');
    const root = h('div', 'cook-hud chase-hud', undefined, [
      h('div', 'cook-top', undefined, [h('div', 'cook-title', `Giro di lenza · ${MARKS[this.req.kind]}`), h('div', 'chase-meters', undefined, [bar, hearts])]),
      banner,
      hint,
    ]);
    document.getElementById('hud')?.append(root);
    document.getElementById('app')?.classList.add('cooking');
    this.ui = { root, fill, bar, hearts, hint, banner };
  }

  /** a word in the middle of the screen for a moment */
  private say(text: string, ms: number, win = false): void {
    this.ui.banner.textContent = text;
    this.ui.banner.className = `chase-banner show${win ? ' win' : ''}`;
    this.time.delayedCall(ms, () => {
      if (!this.over && this.ui.banner.textContent === text) this.ui.banner.className = 'chase-banner';
    });
  }

  /** where the tip of the line is: the finger on the screen, or A held (the D-pad moves it) */
  private tip(dt: number): Point | null {
    const d = input.dir;
    if (d) {
      this.keys = true;
      const s = (KEY_SPEED * dt) / 1000;
      const x = this.keyTip.x + (d === 'left' ? -s : d === 'right' ? s : 0);
      const y = this.keyTip.y + (d === 'up' ? -s : d === 'down' ? s : 0);
      this.keyTip = { x: Math.max(2, Math.min(W - 2, x)), y: Math.max(2, Math.min(H - 2, y)) };
    }
    if (this.pointer.down) {
      this.keyTip = this.pointer.at;
      return this.pointer.at;
    }
    return input.aHeld ? this.keyTip : null;
  }

  override update(_t: number, delta: number): void {
    if (this.benchKeys) {
      if (input.consumeA()) this.replay();
      else if (input.consumeB()) this.leave(this.benchKeys.r);
      return;
    }
    if (this.over || this.teaching) return;
    input.consumeA();
    if (input.consumeB()) return this.end(null);
    const dt = Math.min(50, delta);
    const before = this.fight;
    this.fight = stepLoop(before, this.req.kind, dt, this.tip(dt), this.rng);
    if (this.req.tutorial) this.fight = keepHooked(this.fight);
    const f = this.fight;
    const color = RARITY[this.req.kind];
    if (f.counts.dashes > before.counts.dashes) {
      sfx.splash();
      this.ripple(f.fish, color);
    }
    // gone under; come up elsewhere
    if (f.fish.phase === 'under' && before.fish.phase !== 'under') this.ripple(before.fish, HAZARD.foam);
    if (before.fish.phase === 'under' && f.fish.phase !== 'under') {
      sfx.splash();
      this.ripple(f.fish, color);
    }
    if (f.counts.hazards > before.counts.hazards) sfx.whoosh();
    if (f.last && f.last !== before.last) this.happened(f.last.kind);
    this.render();
    if (f.outcome) return this.end(f.outcome);
    const beat = this.req.tutorial ? tutorialBeat(before, f, this.shown) : null;
    if (beat) void this.teach(beat);
  }

  /**
   * A stop of the tutorial: the fight holds still, the screen goes dark but for what he talks
   * about (the fish, the whirlpool, the bar, the hearts), and he explains it; then on from there.
   */
  private async teach(beat: TutorialBeat): Promise<void> {
    this.teaching = true;
    this.shown.push(beat);
    document.body.dataset.lezione = beat;
    logEvent('deep', `lesson ${beat}`);
    const f = this.fight;
    if (beat === 'loop') await this.lesson('loop', this.ui.bar);
    else if (beat === 'whirl') {
      const w = [...f.hazards].reverse().find((z) => z.kind === 'whirl');
      await this.lesson('whirl', w ? { x: w.x, y: w.y, r: w.r + 6 } : null);
      await this.lesson('hearts', this.ui.hearts);
    } else await this.lesson(beat, { x: f.fish.x, y: f.fish.y, r: 24 });
    delete document.body.dataset.lezione;
    // the keys and the touches that went to him are not a move in the fight (B would let it go)
    input.consumeA();
    input.consumeB();
    this.pointer.down = false;
    this.teaching = false;
  }

  /** his lines, with a light on `focus`: a meter (grown for a moment) or a point of the water */
  private async lesson(stop: TutorialBeat | 'hearts', focus: HTMLElement | { x: number; y: number; r: number } | null): Promise<void> {
    const { hud, modals } = services();
    const { lines, portrait } = lessonLines(stop);
    const spot = focus ? this.spot(hud, focus) : null;
    const said = think(hud, modals, lines, portrait);
    // think() has just put its veil in the hud: the light is a hole in it
    const veil = hud.lastElementChild as HTMLElement | null;
    if (spot && veil?.classList.contains('veil-thought')) {
      veil.style.setProperty('background', spot, 'important');
      // what he talks about is low on the water: his words go up, not over it
      if (!(focus instanceof HTMLElement) && focus && focus.y > H * 0.45) veil.classList.add('veil-top');
    }
    if (focus instanceof HTMLElement) focus.classList.add('tut-zoom');
    await said;
    if (focus instanceof HTMLElement) focus.classList.remove('tut-zoom');
  }

  /** the veil's background: dark, with a gold-edged hole round `focus` (a meter as it will be once grown) */
  private spot(hud: HTMLElement, focus: HTMLElement | { x: number; y: number; r: number }): string {
    let x: number;
    let y: number;
    let rx: number;
    let ry: number;
    if (focus instanceof HTMLElement) {
      const a = hud.getBoundingClientRect();
      const b = focus.getBoundingClientRect();
      // it grows from its top right corner (.tut-zoom): leftwards and down, never off the screen
      x = b.right - a.left - (b.width * ZOOM) / 2;
      y = b.top - a.top + (b.height * ZOOM) / 2;
      rx = (b.width * ZOOM) / 2 / 0.8;
      ry = (b.height * ZOOM) / 2 / 0.7;
    } else {
      const k = hud.clientWidth / W;
      x = focus.x * k;
      y = focus.y * k;
      rx = ry = focus.r * k;
    }
    const dark = 'rgba(24, 20, 37, 0.72)';
    return `radial-gradient(ellipse ${rx}px ${ry}px at ${x}px ${y}px, transparent 0 94%, rgba(255, 216, 74, 0.9) 94% 100%, ${dark} 100%)`;
  }

  /** a loop that counts, a broken line, the legendary raging */
  private happened(kind: 'loop' | 'snap' | 'rage'): void {
    const f = this.fight;
    if (kind === 'loop') {
      sfx.move();
      this.flash(f.last?.poly, LINE.good);
      this.ripple(f.fish, LINE.good);
    } else if (kind === 'snap') {
      sfx.cancel();
      this.ripple(f.fish, 0xfff6e3);
      this.pop(this.ui.hearts);
      this.pop(this.ui.bar);
      if (!this.calm) this.cameras.main.shake(SHAKE_MS, new Phaser.Math.Vector2(1.5 / W, 1.5 / H));
    } else {
      sfx.splash();
      this.say('Si infuria!', 1100);
      if (!this.calm) this.cameras.main.shake(SHAKE_MS, new Phaser.Math.Vector2(1.5 / W, 1.5 / H));
    }
  }

  private pop(el: HTMLElement): void {
    if (this.calm) return;
    el.classList.remove('pop');
    void el.offsetWidth;
    el.classList.add('pop');
  }

  /** the loop just closed, outlined for a moment */
  private flash(poly: readonly Point[] | undefined, color: number): void {
    if (!poly?.length) return;
    const g = this.flashG;
    g.clear();
    for (let i = 0; i < poly.length; i++) this.pixelLine(g, poly[i]!, poly[(i + 1) % poly.length]!, color, 1, 1);
    g.setAlpha(1);
    this.tweens.killTweensOf(g);
    this.tweens.add({ targets: g, alpha: 0, duration: 400, delay: 120 });
  }

  /** a ring that opens on the water */
  private ripple(p: Point, color: number): void {
    const r = this.add.ellipse(Math.round(p.x), Math.round(p.y), 10, 5).setStrokeStyle(1, color, 0.9).setDepth(2);
    this.tweens.add({ targets: r, scaleX: 2.6, scaleY: 2.6, alpha: 0, duration: 450, onComplete: () => r.destroy() });
  }

  /** a line of whole pixels from a to b (no antialiasing), `size` px thick */
  private pixelLine(g: Phaser.GameObjects.Graphics, a: Point, b: Point, color: number, alpha: number, size: number): void {
    g.fillStyle(color, alpha);
    const x0 = Math.round(a.x);
    const y0 = Math.round(a.y);
    const n = Math.max(Math.abs(Math.round(b.x) - x0), Math.abs(Math.round(b.y) - y0), 1);
    const o = Math.floor(size / 2);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(x0 + ((b.x - a.x) * i) / n);
      const y = Math.round(y0 + ((b.y - a.y) * i) / n);
      g.fillRect(x - o, y - o, size, size);
    }
  }

  /** a circle of whole pixels, `from`-`to` of a turn (dashed when `dash` > 0) */
  private pixelArc(g: Phaser.GameObjects.Graphics, c: Point, r: number, from: number, to: number, color: number, alpha: number, dash = 0): void {
    g.fillStyle(color, alpha);
    const n = Math.max(8, Math.round(r * 2 * Math.PI * (to - from)));
    for (let i = 0; i <= n; i++) {
      if (dash && Math.floor(i / dash) % 2) continue;
      const a = (from + ((to - from) * i) / n) * Math.PI * 2;
      g.fillRect(Math.round(c.x + Math.cos(a) * r), Math.round(c.y + Math.sin(a) * r), 1, 1);
    }
  }

  /** Everything that follows the fight: hazards, the shadow, the line, the tip, the meters, the hint. */
  private render(): void {
    const f = this.fight;
    const b = document.body.dataset;
    b.lenza = f.outcome ? 'done' : f.fish.phase;
    b.pesce = `${Math.round(f.fish.x)},${Math.round(f.fish.y)}`;
    b.punta = `${Math.round(this.keyTip.x)},${Math.round(this.keyTip.y)}`;
    b.barra = String(Math.round(f.bar * 100));
    b.cuori = String(f.hearts);
    // for the pilot: what is on the water, `kind:x,y,r,warn` (a wave: x or y is where it is)
    b.pericoli = f.hazards.map((z) => `${z.kind}:${Math.round(z.x)},${Math.round(z.y)},${z.r},${z.warn > 0 ? 1 : 0}`).join(' ');
    b.furia = f.raging ? '1' : '0';
    this.drawHazards(f.hazards);
    this.drawFish();
    // the line: each stretch fainter as it gets older, gone after FADE_MS
    const g = this.lineG;
    g.clear();
    const safe = f.t < f.safeUntil;
    for (let i = 1; i < f.line.length; i++) {
      const a = f.line[i - 1]!;
      const c = f.line[i]!;
      const life = Math.max(0, 1 - (f.t - a.at) / FADE_MS);
      this.pixelLine(g, a, c, OUTLINE, 0.5 * life, 3);
      this.pixelLine(g, a, c, LINE.glow, 0.5 * life, 2);
      this.pixelLine(g, a, c, LINE.core, (safe ? 0.5 : 1) * life, 1);
    }
    // the tip, when it is moved with the D-pad (with a finger, the finger is the tip)
    this.tipG.clear();
    if (this.keys && !f.outcome) {
      const x = Math.round(this.keyTip.x);
      const y = Math.round(this.keyTip.y);
      this.tipG.fillStyle(OUTLINE, 0.8).fillRect(x - 2, y - 2, 5, 5);
      this.tipG.fillStyle(input.aHeld ? LINE.core : 0x9aa7b8, 1).fillRect(x - 1, y - 1, 3, 3);
    }
    // the meters: how tired it is (the bar), and the hearts
    this.ui.fill.style.width = `${Math.round(f.bar * 100)}%`;
    this.ui.fill.className = `line-fill${f.raging ? ' rage' : ''}`;
    this.ui.hearts.replaceChildren(
      h('span', 'chase-label', 'cuori'),
      ...Array.from({ length: f.maxHearts }, (_, i) => h('span', `chase-heart${i < f.hearts ? ' on' : ''}`, i < f.hearts ? '♥' : '♡')),
    );
    const hz = LINE_LOOP[this.req.kind].hazards;
    const hint = !hz ? HINT : hz.whirls < 1 ? HINT_BOSS : HINT_WHIRLS;
    this.ui.hint.textContent = f.outcome ? '' : `${hint} · ${castsLine(store.state, now())}`;
    this.ui.hint.className = `line-hint${f.raging ? ' rage' : ''}`;
  }

  /**
   * The hazards (the rare one's whirlpools, the legendary's whirlpools and waves). Shown first in amber (a dashed ring where a whirlpool will open,
   * foam blinking on the edge a wave will come from), then biting: a whirlpool of turning teal
   * and foam arcs, a wave as a band of foam across the whole water.
   */
  private drawHazards(hazards: readonly Hazard[]): void {
    const g = this.hazardG;
    g.clear();
    const clock = this.time.now;
    const blink = Math.floor(clock / 150) % 2 === 0;
    for (const z of hazards) {
      if (z.kind === 'whirl') {
        if (z.warn > 0) {
          this.pixelArc(g, z, z.r, 0, 1, HAZARD.warn, blink ? 0.9 : 0.5, 3);
          continue;
        }
        g.fillStyle(HAZARD.teal, 0.35).fillCircle(Math.round(z.x), Math.round(z.y), z.r);
        const turn = this.calm ? 0 : clock / 900;
        for (let k = 0; k < 3; k++) this.pixelArc(g, z, z.r - k * 4, turn + k * 0.2, turn + k * 0.2 + 0.6, k ? HAZARD.foam : HAZARD.teal, 0.85);
        this.pixelArc(g, z, z.r, 0, 1, HAZARD.foam, 0.6, 2);
        continue;
      }
      const across = z.vx !== 0;
      if (z.warn > 0) {
        // the foam on the edge it will come from, blinking
        if (!blink) continue;
        g.fillStyle(HAZARD.warn, 0.9);
        const at = across ? Math.round(Math.max(FIELD.left, Math.min(FIELD.right, z.x))) : Math.round(Math.max(FIELD.top, Math.min(FIELD.bottom, z.y)));
        for (let k = across ? FIELD.top : FIELD.left; k <= (across ? FIELD.bottom : FIELD.right); k += 4) {
          if (across) g.fillRect(at - 1, k, 2, 2);
          else g.fillRect(k, at - 1, 2, 2);
        }
        continue;
      }
      // the wave: a band of water lighter than the rest, its crest in foam
      const c = Math.round(across ? z.x : z.y);
      const lo = across ? FIELD.top - 12 : FIELD.left - 12;
      const hi = across ? FIELD.bottom + 12 : FIELD.right + 12;
      g.fillStyle(HAZARD.teal, 0.5);
      if (across) g.fillRect(c - z.r, lo, z.r * 2, hi - lo);
      else g.fillRect(lo, c - z.r, hi - lo, z.r * 2);
      g.fillStyle(HAZARD.foam, 0.9);
      const crest = c + Math.sign(across ? z.vx : z.vy) * z.r;
      for (let k = lo; k <= hi; k++) {
        const wob = this.calm ? 0 : Math.round(Math.sin((k + clock / 60) / 3));
        if (across) g.fillRect(crest + wob, k, 1, 1);
        else g.fillRect(k, crest + wob, 1, 1);
      }
    }
  }

  /**
   * The fish's shadow, pixel by pixel along its heading: a body thickest behind the head and a
   * forked tail. In the tell the tail flicks and ripples open in the rarity colour; in the
   * bubbles it fades with bubbles rising; under water it is not there.
   */
  private drawFish(): void {
    const f = this.fight.fish;
    const g = this.fishG;
    g.clear();
    if (f.phase === 'under') return;
    const [len, thick] = SHADOW[this.req.kind];
    const clock = this.time.now;
    const telling = f.phase === 'tell';
    const diving = f.phase === 'bubbles';
    const flick = telling ? (Math.floor(clock / 60) % 2 ? 1.5 : -1.5) : this.calm ? 0 : Math.sin(clock / 120) * 0.6;
    const ruff = this.req.kind === 'comune' ? 0xbfe6f2 : RARITY[this.req.kind];
    if (telling && clock - this.lastRipple > 160) {
      this.lastRipple = clock;
      this.ripple(f, ruff);
    }
    const cos = Math.cos(f.heading);
    const sin = Math.sin(f.heading);
    const half = Math.ceil(len / 2) + 2;
    const cx = Math.round(f.x);
    const cy = Math.round(f.y);
    const inBody = (u: number, v: number) => {
      // u along the fish (head at +len/2), v across it; the tail sways with `flick`
      const k = (u + len / 2) / len;
      if (k < 0 || k > 1) return false;
      if (k < 0.22) {
        const fork = (0.22 - k) / 0.22;
        const vv = v - flick * fork * 2;
        return Math.abs(vv) <= (thick / 2) * (0.35 + fork * 0.9) && !(fork > 0.5 && Math.abs(vv) < (thick / 2) * (fork - 0.4));
      }
      return Math.abs(v) <= (thick / 2) * Math.pow(Math.sin(Math.PI * Math.min(1, (k - 0.1) / 0.95)), 0.55);
    };
    const fade = diving ? Math.max(0.2, f.left / LINE_LOOP[this.req.kind].dive!.bubbles) : 1;
    const edge: [number, number][] = [];
    g.fillStyle(SHADOW_COLOR, 0.7 * fade);
    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const u = dx * cos + dy * sin;
        const v = -dx * sin + dy * cos;
        if (inBody(u, v)) {
          g.fillRect(cx + dx, cy + dy, 1, 1);
          if (!inBody(u + cos, v - sin) || !inBody(u - cos, v + sin) || !inBody(u + sin, v + cos) || !inBody(u - sin, v - cos)) edge.push([dx, dy]);
        }
      }
    }
    // the water ruffled round its edge, in the rarity colour when it is not a common one; red-gold raging
    g.fillStyle(this.fight.raging ? 0xff7a3a : ruff, (telling ? 0.9 : 0.55) * fade);
    for (const [dx, dy] of edge) g.fillRect(cx + dx, cy + dy, 1, 1);
    if (diving) {
      // bubbles rising from it: about to go under
      g.fillStyle(HAZARD.foam, 0.9);
      for (let k = 0; k < 5; k++) {
        const t = ((clock / 400 + k * 0.37) % 1 + 1) % 1;
        const bx = cx + Math.round(Math.sin(k * 2.1 + clock / 200) * (len / 2));
        const by = cy - Math.round(t * 10) + 3;
        g.fillRect(bx, by, k % 2 ? 1 : 2, k % 2 ? 1 : 2);
      }
    }
  }

  private end(outcome: LineResult['outcome']): void {
    this.over = true;
    const f = this.fight;
    const c = f.counts;
    const result: LineResult = { outcome, ms: Math.round(f.t), loops: c.loops, snaps: c.snaps, dashes: c.dashes, dives: c.dives, hazards: c.hazards };
    document.body.dataset.lenza = 'done';
    this.lineG.clear();
    this.tipG.clear();
    const landed = outcome === 'landed';
    if (landed) {
      (this.req.kind === 'raro' || this.req.kind === 'leggendario' ? sfx.perfect : sfx.confirm)();
      this.ripple(f.fish, RARITY[this.req.kind]);
    } else if (outcome === 'escaped') {
      sfx.splash();
      this.tweens.add({ targets: this.fishG, alpha: 0, duration: 700 });
    }
    this.ui.banner.textContent = landed ? 'Preso!' : outcome === 'escaped' ? 'È scappato…' : 'Lasciato andare';
    this.ui.banner.className = `chase-banner show${landed ? ' win' : ''}`;
    this.render();
    this.ui.hint.textContent = '';
    this.time.delayedCall(1100, () => (this.req.bench ? this.showNumbers(result) : this.leave(result)));
  }

  /** the test bench: the numbers of this fight; A again (another seed), B out */
  private showNumbers(r: LineResult): void {
    const again = h('button', 'picker-ok', 'Di nuovo (A)');
    const out = h('button', 'picker-ok ghost', 'Esci (B)');
    const rows: [string, string][] = [
      ['Com’è finita', r.outcome === 'landed' ? 'preso' : r.outcome === 'escaped' ? 'scappato' : 'lasciato andare'],
      ['Durata', `${(r.ms / 1000).toFixed(1)} s`],
      ['Giri', String(r.loops)],
      ['Lenze spezzate', String(r.snaps)],
      ['Scatti', String(r.dashes)],
      ['Tuffi', String(r.dives)],
      ['Vortici e onde', String(r.hazards)],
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

  private leave(r: LineResult): void {
    this.benchKeys = null;
    const done = this.req.onDone;
    this.scene.stop();
    done(r);
  }
}
