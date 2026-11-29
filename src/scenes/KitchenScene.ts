import * as Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { INGREDIENTS } from '../content/cookbook';
import { GAME_HEIGHT as H, GAME_WIDTH as W } from '../config';
import {
  cutAccuracy,
  dishStars,
  heatAccuracy,
  pickAccuracy,
  pourAccuracy,
  starsFor,
  stirAccuracy,
  type Recipe,
  type Step,
} from '../core/cooking';
import { shuffle } from '../core/exam';
import { input, type Dir } from '../input/input';
import { h } from '../ui/modal';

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
    this.runner = this.makeRunner(step, (accuracy) => this.stepDone(accuracy));
  }

  private stepDone(accuracy: number): void {
    const s = starsFor(accuracy);
    this.stars.push(s);
    this.runner?.destroy();
    this.runner = null;
    if (s === 3) sfx.sparkle();
    else sfx.confirm();
    this.flash(`${s === 3 ? 'Perfetto!' : s === 2 ? 'Bene!' : 'Ok!'} ${'★'.repeat(s)}${'☆'.repeat(3 - s)}`, s === 3 ? 'great' : 'ok');
    this.stepIndex++;
    this.renderDots();
    this.time.delayedCall(1000, () => this.startStep());
  }

  private serve(): void {
    this.finished = true;
    this.clearLayer();
    const dish = dishStars(this.stars);
    const plate = this.keep(this.add.image(W / 2, 104, 'cook:plate').setScale(2));
    const food = this.keep(this.add.graphics());
    const c = Phaser.Display.Color.HexStringToColor(this.recipe.color).color;
    const lighter = Phaser.Display.Color.HexStringToColor(this.recipe.color).lighten(18).color;
    food.fillStyle(0x000000, 0.12).fillEllipse(W / 2 + 2, 104, 70, 34);
    food.fillStyle(c).fillEllipse(W / 2, 100, 66, 30);
    food.fillStyle(lighter).fillEllipse(W / 2 - 10, 95, 26, 10);
    for (const [i, ing] of this.recipe.ingredients.filter((x) => !INGREDIENTS[x]?.packaged).slice(0, 3).entries()) this.keep(this.add.image(W / 2 - 22 + i * 22, 97 + (i % 2) * 6, `cook:ing:${ing}`).setDepth(2));
    plate.setDepth(0);
    food.setDepth(1);
    for (let i = 0; i < 3; i++) {
      const st = this.keep(this.add.image(W / 2 - 22 + i * 22, 146, i < dish ? 'cook:starOn' : 'cook:starOff').setScale(2).setAlpha(0));
      this.tweens.add({ targets: st, alpha: 1, scale: { from: 3.2, to: 2 }, delay: 300 + i * 250, duration: 220, onStart: () => i < dish && sfx.coin() });
    }
    this.ui.tip.textContent = 'Buon appetito! A per continuare';
    sfx.levelUp();
    this.runner = {
      update: () => {
        if (input.consumeA()) this.leave(this.stars);
      },
      destroy: () => undefined,
    };
    this.listen('pointerdown', () => this.time.delayedCall(10, () => this.leave(this.stars)));
  }

  private leave(result: number[] | null): void {
    if (!this.scene.isActive()) return;
    const done = this.onDone;
    this.scene.stop();
    done(result);
  }

  private flash(text: string, kind: 'great' | 'ok' | 'note'): void {
    const f = this.ui.feedback;
    f.textContent = text;
    f.className = `cook-feedback show ${kind}`;
    window.clearTimeout(Number(f.dataset.timer));
    f.dataset.timer = String(window.setTimeout(() => (f.className = 'cook-feedback'), 1100));
  }

  private keep<O extends Phaser.GameObjects.GameObject>(o: O): O {
    this.layer.push(o);
    return o;
  }

  private clearLayer(): void {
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
    this.listeners.push([ev, fn]);
    this.input.on(ev, fn);
  }

  private makeRunner(step: Step, done: (accuracy: number) => void): Runner {
    switch (step.kind) {
      case 'pick':
        return this.pick(done);
      case 'cut':
        return this.cut(step.ingredient, step.cuts, done);
      case 'stir':
        return this.stir(step.turns, done);
      case 'pour':
        return this.pour(step.ingredient, step.target, done);
      case 'heat':
        return this.heat(step.seconds, done);
    }
  }

  // ---- pick: the right ingredients into the bowl ------------------------------------------

  private pick(done: (a: number) => void): Runner {
    const needed = new Set(this.recipe.ingredients);
    const others = shuffle(Object.keys(INGREDIENTS).filter((k) => !needed.has(k)), Math.random).slice(0, Math.max(2, 7 - needed.size));
    const shelf = shuffle([...needed, ...others], Math.random);
    this.ui.tip.textContent = `Prendi gli ingredienti: ${[...needed].map((i) => INGREDIENTS[i]?.name).join(', ')}`;
    const bowl = this.keep(this.add.image(W / 2, 140, 'cook:bowl').setScale(1.4));
    const spacing = Math.min(36, (W - 24) / shelf.length);
    const x0 = W / 2 - ((shelf.length - 1) * spacing) / 2;
    const cursor = this.keep(this.add.rectangle(0, 0, 30, 30).setStrokeStyle(1, 0x2a1719).setFillStyle(0xfffaf0, 0.5));
    let sel = 0;
    let wrong = 0;
    let got = 0;
    let busy = false;
    const items = shelf.map((id, i) => {
      const img = this.keep(this.add.image(x0 + i * spacing, 72, `cook:ing:${id}`).setScale(1.75).setInteractive({ useHandCursor: true }));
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
          scale: 1,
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
    this.ui.tip.textContent = `Taglia: ${INGREDIENTS[ingredient]?.name ?? ''}. Striscia il dito sulle linee (o A quando il coltello è sopra)`;
    const cx = W / 2;
    const cy = 108;
    this.keep(this.add.image(cx, cy + 4, 'cook:cuttingBoard').setScale(1.6));
    const food = this.keep(this.add.image(cx, cy, `cook:ing:${ingredient}`).setScale(4));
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
      sfx.step();
      slices.fillStyle(COUNTER_DARK).fillRect(Math.round(x), cy - 30, 1, 60);
      slices.fillStyle(0xfffaf0, 0.6).fillRect(Math.round(x) + 1, cy - 30, 1, 60);
      this.tweens.add({ targets: food, scaleX: 4.15, yoyo: true, duration: 60 });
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

  private stir(turns: number, done: (a: number) => void): Runner {
    this.ui.tip.textContent = 'Mescola: disegna dei cerchi intorno alla pentola (o ▲ ▶ ▼ ◀ in ordine)';
    const cx = W / 2;
    const cy = 104;
    this.keep(this.add.image(cx, cy + 6, 'cook:pot').setScale(1.6));
    const food = this.keep(this.add.graphics());
    const spoon = this.keep(this.add.image(cx, cy, 'cook:spoon').setOrigin(0.5, 0.85));
    const bar = this.keep(this.add.graphics());
    const from = Phaser.Display.Color.IntegerToColor(FOOD_RAW);
    const to = Phaser.Display.Color.HexStringToColor(this.recipe.color);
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
      if (Math.floor((total - Math.abs(d)) / (Math.PI / 2)) !== Math.floor(total / (Math.PI / 2))) sfx.step();
      draw();
      if (total >= goal) {
        finished = true;
        done(stirAccuracy(performance.now() - started, turns * 1600));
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

  private pour(ingredient: string, target: number, done: (a: number) => void): Runner {
    this.ui.tip.textContent = `Versa: ${INGREDIENTS[ingredient]?.name ?? ''}. Tieni premuto e lascia sul segno`;
    const cx = W / 2 - 16;
    const cy = 118;
    this.keep(this.add.image(cx, cy, 'cook:pot').setScale(1.4));
    const content = this.keep(this.add.graphics());
    const bottle = this.keep(this.add.image(cx + 30, 62, `cook:ing:${ingredient}`).setScale(2.5).setOrigin(0.5, 0.7));
    const stream = this.keep(this.add.graphics());
    const gauge = this.keep(this.add.graphics());
    const gx = W - 52;
    const gy = 56;
    const gh = 96;
    const liquid = ingredient === 'oil' ? 0xe3ae3d : ingredient === 'soySauce' ? 0x4a2c33 : ingredient === 'broth' ? 0xe2b86a : 0x9bc0ea;
    let level = 0;
    let pouring = false;
    let poured = false;
    let ended = false;
    let pointerHeld = false;
    // a press carried over from the previous step (tapping the flame) must not start the pour
    let armed = !input.aHeld;
    const draw = () => {
      gauge.clear().fillStyle(0x2a1719).fillRect(gx - 1, gy - 1, 16, gh + 2).fillStyle(0xfffaf0).fillRect(gx, gy, 14, gh);
      const ty = gy + gh * (1 - target);
      gauge.fillStyle(0x78ab80, 0.7).fillRect(gx, ty - 5, 14, 10);
      gauge.fillStyle(liquid).fillRect(gx + 2, gy + gh * (1 - level), 10, gh * level);
      gauge.fillStyle(0x2a1719).fillRect(gx - 4, ty, 22, 1);
      content.clear().fillStyle(liquid, 0.25 + level * 0.6).fillEllipse(cx, cy - 6, 30 + level * 40, 12 + level * 18);
      stream.clear();
      if (pouring) stream.fillStyle(liquid).fillRect(cx + 12, 72, 3, cy - 78);
    };
    const finish = () => {
      if (ended) return;
      ended = true;
      pouring = false;
      draw();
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
          if (Math.random() < 0.3) sfx.blip();
          if (level >= 1) finish();
        } else if (pouring && poured && level >= 0.08) finish();
        else if (pouring) {
          // a stray tap: put the bottle back and wait for a real pour
          pouring = false;
          this.tweens.add({ targets: bottle, angle: 0, duration: 160 });
        }
        draw();
      },
      destroy: () => undefined,
    };
  }

  // ---- heat: keep the flame in the green ----------------------------------------------------

  private heat(seconds: number, done: (a: number) => void): Runner {
    this.ui.tip.textContent = 'Cuoci: tocca (o A) per tenere il fuoco nella zona verde';
    const cx = W / 2;
    this.keep(this.add.image(cx, 98, 'cook:pot').setScale(1.4));
    const food = this.keep(this.add.graphics());
    food.fillStyle(Phaser.Display.Color.HexStringToColor(this.recipe.color).color).fillEllipse(cx, 92, 62, 26);
    const flames = [-22, -8, 8, 22].map((dx) => this.keep(this.add.image(cx + dx, 140, 'cook:flame0').setOrigin(0.5, 1)));
    const steam = this.keep(this.add.graphics());
    const gauge = this.keep(this.add.graphics());
    const gx = cx - 60;
    const gy = 156;
    const lo = 0.45;
    const hi = 0.72;
    let v = 0.3;
    let elapsed = 0;
    let inZone = 0;
    let frame = 0;
    const total = seconds * 1000;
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
        if (v >= lo && v <= hi) inZone += dt;
        frame += dt;
        const key = Math.floor(frame / 140) % 2 ? 'cook:flame1' : 'cook:flame0';
        for (const f of flames) f.setTexture(key).setScale(0.6 + v * 0.9);
        gauge.clear().fillStyle(0x2a1719).fillRect(gx - 1, gy - 1, 122, 8).fillStyle(0xe2d8c6).fillRect(gx, gy, 120, 6);
        gauge.fillStyle(0x78ab80).fillRect(gx + 120 * lo, gy, 120 * (hi - lo), 6);
        gauge.fillStyle(0x2a1719).fillRect(gx + 120 * v - 1, gy - 3, 3, 12);
        gauge.fillStyle(0xd8924f).fillRect(gx, gy - 6, 120 * (elapsed / total), 2);
        steam.clear().fillStyle(0xffffff, 0.35);
        if (v >= lo) for (let i = 0; i < 3; i++) steam.fillCircle(cx - 16 + i * 16 + Math.sin(elapsed / 200 + i) * 3, 74 - ((elapsed / 12 + i * 20) % 26), 3);
        if (elapsed >= total) done(heatAccuracy(inZone, total));
      },
      destroy: () => undefined,
    };
  }
}
