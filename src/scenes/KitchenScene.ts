import * as Phaser from 'phaser';
import { type Loop } from '../audio/samples';
import { sfx, sfxLoop } from '../audio/sfx';
import { INGREDIENTS } from '../content/cookbook';
import { GAME_HEIGHT as H, GAME_WIDTH as W } from '../config';
import {
  cutAccuracy,
  dishStars,
  garnishAccuracy,
  medalFor,
  stageSprite,
  rollAccuracy,
  seasonAccuracy,
  timingAccuracy,
  zoneAccuracy,
  heatAccuracy,
  pickAccuracy,
  pourAccuracy,
  starsFor,
  stirAccuracy,
  type Recipe,
  type Step,
} from '../core/cooking';
import { shuffle } from '../core/exam';
import { spriteKey, type SpriteGroup } from '../art/sprites';
import { input, type Dir } from '../input/input';
import { h } from '../ui/modal';
import { sparkleBurst } from '../ui/juice';

/**
 * The cooking minigame, full screen over the paused house. Each recipe step is a tiny symbolic
 * action, playable with the finger or with the pad:
 *   pick  — tap the right ingredients (◀ ▶ + A)          → they fly into the bowl
 *   cut   — swipe down on the dashed lines (A when the knife is over one)
 *   stir  — draw circles around the pot (▲ ▶ ▼ ◀ in order)
 *   pour  — hold the finger / A, let go at the mark
 *   heat  — tap to keep the flame in the green zone
 * Texts (title, hint, stars) are DOM over the canvas, like the rest of the UI.
 */
export interface KitchenData {
  readonly recipe: Recipe;
  readonly onDone: (stepStars: number[] | null) => void;
}

const BG_WALL = 0xf4eddf;
const COUNTER = 0xb8703c;
const COUNTER_DARK = 0x94532f;
const FOOD_RAW = 0xd9c7a0;

type Runner = { update(dt: number): void; destroy(): void };

/** a phone or tablet (finger), not a mouse and keyboard */
const TOUCH = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;
/** What each poured ingredient looks like in the pot and in the stream (water is the default). */
const LIQUID: Readonly<Record<string, number>> = {
  water: 0x9bc0ea,
  oil: 0xe3ae3d,
  soySauce: 0x4a2c33,
  broth: 0xe2b86a,
  passata: 0xc23a2a,
  milk: 0xf4efe4,
  cream: 0xf7f0dc,
};
/** draining pasta: cloudy, starchy water, not the clear water from the jug */
const PASTA_WATER = 0xd9e3e0;
/** At the start of a step, presses are ignored for this long. */
const GRACE_MS = 300;

/** The plate being built: big in the middle when she works on it, small aside otherwise. */
const PLATE_AT = { x: W / 2, y: 104, scale: 2.4 };
const PLATE_ASIDE = { x: 34, y: 70, scale: 1 };
/** Where the food is, inside a 40 px plate sprite (local px): toppings land in this ellipse. */
const FOOD = { x: 0, y: -1, rx: 14, ry: 9 };
/** Gestures that happen on the plate once there is one (the rest happen at the stove/board). */
const ON_PLATE = new Set<Step['kind']>(['garnish', 'season', 'grate', 'pour']);
/** Seasonings that fall as little pieces (leaves) rather than grains. */
const LEAFY = new Set(['basil', 'parsley', 'springOnion']);
/** a times b, per channel (for colouring a batter like a tint would) */
function multiply(a: number, b: number): number {
  const ch = (sh: number) => Math.round((((a >> sh) & 255) * ((b >> sh) & 255)) / 255) << sh;
  return ch(16) | ch(8) | ch(0);
}

export class KitchenScene extends Phaser.Scene {
  private recipe!: Recipe;
  private onDone!: KitchenData['onDone'];
  private stepIndex = 0;
  private stars: number[] = [];
  private runner: Runner | null = null;
  private layer: Phaser.GameObjects.GameObject[] = [];
  private ui!: { root: HTMLElement; title: HTMLElement; dots: HTMLElement; tip: HTMLElement; feedback: HTMLElement };
  private exitArmedUntil = 0;
  private finished = false;
  /** the dish being built, from the moment it is plated: stays across steps */
  private plate: Phaser.GameObjects.Container | null = null;
  private plateImg: Phaser.GameObjects.Image | null = null;
  /** the counter: what is ready and waiting (cut, drained, grated), in little bowls */
  private bench: { id: string; slot: Phaser.GameObjects.Image; item: Phaser.GameObjects.Image }[] = [];

  constructor() {
    super('Kitchen');
  }

  init(data: KitchenData): void {
    this.recipe = data.recipe;
    this.onDone = data.onDone;
    this.stepIndex = 0;
    this.stars = [];
    this.finished = false;
    this.runner = null;
    this.layer = [];
    this.listeners = [];
    this.plate = null;
    this.plateImg = null;
    this.bench = [];
  }

  create(): void {
    // backsplash tiles and wooden counter
    const g = this.add.graphics();
    g.fillStyle(BG_WALL).fillRect(0, 0, W, 40);
    g.lineStyle(1, 0xe2d8c6);
    for (let x = 0; x < W; x += 16) g.lineBetween(x + 0.5, 0, x + 0.5, 40);
    for (let y = 0; y < 40; y += 16) g.lineBetween(0, y + 0.5, W, y + 0.5);
    g.fillStyle(COUNTER_DARK).fillRect(0, 40, W, 4);
    g.fillStyle(COUNTER).fillRect(0, 44, W, H - 44);
    g.fillStyle(COUNTER_DARK);
    for (let y = 52; y < H; y += 12) g.fillRect(0, y, W, 1);
    for (let i = 0; i < 40; i++) g.fillRect((i * 53) % W, 44 + ((i * 37) % (H - 44)), 3, 1);

    // DOM texts
    const title = h('div', 'cook-title', this.recipe.title);
    const dots = h('div', 'cook-dots');
    const tip = h('div', 'cook-tip');
    const feedback = h('div', 'cook-feedback');
    const root = h('div', 'cook-hud', undefined, [h('div', 'cook-top', undefined, [title, dots]), tip, feedback]);
    document.getElementById('hud')?.append(root);
    document.getElementById('app')?.classList.add('cooking');
    this.ui = { root, title, dots, tip, feedback };
    this.renderDots();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.runner?.destroy();
      this.clearLayer();
      this.plate?.destroy();
      for (const b of this.bench) {
        b.slot.destroy();
        b.item.destroy();
      }
      root.remove();
      document.getElementById('app')?.classList.remove('cooking');
    });
    // drain stale presses from the house
    input.consumeA();
    input.consumeB();
    input.consumeDirPress();
    this.startStep();
  }

  override update(_t: number, dtMs: number): void {
    input.consumePhone();
    if (input.consumeB() && !this.finished) {
      // B twice to leave without cooking
      if (performance.now() < this.exitArmedUntil) return this.leave(null);
      this.exitArmedUntil = performance.now() + 2000;
      this.flash('Premi di nuovo B per smettere di cucinare', 'note');
      return;
    }
    // the first moments of a step ignore presses: the last tap of the previous step must not
    // land here (and, say, take the guanciale off the heat while still raw)
    if (performance.now() - this.stepStartedAt < GRACE_MS) {
      input.consumeA();
      input.consumeDirPress();
      return;
    }
    this.runner?.update(dtMs);
  }

  // ---- flow ----------------------------------------------------------------------------

  private renderDots(): void {
    this.ui.dots.replaceChildren(
      ...this.recipe.steps.map((_, i) => {
        const s = this.stars[i];
        return h('span', `cook-dot${i === this.stepIndex ? ' current' : ''}${s ? ' done' : ''}`, s ? '★'.repeat(s) : String(i + 1));
      }),
    );
  }

  private startStep(): void {
    const step = this.recipe.steps[this.stepIndex];
    this.renderDots();
    if (!step) return this.serve();
    this.clearLayer();
    if (this.plate) this.focusPlate(this.onPlate(step));
    this.stepStartedAt = performance.now();
    this.ui.tip.dataset.kind = step.kind;
    this.runner = this.makeRunner(step, (accuracy) => this.stepDone(accuracy));
  }

  private stepDone(accuracy: number): void {
    const s = starsFor(accuracy);
    this.stars.push(s);
    this.runner?.destroy();
    this.runner = null;
    if (s === 3) {
      sfx.perfect();
      this.cameras.main.shake(140, 0.006);
      sparkleBurst(this.ui.feedback, 12);
    } else sfx.confirm();
    this.flash(`${s === 3 ? 'Perfetto!' : s === 2 ? 'Bene!' : 'Ok!'} ${'★'.repeat(s)}${'☆'.repeat(3 - s)}`, s === 3 ? 'great' : 'ok');
    const step = this.recipe.steps[this.stepIndex];
    const extra = step ? this.afterStep(step) : 0;
    this.stepIndex++;
    this.renderDots();
    this.time.delayedCall(1000 + extra, () => this.startStep());
  }

  private serve(): void {
    this.finished = true;
    this.clearLayer();
    const dish = dishStars(this.stars);
    const shadow = this.keep(this.add.graphics());
    shadow.fillStyle(0x000000, 0.14).fillEllipse(W / 2 + 2, 124, 84, 22);
    if (this.plate) {
      // her dish, as she built it: toppings where she put them
      this.tweens.add({ targets: this.plate, x: W / 2, y: 92, scale: { from: 1.7, to: 2 }, duration: 300, ease: 'Back.easeOut' });
    } else {
      const key = spriteKey('dishes', this.recipe.id);
      const plated = this.keep(this.add.image(W / 2, 100, this.textures.exists(key) ? key : 'cook:plate').setScale(2));
      this.tweens.add({ targets: plated, scale: { from: 1.6, to: 2 }, duration: 260, ease: 'Back.easeOut' });
    }
    for (let i = 0; i < 3; i++) {
      const st = this.keep(this.add.image(W / 2 - 22 + i * 22, 146, i < dish ? 'cook:starOn' : 'cook:starOff').setScale(2).setAlpha(0));
      this.tweens.add({ targets: st, alpha: 1, scale: { from: 3.2, to: 2 }, delay: 300 + i * 250, duration: 220, onStart: () => i < dish && sfx.coin() });
    }
    const medal = medalFor(this.stars);
    const medalText = medal === 'oro' ? '🥇 Medaglia d\'oro!' : medal === 'argento' ? '🥈 Medaglia d\'argento!' : '🥉 Medaglia di bronzo';
    this.say(`${medalText} Buon appetito! Tocca per continuare`, `${medalText} Buon appetito! A per continuare`);
    if (medal === 'oro') this.time.delayedCall(1100, () => sparkleBurst(this.ui.tip, 16));
    sfx.medal();
    this.runner = {
      update: () => {
        if (input.consumeA()) this.leave(this.stars);
      },
      destroy: () => undefined,
    };
    this.listen('pointerdown', () => this.time.delayedCall(10, () => this.leave(this.stars)));
  }

  // ---- the dish that builds up ------------------------------------------------------------

  private stageKey(stage: string): string {
    const [group, name] = stageSprite(this.recipe.id, stage);
    return spriteKey(group as SpriteGroup, name);
  }

  /** A topping: the little piece if there is one, else the whole ingredient, smaller. */
  private pieceKey(id: string): string {
    const k = spriteKey('pieces', id);
    return this.textures.exists(k) ? k : `cook:ing:${id}`;
  }

  private pieceScale(id: string): number {
    return this.textures.exists(spriteKey('pieces', id)) ? 0.85 : 0.32;
  }

  private onPlate(step: Step): boolean {
    return this.plate !== null && (ON_PLATE.has(step.kind) || (step.kind === 'brown' && step.bake === true));
  }

  private focusPlate(on: boolean): void {
    if (!this.plate) return;
    const t = on ? PLATE_AT : PLATE_ASIDE;
    this.tweens.add({ targets: this.plate, x: t.x, y: t.y, scale: t.scale, duration: 280, ease: 'Quad.easeInOut' });
  }

  /** world point -> plate-local point */
  private toPlate(x: number, y: number): { x: number; y: number } {
    const p = this.plate as Phaser.GameObjects.Container;
    return { x: (x - p.x) / p.scale, y: (y - p.y) / p.scale };
  }

  private inFood(l: { x: number; y: number }): boolean {
    return ((l.x - FOOD.x) / FOOD.rx) ** 2 + ((l.y - FOOD.y) / FOOD.ry) ** 2 <= 1;
  }

  private randomFoodPoint(): { x: number; y: number } {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.9;
    return { x: FOOD.x + Math.cos(a) * r * FOOD.rx, y: FOOD.y + Math.sin(a) * r * FOOD.ry };
  }

  private addTopping(id: string, l: { x: number; y: number }): Phaser.GameObjects.Image {
    const sc = this.pieceScale(id);
    const img = this.add.image(Math.round(l.x), Math.round(l.y), this.pieceKey(id)).setScale(sc).setAngle(Math.random() < 0.5 ? 0 : 90);
    (this.plate as Phaser.GameObjects.Container).add(img);
    this.tweens.add({ targets: img, scale: { from: sc * 1.7, to: sc }, duration: 170, ease: 'Quad.easeOut' });
    return img;
  }

  /** Ingredients that a later step will put on top: they wait on the counter until then. */
  private laterToppings(): Set<string> {
    const out = new Set<string>();
    for (const st of this.recipe.steps.slice(this.stepIndex + 1)) if (st.kind === 'garnish') for (const i of st.ingredients) out.add(i);
    return out;
  }

  private benchAdd(id: string): void {
    if (this.bench.length >= 5) return;
    const { x, y } = this.benchSlot(this.bench.length);
    const slot = this.add.image(x, y + 3, 'ui:ramekin').setScale(0.3);
    const itemScale = this.textures.exists(spriteKey('pieces', id)) ? 1 : 0.4;
    const item = this.add.image(x, y - 1, this.pieceKey(id)).setScale(0.1);
    this.tweens.add({ targets: slot, scale: 1.3, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: item, scale: itemScale, duration: 220, delay: 60, ease: 'Back.easeOut' });
    this.bench.push({ id, slot, item });
  }

  private benchSlot(i: number): { x: number; y: number } {
    return { x: W - 16, y: 60 + i * 22 };
  }

  /** What is on the counter goes into the pan / onto the plate (and leaves the counter). */
  private benchTake(which: (id: string) => boolean, to: { x: number; y: number }): void {
    const stay: typeof this.bench = [];
    for (const b of this.bench) {
      if (!which(b.id)) {
        stay.push(b);
        continue;
      }
      this.tweens.add({ targets: b.item, x: to.x, y: to.y, scale: 0.3, alpha: 0, duration: 420, ease: 'Quad.easeIn', onComplete: () => b.item.destroy() });
      this.tweens.add({ targets: b.slot, alpha: 0, duration: 300, onComplete: () => b.slot.destroy() });
    }
    this.bench = stay;
    stay.forEach((b, i) => {
      const { y } = this.benchSlot(i);
      this.tweens.add({ targets: b.slot, y: y + 3, duration: 250 });
      this.tweens.add({ targets: b.item, y: y - 1, duration: 250 });
    });
  }

  /** After a step: what it leaves on the counter, and the plate if the dish changes. Extra pause (ms). */
  private afterStep(step: Step): number {
    if (!this.onPlate(step)) {
      const out = step.kind === 'cut' ? step.ingredient : step.kind === 'drain' ? (step.ingredient ?? 'pasta') : step.kind === 'grate' ? step.ingredient : null;
      if (out) this.benchAdd(out);
    }
    if (!step.stage) return 0;
    const key = this.stageKey(step.stage);
    if (!this.plate) {
      this.platingMoment(key);
      return 500;
    }
    // the same dish, a step further (sauce on the pizza, out of the oven, cream on the cake)
    (this.plateImg as Phaser.GameObjects.Image).clearTint().setTexture(key);
    if (step.kind === 'brown' && step.bake) {
      // what was on top melts a little in the oven
      for (const o of this.plate.list) if (o !== this.plateImg && o instanceof Phaser.GameObjects.Image) o.setTint(0xfff1cf).setScale(o.scaleX * 1.1);
    }
    this.tweens.add({ targets: this.plate, scale: { from: this.plate.scale * 1.1, to: this.plate.scale }, duration: 220, ease: 'Back.easeOut' });
    sfx.sparkle();
    return 200;
  }

  /** The moment it lands on the plate: pot and pan go away, the dish drops in. */
  private platingMoment(key: string): void {
    this.clearLayer();
    const img = this.add.image(0, 0, key);
    const c = this.add.container(PLATE_AT.x, PLATE_AT.y - 34, [img]).setScale(PLATE_AT.scale).setAlpha(0);
    this.plate = c;
    this.plateImg = img;
    this.tweens.add({ targets: c, y: PLATE_AT.y, alpha: 1, duration: 340, ease: 'Back.easeOut' });
    sfx.whoosh();
    const later = this.laterToppings();
    this.benchTake((id) => !later.has(id), { x: PLATE_AT.x, y: PLATE_AT.y });
    this.flash('Impiattato!', 'great');
  }

  private leave(result: number[] | null): void {
    if (!this.scene.isActive()) return;
    const done = this.onDone;
    this.scene.stop();
    done(result);
  }

  /** One short line, for the device in hand: touch on the phone, keys on the computer. */
  private say(touch: string, keys: string): void {
    this.ui.tip.textContent = TOUCH ? touch : keys;
  }

  private flash(text: string, kind: 'great' | 'ok' | 'note'): void {
    const f = this.ui.feedback;
    f.textContent = text;
    f.className = `cook-feedback show ${kind}`;
    window.clearTimeout(Number(f.dataset.timer));
    f.dataset.timer = String(window.setTimeout(() => (f.className = 'cook-feedback'), 1100));
  }

  /** Kitchen loops (sizzle, boil, pour, drain) of the current step: stopped with the step. */
  private loops: Loop[] = [];
  private loop(...args: Parameters<typeof sfxLoop>): Loop {
    const l = sfxLoop(...args);
    this.loops.push(l);
    return l;
  }

  private keep<O extends Phaser.GameObjects.GameObject>(o: O): O {
    this.layer.push(o);
    return o;
  }

  private clearLayer(): void {
    for (const l of this.loops) l.stop();
    this.loops = [];
    for (const o of this.layer) o.destroy();
    this.layer = [];
    for (const [ev, fn] of this.listeners) this.input.off(ev, fn);
    this.listeners = [];
    for (const el of this.domLabels) el.remove();
    this.domLabels = [];
  }

  /** Captions in HTML over the canvas (crisp, same font as the UI), removed with the step. */
  private domLabels: HTMLElement[] = [];
  private ingredientLabel(x: number, y: number, text: string, width: number): HTMLElement {
    const el = h('div', 'cook-label', text);
    el.style.left = `${(x / W) * 100}%`;
    el.style.top = `${(y / H) * 100}%`;
    el.style.width = `${(width / W) * 100}%`;
    this.ui.root.append(el);
    this.domLabels.push(el);
    return el;
  }

  /** Pointer listeners of the current step (removed when the step ends). */
  private listeners: [string, (p: Phaser.Input.Pointer) => void][] = [];
  private listen(ev: string, fn: (p: Phaser.Input.Pointer) => void): void {
    const guarded = (p: Phaser.Input.Pointer) => {
      if (ev === 'pointerdown' && performance.now() - this.stepStartedAt < GRACE_MS) return;
      fn(p);
    };
    this.listeners.push([ev, guarded]);
    this.input.on(ev, guarded);
  }

  private stepStartedAt = 0;

  private makeRunner(step: Step, done: (accuracy: number) => void): Runner {
    switch (step.kind) {
      case 'pick':
        return this.pick(done);
      case 'cut':
        return this.cut(step.ingredient, step.cuts, done);
      case 'stir':
        return this.stir(step.turns, done);
      case 'pour':
        return this.pour(step.ingredient, step.target, done, this.plate !== null && !step.stage);
      case 'heat':
        return this.heat(step.seconds, done);
      case 'whisk':
        return this.stir(step.turns, done, {
          tip: TOUCH ? `${step.label ?? 'Sbatti'}: cerchi veloci col dito` : `${step.label ?? 'Sbatti'}: ▲ ▶ ▼ ◀ di corsa`,
          bowl: true,
          msPerTurn: 900,
          from: step.label ? Phaser.Display.Color.HexStringToColor(this.recipe.color).color : 0xf2d16b,
          to: step.label ? this.recipe.color : '#f7e7a8',
        });
      case 'brown':
        return this.brown(step.ingredient, step.label, done, step.bake === true);
      case 'cream':
        return this.cream(done);
      case 'grate':
        return this.grate(step.ingredient, step.strokes, done);
      case 'crack':
        return this.crack(step.eggs, done);
      case 'roll':
        return this.roll(done);
      case 'garnish':
        return this.garnish(step.ingredients, step.pieces, done);
      case 'drain':
        return this.drain(done, step.ingredient);
      case 'shape':
        return this.shape(step.count, step.label, done);
      case 'season':
        return this.season(step.ingredient, step.taps, done);
      case 'combine': {
        // what waits on the counter goes into the pan (except the toppings for later)
        const later = this.laterToppings();
        this.benchTake((id) => !later.has(id), { x: W / 2 + 10, y: 104 });
        return this.stir(step.turns, done, {
          tip: TOUCH ? `${step.label}: cerchi col dito` : `${step.label}: ▲ ▶ ▼ ◀ in ordine`,
          pan: true,
        });
      }
    }
  }

  // ---- pick: the right ingredients into the bowl ------------------------------------------

  private pick(done: (a: number) => void): Runner {
    const needed = new Set(this.recipe.ingredients);
    const others = shuffle(Object.keys(INGREDIENTS).filter((k) => !needed.has(k)), Math.random).slice(0, Math.max(2, 7 - needed.size));
    const shelf = shuffle([...needed, ...others], Math.random);
    const list = [...needed].map((i) => INGREDIENTS[i]?.name).join(', ');
    this.say(`Prendi: ${list}`, `Prendi (◀ ▶ e A): ${list}`);
    const bowl = this.keep(this.add.image(W / 2, 138, 'ui:bowl').setScale(2));
    const spacing = Math.min(36, (W - 24) / shelf.length);
    const x0 = W / 2 - ((shelf.length - 1) * spacing) / 2;
    const cursor = this.keep(this.add.rectangle(0, 0, 30, 30).setStrokeStyle(1, 0x2a1719).setFillStyle(0xfffaf0, 0.5));
    let sel = 0;
    let wrong = 0;
    let got = 0;
    let busy = false;
    const items = shelf.map((id, i) => {
      const img = this.keep(this.add.image(x0 + i * spacing, 72, `cook:ing:${id}`).setInteractive({ useHandCursor: true }));
      img.on('pointerdown', () => choose(i));
      // the name under each ingredient: no guessing what a 16-pixel drawing is
      const label = this.ingredientLabel(img.x, 88, INGREDIENTS[id]?.name ?? id, spacing - 1);
      return { id, img, label, taken: false };
    });
    const place = () => {
      const it = items[sel];
      if (it) cursor.setPosition(it.img.x, it.img.y).setVisible(!it.taken);
    };
    const move = (d: number) => {
      for (let k = 1; k <= items.length; k++) {
        const n = (sel + d * k + items.length * 2) % items.length;
        if (!items[n]?.taken) {
          sel = n;
          break;
        }
      }
      sfx.move();
      place();
    };
    const choose = (i: number) => {
      const it = items[i];
      if (!it || it.taken || busy) return;
      sel = i;
      place();
      if (needed.has(it.id)) {
        it.taken = true;
        got++;
        sfx.blip();
        busy = true;
        it.label.classList.add('gone');
        this.tweens.add({
          targets: it.img,
          x: bowl.x - 20 + got * 9,
          y: bowl.y - 4 + (got % 2) * 5,
          scale: 0.5,
          duration: 380,
          ease: 'Quad.easeIn',
          onComplete: () => {
            busy = false;
            if (got === needed.size) done(pickAccuracy(wrong));
            else move(1);
          },
        });
      } else {
        wrong++;
        sfx.cancel();
        this.tweens.add({ targets: it.img, x: it.img.x + 3, yoyo: true, repeat: 3, duration: 50 });
        it.img.setTint(0xd6705c);
        this.time.delayedCall(400, () => it.img.clearTint());
      }
    };
    place();
    return {
      update: () => {
        const d = input.consumeDirPress();
        if (d === 'left') move(-1);
        if (d === 'right') move(1);
        if (input.consumeA()) choose(sel);
      },
      destroy: () => undefined,
    };
  }

  // ---- cut: swipe on the dashed lines -------------------------------------------------------

  private cut(ingredient: string, cuts: number, done: (a: number) => void): Runner {
    const what = (INGREDIENTS[ingredient]?.name ?? '').toLowerCase();
    this.say(`Taglia ${what}: striscia giù sulle linee`, `Taglia ${what}: A quando il coltello è sulla linea`);
    const cx = W / 2;
    const cy = 108;
    this.keep(this.add.image(cx, cy + 4, 'cook:cuttingBoard').setScale(1.6));
    const food = this.keep(this.add.image(cx, cy, `cook:ing:${ingredient}`).setScale(2));
    const left = cx - 26;
    const span = 52;
    const lines = Array.from({ length: cuts }, (_, i) => Math.round(left + (span * (i + 1)) / (cuts + 1)));
    const cutAt: (number | null)[] = lines.map(() => null);
    const dashes = this.keep(this.add.graphics());
    const drawDashes = () => {
      dashes.clear();
      lines.forEach((x, i) => {
        if (cutAt[i] !== null) return;
        dashes.fillStyle(0x2a1719, 0.85);
        for (let y = cy - 30; y < cy + 30; y += 5) dashes.fillRect(x, y, 1, 3);
      });
    };
    drawDashes();
    const slices = this.keep(this.add.graphics());
    const knife = this.keep(this.add.image(left, cy - 40, 'cook:knife').setOrigin(0.5, 0));
    let t = 0;
    let chopping = false;
    const distances: number[] = [];
    const slice = (x: number) => {
      // nearest line still to cut
      let best = -1;
      for (let i = 0; i < lines.length; i++) if (cutAt[i] === null && (best < 0 || Math.abs((lines[i] as number) - x) < Math.abs((lines[best] as number) - x))) best = i;
      if (best < 0) return;
      cutAt[best] = x;
      distances.push(Math.abs((lines[best] as number) - x));
      sfx.chop();
      slices.fillStyle(COUNTER_DARK).fillRect(Math.round(x), cy - 30, 1, 60);
      slices.fillStyle(0xfffaf0, 0.6).fillRect(Math.round(x) + 1, cy - 30, 1, 60);
      this.tweens.add({ targets: food, scaleX: 2.08, yoyo: true, duration: 60 });
      drawDashes();
      if (cutAt.every((c) => c !== null)) this.time.delayedCall(250, () => done(cutAccuracy(distances)));
    };
    const chop = (x: number) => {
      if (chopping) return;
      chopping = true;
      knife.x = x;
      this.tweens.add({
        targets: knife,
        y: cy - 22,
        duration: 70,
        yoyo: true,
        onYoyo: () => slice(x),
        onComplete: () => (chopping = false),
      });
    };
    // touch: a downward swipe across the food cuts where the finger passed
    let start: { x: number; y: number } | null = null;
    this.listen('pointerdown', (p) => (start = { x: p.x, y: p.y }));
    this.listen('pointerup', (q) => {
      if (start && q.y - start.y > 14 && Math.abs(q.x - start.x) < 24) chop((start.x + q.x) / 2);
      start = null;
    });
    return {
      update: (dt) => {
        if (!chopping) {
          t += dt / 1000;
          knife.x = left + ((Math.sin(t * 1.9 - Math.PI / 2) + 1) / 2) * span;
        }
        if (input.consumeA()) chop(knife.x);
      },
      destroy: () => undefined,
    };
  }

  // ---- stir: circles around the pot ---------------------------------------------------------

  private stir(
    turns: number,
    done: (a: number) => void,
    opts: { tip?: string; bowl?: boolean; pan?: boolean; msPerTurn?: number; from?: number; to?: string } = {},
  ): Runner {
    if (opts.tip) this.ui.tip.textContent = opts.tip;
    else this.say('Mescola: fai dei cerchi col dito', 'Mescola: ▲ ▶ ▼ ◀ in ordine');
    const cx = W / 2;
    const cy = 104;
    if (opts.pan) this.keep(this.add.image(cx + 10, cy + 2, 'ui:pan').setScale(2.6));
    else if (opts.bowl) this.keep(this.add.image(cx, cy + 4, 'ui:bowl').setScale(2.6));
    else this.keep(this.add.image(cx, cy + 6, 'cook:pot').setScale(1.6));
    const food = this.keep(this.add.graphics());
    const spoon = this.keep(this.add.image(cx, cy, 'cook:spoon').setOrigin(0.5, 0.85));
    const bar = this.keep(this.add.graphics());
    const from = Phaser.Display.Color.IntegerToColor(opts.from ?? FOOD_RAW);
    const to = Phaser.Display.Color.HexStringToColor(opts.to ?? this.recipe.color);
    const goal = turns * Math.PI * 2;
    let angle = 0;
    let total = 0;
    let started = 0;
    let finished = false;
    const draw = () => {
      const k = Math.min(1, total / goal);
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, Math.round(k * 100));
      food.clear().fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillEllipse(cx, cy - 2, 78, 36);
      food.fillStyle(0xffffff, 0.18).fillEllipse(cx + Math.cos(angle) * 18, cy - 2 + Math.sin(angle) * 8, 18, 6);
      spoon.setPosition(cx + Math.cos(angle) * 26, cy - 2 + Math.sin(angle) * 11).setAngle(Math.cos(angle) * 18);
      bar.clear().fillStyle(0x2a1719).fillRect(cx - 41, 150, 82, 6).fillStyle(0xe2d8c6).fillRect(cx - 40, 151, 80, 4);
      bar.fillStyle(0x4f8a63).fillRect(cx - 40, 151, Math.round(80 * k), 4);
    };
    const add = (d: number) => {
      if (finished) return;
      if (!started) started = performance.now();
      total += Math.abs(d);
      angle += d;
      if (Math.floor((total - Math.abs(d)) / (Math.PI / 2)) !== Math.floor(total / (Math.PI / 2))) {
        if (opts.bowl) sfx.whisk();
        else sfx.stir();
      }
      draw();
      if (total >= goal) {
        finished = true;
        done(stirAccuracy(performance.now() - started, turns * (opts.msPerTurn ?? 1600)));
      }
    };
    let last: number | null = null;
    this.listen('pointermove', (p) => {
      if (!p.isDown) return;
      const a = Math.atan2((p.y - cy) * 2.2, p.x - cx);
      if (last !== null) {
        let d = a - last;
        if (d > Math.PI) d -= Math.PI * 2;
        if (d < -Math.PI) d += Math.PI * 2;
        if (Math.abs(d) < 1.2) add(d);
      }
      last = a;
    });
    this.listen('pointerup', () => (last = null));
    const order: Dir[] = ['up', 'right', 'down', 'left'];
    let next = 0;
    draw();
    return {
      update: () => {
        const d = input.consumeDirPress();
        if (!d) return;
        if (d === order[next]) {
          next = (next + 1) % 4;
          add(Math.PI / 2);
        } else if (d === order[(next + 3) % 4]) {
          // pressing the same one again: nothing
        } else sfx.cancel();
        input.consumeA();
      },
      destroy: () => undefined,
    };
  }

  // ---- pour: hold, let go at the mark -------------------------------------------------------

  private pour(ingredient: string, target: number, done: (a: number) => void, drizzle = false): Runner {
    const what = (INGREDIENTS[ingredient]?.name ?? '').toLowerCase();
    this.say(`Versa ${what}: tieni premuto, lascia sul segno`, `Versa ${what}: tieni A, lascia sul segno`);
    // on the plate (oil on pasta, sauce on the pizza, cream on the cake) or into the pot
    const plated = this.plate !== null;
    const cx = plated ? PLATE_AT.x - 12 : W / 2 - 16;
    const cy = plated ? PLATE_AT.y + 4 : 118;
    if (!plated) this.keep(this.add.image(cx, cy, 'cook:pot').setScale(1.4));
    const content = this.keep(this.add.graphics());
    const bottle = this.keep(this.add.image(cx + 30, plated ? 50 : 62, `cook:ing:${ingredient}`).setScale(1.5).setOrigin(0.5, 0.7));
    const stream = this.keep(this.add.graphics());
    const gauge = this.keep(this.add.graphics());
    const gx = W - 52;
    const gy = 56;
    const gh = 96;
    const liquid = LIQUID[ingredient] ?? 0x9bc0ea;
    let level = 0;
    let pouring = false;
    let poured = false;
    let ended = false;
    let pointerHeld = false;
    // a press carried over from the previous step (tapping the flame) must not start the pour
    let armed = !input.aHeld;
    // oil and sauces pour thicker than water: the same recording, slower and softer
    const flow = ingredient === 'water' ? this.loop('versare') : this.loop('versare', 0.75, ingredient === 'passata' ? 0.6 : 0.72);
    const draw = () => {
      gauge.clear().fillStyle(0x2a1719).fillRect(gx - 1, gy - 1, 16, gh + 2).fillStyle(0xfffaf0).fillRect(gx, gy, 14, gh);
      const ty = gy + gh * (1 - target);
      gauge.fillStyle(0x78ab80, 0.7).fillRect(gx, ty - 5, 14, 10);
      gauge.fillStyle(liquid).fillRect(gx + 2, gy + gh * (1 - level), 10, gh * level);
      gauge.fillStyle(0x2a1719).fillRect(gx - 4, ty, 22, 1);
      if (!plated) content.clear().fillStyle(liquid, 0.25 + level * 0.6).fillEllipse(cx, cy - 6, 30 + level * 40, 12 + level * 18);
      stream.clear();
      if (pouring) stream.fillStyle(liquid).fillRect(cx + 12, plated ? 60 : 72, 3, cy - (plated ? 66 : 78));
    };
    const finish = () => {
      if (ended) return;
      ended = true;
      pouring = false;
      flow.level(0);
      draw();
      if (drizzle && this.plate) {
        // oil (or sauce) on the dish: a glossy zigzag that stays
        const d = this.add.graphics();
        d.lineStyle(0.8, liquid, 0.8);
        const n = 3 + Math.round(level * 4);
        for (let i = 0; i < n; i++) d.lineBetween(-10 + (i * 20) / n, -6 + (i % 2) * 8, -10 + ((i + 1) * 20) / n, -6 + ((i + 1) % 2) * 8);
        this.plate.add(d);
      }
      this.tweens.add({ targets: bottle, angle: 0, duration: 200 });
      this.time.delayedCall(300, () => done(pourAccuracy(level, target)));
    };
    this.listen('pointerdown', () => (pointerHeld = true));
    this.listen('pointerup', () => (pointerHeld = false));
    draw();
    return {
      update: (dt) => {
        input.consumeA();
        if (ended) return;
        if (!armed) {
          armed = !input.aHeld;
          return;
        }
        const held = input.aHeld || pointerHeld;
        if (held && !pouring) {
          pouring = true;
          this.tweens.add({ targets: bottle, angle: -70, duration: 160 });
        }
        if (held) {
          level = Math.min(1, level + (dt / 1000) * 0.32);
          poured = true;
          flow.level(1);
          if (level >= 1) finish();
        } else if (pouring && poured && level >= 0.08) finish();
        else if (pouring) {
          // a stray tap: put the bottle back and wait for a real pour
          pouring = false;
          flow.level(0);
          this.tweens.add({ targets: bottle, angle: 0, duration: 160 });
        }
        draw();
      },
      destroy: () => undefined,
    };
  }

  // ---- heat: keep the flame in the green ----------------------------------------------------

  private heat(seconds: number, done: (a: number) => void): Runner {
    this.say('Cuoci: tocca per tenere il fuoco nel verde', 'Cuoci: A per tenere il fuoco nel verde');
    const cx = W / 2;
    const pot = this.keep(this.add.image(cx, 98, 'cook:pot').setScale(1.4));
    const food = this.keep(this.add.graphics());
    food.fillStyle(Phaser.Display.Color.HexStringToColor(this.recipe.color).color).fillEllipse(cx, 92, 62, 26);
    const foam = this.keep(this.add.graphics());
    const flames = [-22, -8, 8, 22].map((dx) => this.keep(this.add.image(cx + dx, 140, 'cook:flame0').setOrigin(0.5, 1)));
    const steam = this.keep(this.add.graphics());
    const gauge = this.keep(this.add.graphics());
    const gx = cx - 60;
    const gy = 156;
    let lo = 0.45;
    let hi = 0.72;
    let overflow = false;
    let v = 0.3;
    let elapsed = 0;
    let inZone = 0;
    let frame = 0;
    const total = seconds * 1000;
    const boil = this.loop('bollore');
    const bump = () => {
      v = Math.min(1, v + 0.11);
      sfx.blip();
    };
    this.listen('pointerdown', bump);
    return {
      update: (dt) => {
        if (elapsed >= total) return;
        if (input.consumeA()) bump();
        v = Math.max(0, v - (dt / 1000) * (0.22 + Math.sin(elapsed / 700) * 0.06));
        elapsed += dt;
        if (!overflow && elapsed >= total * 0.4) {
          // the twist: it's about to boil over, the right flame is now a low one
          overflow = true;
          lo = 0.15;
          hi = 0.4;
          this.flash('Trabocca! Abbassa il fuoco', 'note');
          this.say('Trabocca! Smetti di toccare, abbassa', 'Trabocca! Lascia A, abbassa');
          this.tweens.add({ targets: pot, x: cx + 2, yoyo: true, repeat: 5, duration: 45 });
        }
        foam.clear();
        if (overflow && v > hi) {
          const k = Math.min(1, (v - hi) / 0.3);
          foam.fillStyle(0xfffaf0, 0.95);
          for (let i = 0; i < 6; i++) foam.fillCircle(cx - 30 + i * 12, 84 - k * 6 + Math.sin(elapsed / 90 + i) * 2, 3 + k * 2);
          if (k > 0.5) foam.fillRect(cx + 30, 86, 3, 10 + k * 14);
        }
        if (v >= lo && v <= hi) inZone += dt;
        boil.level(overflow ? Math.min(1, 0.4 + v) : v < lo * 0.7 ? 0 : Math.min(1, v / hi));
        frame += dt;
        const key = Math.floor(frame / 140) % 2 ? 'cook:flame1' : 'cook:flame0';
        for (const f of flames) f.setTexture(key).setScale(0.6 + v * 0.9);
        gauge.clear().fillStyle(0x2a1719).fillRect(gx - 1, gy - 1, 122, 8).fillStyle(0xe2d8c6).fillRect(gx, gy, 120, 6);
        gauge.fillStyle(0x78ab80).fillRect(gx + 120 * lo, gy, 120 * (hi - lo), 6);
        gauge.fillStyle(0x2a1719).fillRect(gx + 120 * v - 1, gy - 3, 3, 12);
        gauge.fillStyle(0xd8924f).fillRect(gx, gy - 6, 120 * (elapsed / total), 2);
        steam.clear().fillStyle(0xffffff, 0.35);
        if (v >= lo) for (let i = 0; i < 3; i++) steam.fillCircle(cx - 16 + i * 16 + Math.sin(elapsed / 200 + i) * 3, 74 - ((elapsed / 12 + i * 20) % 26), 3);
        if (elapsed >= total) {
          boil.level(0);
          done(heatAccuracy(inZone, total));
        }
      },
      destroy: () => undefined,
    };
  }

  // ==== the new gestures ======================================================================

  /** A colour between two, for things that cook (raw -> golden -> burnt). */
  private mix(a: number, b: number, k: number): number {
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.IntegerToColor(a),
      Phaser.Display.Color.IntegerToColor(b),
      100,
      Math.round(Math.max(0, Math.min(1, k)) * 100),
    );
    return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
  }

  /** Horizontal gauge with a green zone and a marker (0..1). */
  private drawGauge(g: Phaser.GameObjects.Graphics, v: number, lo: number, hi: number, y = 152): void {
    const x = W / 2 - 60;
    g.clear().fillStyle(0x2a1719).fillRect(x - 1, y - 1, 122, 8).fillStyle(0xe2d8c6).fillRect(x, y, 120, 6);
    g.fillStyle(0x78ab80).fillRect(x + 120 * lo, y, 120 * (hi - lo), 6);
    g.fillStyle(0x2a1719).fillRect(Math.round(x + 120 * v) - 1, y - 3, 3, 12);
  }

  /** A press carried over from the previous step must not count (hold-type steps). */
  private freshHold(): () => boolean {
    let armed = !input.aHeld;
    return () => {
      if (!armed) armed = !input.aHeld;
      return armed;
    };
  }

  // ---- rosola a punto ---------------------------------------------------------------------

  private brown(ingredient: string, label: string, done: (a: number) => void, bake = false): Runner {
    this.say(`${label}: tocca per iniziare`, `${label}: A per iniziare`);
    const cx = W / 2;
    const cy = 104;
    // in the oven: the dish being built (on the plate) or a plain batter in its tin;
    // on the stove: the ingredient in the pan. Never the finished dish before it is finished.
    const onPlate = bake && this.plate !== null;
    if (!bake) this.keep(this.add.image(cx + 10, cy + 2, 'ui:pan').setScale(2.6));
    else if (!onPlate) this.keep(this.add.image(cx, cy + 2, 'ui:cakeTin').setScale(2.4));
    const flames = [-14, 0, 14].map((dx) => this.keep(this.add.image(cx + dx, cy + 40, 'cook:flame0').setScale(0.8)));
    const batter = bake && !onPlate ? this.keep(this.add.graphics()) : null;
    const piece = bake ? null : this.keep(this.add.image(cx - 2, cy - 4, `cook:ing:${ingredient}`).setScale(1.3));
    const BATTER = 0xf2d48a;
    const food = {
      setTint: (c: number) => {
        if (onPlate) this.plateImg?.setTint(c);
        else if (batter) batter.clear().fillStyle(multiply(BATTER, c)).fillEllipse(cx, cy - 2, 58, 30);
        else piece?.setTint(c);
      },
    };
    food.setTint(0xffffff);
    const sizzle = this.keep(this.add.graphics());
    const gauge = this.keep(this.add.graphics());
    const lo = 0.55;
    const hi = 0.75;
    let v = 0;
    let t = 0;
    let ended = false;
    // nothing cooks until she says go: she can read the line first
    let started = false;
    for (const f of flames) f.setAlpha(0.25);
    const sizzling = bake ? null : this.loop('sfrigolio');
    const begin = () => {
      started = true;
      for (const f of flames) f.setAlpha(1);
      sfx.move();
      this.say('Tocca quando è dorato, prima che bruci!', 'A quando è dorato, prima che bruci!');
    };
    const stop = () => {
      if (!started) return begin();
      if (ended) return;
      ended = true;
      sizzling?.level(0);
      if (bake) sfx.ding();
      if (v > hi + 0.1) this.flash('Bruciato…', 'note');
      done(zoneAccuracy(v, lo, hi));
    };
    this.listen('pointerdown', stop);
    return {
      update: (dt) => {
        if (ended) return;
        if (input.consumeA()) return stop();
        if (!started) return;
        t += dt;
        v = Math.min(1, v + (dt / 1000) * 0.16);
        food.setTint(v < lo ? this.mix(0xffffff, 0xffcf7a, v / lo) : v <= hi ? 0xffc35a : this.mix(0xffc35a, 0x3a2216, (v - hi) / (1 - hi)));
        for (const f of flames) f.setTexture(Math.floor(t / 120) % 2 ? 'cook:flame1' : 'cook:flame0');
        sizzle.clear();
        for (let i = 0; i < 6; i++) {
          sizzle.fillStyle(v > hi ? 0x8a8a8a : 0xfff6d0, 0.8).fillRect(cx - 18 + ((t / 7 + i * 37) % 36), cy - 14 - ((t / 9 + i * 13) % 14), 1, 1);
        }
        this.drawGauge(gauge, v, lo, hi);
        sizzling?.level(0.5 + v * 0.5);
        if (v >= 1) stop();
      },
      destroy: () => undefined,
    };
  }

  // ---- manteca fuori dal fuoco ------------------------------------------------------------

  private cream(done: (a: number) => void): Runner {
    this.say('Manteca: tocca per togliere la padella dal fuoco', 'Manteca: A per togliere la padella dal fuoco');
    const cx = W / 2;
    const cy = 104;
    const flames = [-14, 0, 14].map((dx) => this.keep(this.add.image(cx + dx, cy + 40, 'cook:flame0').setScale(0.8)));
    const pan = this.keep(this.add.image(cx + 10, cy + 2, 'ui:pan').setScale(2.6));
    const food = this.keep(this.add.graphics());
    const steam = this.keep(this.add.graphics());
    const gauge = this.keep(this.add.graphics());
    const base = Phaser.Display.Color.HexStringToColor(this.recipe.color).color;
    const lo = 0.3;
    const hi = 0.5;
    let temp = 1;
    let t = 0;
    let ended = false;
    const hiss = this.loop('sfrigolio', 0.6);
    hiss.level(1);
    let offHeat = false;
    const lift = () => {
      offHeat = true;
      for (const f of flames) f.setVisible(false);
      this.tweens.add({ targets: [pan, food, steam], y: '-=6', duration: 160, ease: 'Quad.easeOut' });
      sfx.move();
      this.say('Aggiungi le uova quando è tiepida: tocca!', 'Aggiungi le uova quando è tiepida: A!');
    };
    const stop = () => {
      if (!offHeat) return lift();
      if (ended) return;
      ended = true;
      hiss.level(0);
      food.fillStyle(temp > 0.65 ? 0xfff2b0 : 0xf2d16b).fillEllipse(cx - 2, cy - 6, 40, 14);
      if (temp > 0.65) this.flash('Frittata!', 'note');
      sfx.confirm();
      done(zoneAccuracy(temp, lo, hi));
    };
    this.listen('pointerdown', stop);
    food.fillStyle(base).fillEllipse(cx - 2, cy - 4, 52, 22);
    return {
      update: (dt) => {
        if (ended) return;
        if (input.consumeA()) return stop();
        t += dt;
        if (!offHeat) for (const f of flames) f.setTexture(Math.floor(t / 120) % 2 ? 'cook:flame1' : 'cook:flame0');
        if (offHeat) temp = Math.max(0, temp - (dt / 1000) * 0.2);
        hiss.level(temp);
        steam.clear().fillStyle(0xffffff, 0.35);
        const n = Math.round(temp * 5);
        for (let i = 0; i < n; i++) steam.fillCircle(cx - 16 + i * 8 + Math.sin(t / 200 + i) * 3, cy - 18 - ((t / 14 + i * 17) % 22), 2.5);
        // the bar reads "cold -> hot" left to right; the zone is lukewarm
        this.drawGauge(gauge, temp, lo, hi);
        if (temp <= 0) stop();
      },
      destroy: () => undefined,
    };
  }

  // ---- grattugia --------------------------------------------------------------------------

  private grate(ingredient: string, strokes: number, done: (a: number) => void): Runner {
    this.say('Grattugia: avanti e indietro col dito', 'Grattugia: ◀ ▶ alternati');
    const cx = W / 2;
    // on a plated dish the grater hangs above it and the cheese lands on the food
    const plated = this.plate !== null;
    const top = plated ? 26 : 60;
    const tall = plated ? 36 : 52;
    const g = this.keep(this.add.graphics());
    g.fillStyle(0x2a1719).fillRect(cx - 31, top, 62, tall).fillStyle(0xbcc3d6).fillRect(cx - 30, top + 1, 60, tall - 2);
    g.fillStyle(0x596179);
    for (let y = top + 6; y < top + tall - 4; y += 6) for (let x = cx - 26; x < cx + 26; x += 6) g.fillRect(x, y, 3, 2);
    const cheese = this.keep(this.add.image(cx, top + tall / 2, `cook:ing:${ingredient}`).setScale(plated ? 0.9 : 1.2));
    const pile = this.keep(this.add.graphics());
    let count = 0;
    let started = 0;
    let ended = false;
    let lastDir = 0;
    const stroke = (dir: number) => {
      if (ended || dir === lastDir) return;
      lastDir = dir;
      if (!started) started = performance.now();
      count++;
      sfx.grate();
      cheese.x = cx + dir * 16;
      if (plated) this.addTopping('parmesan', this.randomFoodPoint());
      const k = Math.min(1, count / strokes);
      if (!plated) pile.clear().fillStyle(0xfde9a0).fillTriangle(cx - 8 - 18 * k, 150, cx + 8 + 18 * k, 150, cx, 146 - 22 * k);
      pile.fillStyle(0xf6d36a).fillTriangle(cx - 4 - 10 * k, 150, cx + 4 + 10 * k, 150, cx, 148 - 14 * k);
      if (count >= strokes) {
        ended = true;
        done(stirAccuracy(performance.now() - started, strokes * 420));
      }
    };
    let anchor: number | null = null;
    this.listen('pointerdown', (p) => (anchor = p.x));
    this.listen('pointermove', (p) => {
      if (!p.isDown || anchor === null) return;
      if (Math.abs(p.x - anchor) >= 14) {
        stroke(p.x > anchor ? 1 : -1);
        anchor = p.x;
      }
    });
    this.listen('pointerup', () => (anchor = null));
    return {
      update: () => {
        const d = input.consumeDirPress();
        if (d === 'left') stroke(-1);
        if (d === 'right') stroke(1);
        input.consumeA();
      },
      destroy: () => undefined,
    };
  }

  // ---- rompi le uova ----------------------------------------------------------------------

  private crack(eggs: number, done: (a: number) => void): Runner {
    const which = eggs === 1 ? 'l\'uovo' : `${eggs} uova`;
    this.say(`Rompi ${which}: tocca quando l'uovo è sulla linea`, `Rompi ${which}: A quando l'uovo è sulla linea`);
    const cx = W / 2;
    this.keep(this.add.image(cx, 128, 'ui:bowl').setScale(2.6));
    const line = this.keep(this.add.graphics());
    line.fillStyle(0x2a1719, 0.7);
    for (let y = 56; y < 104; y += 5) line.fillRect(cx, y, 1, 3);
    const egg = this.keep(this.add.image(cx, 76, 'cook:ing:egg'));
    const yolks = this.keep(this.add.graphics());
    const scores: number[] = [];
    let t = Math.random() * 2000;
    let falling = false;
    const tap = () => {
      if (falling || scores.length >= eggs) return;
      const acc = Math.max(0, 1 - Math.abs(egg.x - cx) / 30);
      scores.push(acc);
      falling = true;
      sfx.crack();
      this.tweens.add({
        targets: egg,
        y: 116,
        alpha: 0,
        duration: 220,
        onComplete: () => {
          const i = scores.length - 1;
          yolks.fillStyle(0xfffaf0).fillEllipse(cx - 12 + i * 12, 122, 14, 8).fillStyle(0xf2b23a).fillCircle(cx - 12 + i * 12, 121, 3);
          if (acc < 0.4) {
            yolks.fillStyle(0xf4eddf).fillTriangle(cx - 14 + i * 12, 118, cx - 11 + i * 12, 118, cx - 12 + i * 12, 115);
            this.flash('Un pezzetto di guscio…', 'note');
          }
          if (scores.length >= eggs) return done(scores.reduce((a, b) => a + b, 0) / scores.length);
          egg.setAlpha(1).setY(76);
          falling = false;
        },
      });
    };
    this.listen('pointerdown', tap);
    return {
      update: (dt) => {
        if (input.consumeA()) tap();
        if (falling) return;
        t += dt;
        egg.x = cx + Math.sin(t / 380) * 62;
      },
      destroy: () => undefined,
    };
  }

  // ---- stendi l'impasto -------------------------------------------------------------------

  private roll(done: (a: number) => void): Runner {
    this.say('Stendi l\'impasto: trascina dal centro al bordo', 'Stendi l\'impasto: muovi con la croce');
    const cx = W / 2;
    const cy = 104;
    const R = 46;
    const CELL = 4;
    const outline = this.keep(this.add.graphics());
    outline.lineStyle(1, 0x2a1719, 0.5).strokeCircle(cx, cy, R);
    const dough = this.keep(this.add.graphics());
    const cells: [number, number][] = [];
    for (let y = -R; y < R; y += CELL) for (let x = -R; x < R; x += CELL) if ((x + CELL / 2) ** 2 + (y + CELL / 2) ** 2 <= R * R) cells.push([x, y]);
    const covered = new Set<number>();
    cells.forEach(([x, y], i) => {
      if (x * x + y * y < 14 * 14) covered.add(i);
    });
    const cursor = this.keep(this.add.image(cx, cy, 'ui:rollingPin').setScale(0.9));
    const gauge = this.keep(this.add.graphics());
    let t = 0;
    let ended = false;
    let cur = { x: cx, y: cy };
    let lastPress = 0;
    const draw = () => {
      dough.clear().fillStyle(0xf1d9a8);
      for (const i of covered) {
        const c = cells[i] as [number, number];
        dough.fillRect(cx + c[0], cy + c[1], CELL, CELL);
      }
      dough.fillStyle(0xe2c088).fillCircle(cx, cy, 10);
      this.drawGauge(gauge, covered.size / cells.length, 0.9, 1, 156);
    };
    const rollAt = (px: number, py: number) => {
      cells.forEach(([x, y], i) => {
        if ((cx + x + 2 - px) ** 2 + (cy + y + 2 - py) ** 2 < 11 * 11) covered.add(i);
      });
      cursor.setPosition(px, py);
      const now = performance.now();
      if (now - lastPress > 380) {
        lastPress = now;
        sfx.dough();
      }
    };
    const finish = () => {
      if (ended) return;
      ended = true;
      done(rollAccuracy(covered.size / cells.length));
    };
    this.listen('pointermove', (p) => {
      if (p.isDown && !ended) rollAt(p.x, p.y);
    });
    draw();
    return {
      update: (dt) => {
        if (ended) return;
        t += dt;
        const d = input.dir;
        if (d) {
          const sp = (dt / 1000) * 80;
          cur = {
            x: Math.max(cx - R, Math.min(cx + R, cur.x + (d === 'left' ? -sp : d === 'right' ? sp : 0))),
            y: Math.max(cy - R, Math.min(cy + R, cur.y + (d === 'up' ? -sp : d === 'down' ? sp : 0))),
          };
          rollAt(cur.x, cur.y);
        }
        input.consumeDirPress();
        input.consumeA();
        draw();
        if (covered.size / cells.length >= 0.92 || t > 10000) finish();
      },
      destroy: () => undefined,
    };
  }

  // ---- guarnisci --------------------------------------------------------------------------

  private garnish(ingredients: readonly string[], pieces: number, done: (a: number) => void): Runner {
    const names = ingredients.map((i) => (INGREDIENTS[i]?.name ?? i).toLowerCase());
    const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`;
    this.say(`Guarnisci con ${list}: ${pieces} pezzi, sparsi bene`, `Guarnisci con ${list}: ${pieces} pezzi (croce e A)`);
    // never on thin air: if somehow nothing is plated yet, the finished dish is the base
    if (!this.plate) this.platingMoment(spriteKey('dishes', this.recipe.id));
    this.benchTake((id) => ingredients.includes(id), { x: PLATE_AT.x, y: PLATE_AT.y - 30 });
    const counts = [0, 0, 0, 0];
    let placed = 0;
    const next = () => ingredients[placed % ingredients.length] as string;
    // the next piece, see-through, follows the cross (and shows what comes next)
    const ghost = this.keep(this.add.image(PLATE_AT.x, PLATE_AT.y, this.pieceKey(next())).setAlpha(0.55));
    const fit = () => ghost.setTexture(this.pieceKey(next())).setScale(this.pieceScale(next()) * PLATE_AT.scale);
    fit();
    let cur = { x: PLATE_AT.x, y: PLATE_AT.y };
    const drop = (x: number, y: number) => {
      if (placed >= pieces || !this.plate) return;
      const l = this.toPlate(x, y);
      if (!this.inFood(l)) return;
      const id = next();
      placed++;
      const q = (l.x >= FOOD.x ? 1 : 0) + (l.y >= FOOD.y ? 2 : 0);
      counts[q] = (counts[q] ?? 0) + 1;
      this.addTopping(id, l);
      sfx.blip();
      if (placed >= pieces) {
        ghost.setVisible(false);
        this.time.delayedCall(300, () => done(garnishAccuracy(counts)));
      } else fit();
    };
    this.listen('pointerdown', (p) => drop(p.x, p.y));
    return {
      update: (dt) => {
        const d = input.dir;
        if (d) {
          const sp = (dt / 1000) * 70;
          cur = { x: cur.x + (d === 'left' ? -sp : d === 'right' ? sp : 0), y: cur.y + (d === 'up' ? -sp : d === 'down' ? sp : 0) };
          ghost.setPosition(cur.x, cur.y);
        }
        input.consumeDirPress();
        if (input.consumeA()) drop(cur.x, cur.y);
      },
      destroy: () => undefined,
    };
  }

  // ---- scola ------------------------------------------------------------------------------

  private drain(done: (a: number) => void, ingredient = 'pasta'): Runner {
    const what = (INGREDIENTS[ingredient]?.name ?? 'la pasta').toLowerCase();
    this.say(`Scola ${what}: tieni premuto, lascia prima che cadano`, `Scola ${what}: tieni A, lascia prima che cadano`);
    const cx = W / 2 - 20;
    const cy = 96;
    // above the stream: the water shows coming out from under the lip
    const pot = this.keep(this.add.image(cx, cy, 'ui:pot').setScale(2.2).setOrigin(0.8, 0.8).setDepth(1));
    const stream = this.keep(this.add.graphics());
    const gauge = this.keep(this.add.graphics());
    const lo = 0.68;
    const hi = 0.88;
    const fresh = this.freshHold();
    let v = 0;
    let holding = false;
    let pointer = false;
    let ended = false;
    const water = this.loop('scolare');
    const finish = () => {
      if (ended) return;
      ended = true;
      water.level(0);
      if (v >= 1) this.flash('La pasta nel lavello!', 'note');
      done(zoneAccuracy(v, lo, hi));
    };
    this.listen('pointerdown', () => (pointer = true));
    this.listen('pointerup', () => (pointer = false));
    return {
      update: (dt) => {
        input.consumeA();
        if (ended || !fresh()) return;
        const held = input.aHeld || pointer;
        if (held) {
          holding = true;
          v = Math.min(1, v + (dt / 1000) * 0.38);
          // clockwise: the opening goes right, and the water falls from the rim
          pot.setAngle(70 * v);
          // the visible lip: between the middle and the corner of the (padded) sprite's top edge
          const top = pot.getTopCenter(undefined, true);
          const corner = pot.getTopRight(undefined, true);
          const rim = { x: top.x + (corner.x - top.x) * 0.55, y: top.y + (corner.y - top.y) * 0.55 + 4 };
          stream.clear().fillStyle(PASTA_WATER, 0.85).fillRect(Math.round(rim.x) - 1, Math.round(rim.y), 3, 70 * Math.min(1, v * 1.4));
          water.level(1);
          if (v >= 1) finish();
        } else if (holding && v > 0.08) finish();
        this.drawGauge(gauge, v, lo, hi);
      },
      destroy: () => undefined,
    };
  }

  // ---- forma (a ritmo) --------------------------------------------------------------------

  private shape(count: number, label: string, done: (a: number) => void): Runner {
    this.say(`${label}: tocca quando il cerchio si chiude`, `${label}: A quando il cerchio si chiude`);
    const cx = W / 2;
    const cy = 96;
    const BEAT = 900;
    const g = this.keep(this.add.graphics());
    const row = this.keep(this.add.graphics());
    const color = Phaser.Display.Color.HexStringToColor(this.recipe.color).color;
    const offsets: number[] = [];
    let t = 0;
    let tapped = false;
    let ended = false;
    const addBall = (good: boolean) => {
      const i = offsets.length - 1;
      row.fillStyle(0x2a1719).fillCircle(cx - (count - 1) * 9 + i * 18, 146, 7).fillStyle(good ? color : this.mix(color, 0x888888, 0.5)).fillCircle(cx - (count - 1) * 9 + i * 18, 146, 6);
    };
    const record = (offsetS: number) => {
      offsets.push(offsetS);
      const good = Math.abs(offsetS) < 0.15;
      sfx.dough();
      if (good) sfx.confirm();
      addBall(good);
      if (offsets.length >= count) {
        ended = true;
        this.time.delayedCall(250, () => done(timingAccuracy(offsets, 0.35)));
      }
    };
    const tap = () => {
      if (ended || tapped) return;
      tapped = true;
      record((t - BEAT) / 1000);
    };
    this.listen('pointerdown', tap);
    return {
      update: (dt) => {
        if (ended) return;
        if (input.consumeA()) tap();
        t += dt;
        if (t > BEAT * 1.35) {
          if (!tapped) record(0.45); // missed the beat
          t = 0;
          tapped = false;
        }
        const r = 10 + 32 * Math.max(0, 1 - t / BEAT);
        g.clear().fillStyle(color).fillCircle(cx, cy, 10).lineStyle(2, tapped ? 0x78ab80 : 0xfde07a).strokeCircle(cx, cy, r);
      },
      destroy: () => undefined,
    };
  }

  // ---- condisci ---------------------------------------------------------------------------

  private season(ingredient: string, taps: number, done: (a: number) => void): Runner {
    const name = INGREDIENTS[ingredient]?.name ?? '';
    const amount = `${taps} ${taps === 1 ? 'pizzico' : 'pizzichi'} di ${name.toLowerCase()}`;
    this.say(`Condisci: ${amount}, né più né meno`, `Condisci: ${amount} (A)`);
    const cx = W / 2;
    const plate = this.plate;
    if (!plate) {
      // still at the stove: into the sauce in the pan
      this.keep(this.add.image(cx + 10, 116, 'ui:pan').setScale(2.4));
      this.keep(this.add.graphics()).fillStyle(Phaser.Display.Color.HexStringToColor(this.recipe.color).color).fillEllipse(cx, 112, 52, 20);
    }
    // a shaker is tipped over; leaves (basil, parsley) are just held above the dish
    const leafy = LEAFY.has(ingredient);
    const shaker = this.keep(this.add.image(cx, plate ? 46 : 70, `cook:ing:${ingredient}`).setScale(leafy ? 1.1 : 1.5).setAngle(leafy ? -15 : 160));
    const grains = this.keep(this.add.graphics());
    // on the plate the grains stay on the dish (they move with it)
    const plateGrains = plate ? this.add.graphics() : null;
    if (plate && plateGrains) plate.add(plateGrains);
    const grainColor = ingredient === 'chili' ? 0xb4473f : ingredient === 'salt' ? 0xfffaf0 : 0x2a1719;
    let count = 0;
    let idle = 0;
    let ended = false;
    const shake = () => {
      if (ended) return;
      count++;
      idle = 0;
      sfx.salt();
      this.tweens.add({ targets: shaker, y: shaker.y + 6, yoyo: true, duration: 70 });
      if (plate && LEAFY.has(ingredient) && this.textures.exists(spriteKey('pieces', ingredient))) {
        this.addTopping(ingredient, this.randomFoodPoint());
      } else if (plateGrains) {
        plateGrains.fillStyle(grainColor);
        for (let i = 0; i < 6; i++) {
          const pt = this.randomFoodPoint();
          plateGrains.fillRect(pt.x, pt.y, 0.45, 0.45);
        }
      } else {
        grains.fillStyle(grainColor);
        for (let i = 0; i < 6; i++) grains.fillRect(cx - 10 + Math.random() * 20, 106 + Math.random() * 12, 1, 1);
      }
    };
    this.listen('pointerdown', shake);
    return {
      update: (dt) => {
        if (ended) return;
        if (input.consumeA()) shake();
        if (count > 0) idle += dt;
        if (idle > 1300) {
          ended = true;
          done(seasonAccuracy(count, taps));
        }
      },
      destroy: () => undefined,
    };
  }
}
