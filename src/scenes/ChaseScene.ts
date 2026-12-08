import * as Phaser from 'phaser';
import { paintLake } from '../art/lakeGround';
import { spriteKey } from '../art/sprites';
import { sfx } from '../audio/sfx';
import { GAME_HEIGHT as H, GAME_WIDTH as W, TILE_SIZE as T } from '../config';
import { LAKE_MAP } from '../content/lake';
import type { FishKind } from '../core/books';
import { CHASE, HEAL_STREAK, chart, followShare, judgeTap, missed, onHead, resolveNote, startBattle, tapGrade, trailGrade, trailHead, trailResult, type Battle, type Note, type Point } from '../core/insectChase';
import type { ChaseRequest, ChaseResult } from '../game/chase';
import { lessMotionNow } from '../game/motion';
import { input } from '../input/input';
import { h } from '../ui/modal';
import { INSECT_SPOTS } from '../world/lake';
import { MEADOW_MAP, TINY_SPOTS } from '../world/meadow';

/** The colour of the rarity (Art Bible §4); the common ones a warm cream (no aura). */
const RARITY: Record<FishKind, number> = { comune: 0xfff6e3, noncomune: 0x6ad0ff, raro: 0xc77dff, leggendario: 0xffd84a };
const MARKS: Record<FishKind, string> = { comune: 'comune', noncomune: 'non comune', raro: 'raro ✦', leggendario: 'leggendario ✦✦✦' };
const OUTLINE = 0x2a1719;
/** the time to read the screen before the first ring ("Seguilo!") */
const LEAD = 1500;
/** wing beat (the two museum poses; the museum tanks: 280 ms, in flight a little quicker, never a flicker) */
const FLAP_MS = 200;

interface ChaseData extends ChaseRequest {
  onDone(r: ChaseResult): void;
}

/**
 * "Segui il volo" (core/insectChase.ts decides, this shows): a close-up of the shore it sits on,
 * the insect beating its wings, a ring closing on a circle where it goes, trails it runs along.
 * A tap on the circle (or A) when the ring closes tires it; a trail is followed with the finger
 * (or A held). Art Bible: a short peak of energy over a calm picture; colour of the rarity with
 * its name; "è volato via", never "hai perso"; no flashes, no screen shake.
 *
 * Feedback (4/12: she could not tell whether she was getting it): every note says how it went in
 * a small word next to the circle (above it: the finger covers the circle), a tap off the circle
 * leaves a grey dot, and a channel shows live whether she is on its head: the follow circle full
 * or grey, the part followed filled in, a tick every quarter, its edge lit and trembling 1 px
 * (the physical tension of the fishing line, Art Bible §7; not with "Meno animazioni").
 */
export class ChaseScene extends Phaser.Scene {
  private req!: ChaseData;
  private notes: Note[] = [];
  private battle!: Battle;
  /** the clock of the chase starts on the first frame: at create() the scene clock still reads 0
   * and jumps on the first update (the first notes were already gone, 4/12) */
  private t0: number | null = null;
  private bug!: Phaser.GameObjects.Image;
  /** the circles and rings: OVER the insect (only the circle counts, the insect may be bigger) */
  private rings!: Phaser.GameObjects.Graphics;
  /** the channels of the trails: under the insect, which runs inside them */
  private tube!: Phaser.GameObjects.Graphics;
  private flapKeys: string[] = [];
  private radius = 16;
  private calm = false;
  /** where the insect is flying: from, to (arriving as the ring closes), a bend to one side */
  private flight = { from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, start: 0, end: 0, bend: 0 };
  /** a trail being followed: what started it, and the samples */
  private follow: { by: 'pointer' | 'key'; samples: { t: number; down: boolean; point?: Point }[]; ticks: number; live: { share: number; on: boolean } } | null = null;
  private pointer: { down: boolean; at: Point } = { down: false, at: { x: 0, y: 0 } };
  private stats = { taken: 0, missed: 0 };
  private over = false;
  private ui!: { root: HTMLElement; life: HTMLElement; hearts: HTMLElement; banner: HTMLElement };

  constructor() {
    super('Chase');
  }

  init(data: ChaseData): void {
    this.req = data;
    this.notes = chart(data.insect.kind, data.seed);
    this.battle = startBattle(data.insect.kind);
    this.follow = null;
    this.stats = { taken: 0, missed: 0 };
    this.over = false;
    this.pointer = { down: false, at: { x: 0, y: 0 } };
  }

  private get kind(): FishKind {
    return this.req.insect.kind;
  }

  private now(): number {
    return this.t0 === null ? -LEAD : this.time.now - this.t0;
  }

  create(): void {
    this.calm = lessMotionNow();
    this.add.image(0, 0, this.background(this.req.shore)).setOrigin(0, 0).setDisplaySize(W, H);
    // a soft veil: the shore stays recognisable, the circles read on top of it
    this.add.rectangle(0, 0, W, H, 0x141631, 0.28).setOrigin(0, 0);
    this.tube = this.add.graphics().setDepth(2);
    this.rings = this.add.graphics().setDepth(4);
    const id = this.req.insect.id;
    this.flapKeys = [spriteKey('insects', id), spriteKey('insects', `${id}-2`)].filter((k) => this.textures.exists(k));
    const first = this.notes[0]!;
    this.bug = this.add.image(first.x, first.y, this.flapKeys[0] ?? '__MISSING').setDepth(3);
    this.radius = CHASE[this.kind].radius;
    // it comes in from a side and reaches the first circle as its ring closes
    const fromLeft = first.x > W / 2;
    this.flight = { from: { x: fromLeft ? -30 : W + 30, y: first.y - 20 }, to: { x: first.x, y: first.y }, start: -LEAD, end: first.at, bend: 25 };

    this.buildHud();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointer = { down: true, at: { x: p.x, y: p.y } };
      this.press({ x: p.x, y: p.y });
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => (this.pointer.at = { x: p.x, y: p.y }));
    this.input.on('pointerup', () => (this.pointer.down = false));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.ui.root.remove();
      document.getElementById('app')?.classList.remove('cooking');
    });
    input.consumeA();
    input.consumeB();
    this.t0 = null;
    this.ui.banner.textContent = 'Seguilo!';
    this.ui.banner.className = 'chase-banner show';
  }

  /**
   * The shore it sits on, close: for now a piece of the painted ground around its spot (the
   * lake's, or the Prato Alto's earth for a Minuscolo).
   */
  private background(shore: number): string {
    const prato = this.req.field === 'prato';
    const key = `chase-bg:${prato ? 'prato:' : ''}${shore}`;
    if (this.textures.exists(key)) return key;
    const map = prato ? MEADOW_MAP : LAKE_MAP;
    const groundKey = prato ? 'ground:prato' : 'ground:lago';
    let src: CanvasImageSource;
    if (this.textures.exists(groundKey)) src = this.textures.get(groundKey).getSourceImage() as CanvasImageSource;
    else {
      const p = paintLake(map, prato ? 'prato' : 'lake');
      const c = document.createElement('canvas');
      c.width = p.w;
      c.height = p.h;
      c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0, 0);
      this.textures.addCanvas(groundKey, c);
      src = c;
    }
    const spots = prato ? TINY_SPOTS : INSECT_SPOTS;
    const spot = spots[shore] ?? spots[0]!;
    const cw = W / 2;
    const ch = H / 2;
    const mapW = map[0]!.length * T;
    const mapH = map.length * T;
    const sx = Math.max(0, Math.min(mapW - cw, spot.x * T + 8 - cw / 2));
    const sy = Math.max(0, Math.min(mapH - ch, spot.y * T + 8 - ch / 2));
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = ch;
    c.getContext('2d')!.drawImage(src, sx, sy, cw, ch, 0, 0, cw, ch);
    this.textures.addCanvas(key, c);
    return key;
  }

  private buildHud(): void {
    const ins = this.req.insect;
    const life = h('div', 'chase-life');
    const hearts = h('div', 'chase-hearts');
    const banner = h('div', 'chase-banner');
    const title = h('div', 'cook-title', `${ins.name} · ${MARKS[ins.kind]}`);
    const root = h('div', 'cook-hud chase-hud', undefined, [
      h('div', 'cook-top', undefined, [title, h('div', 'chase-meters', undefined, [life, hearts])]),
      banner,
    ]);
    document.getElementById('hud')?.append(root);
    document.getElementById('app')?.classList.add('cooking');
    this.ui = { root, life, hearts, banner };
    this.renderMeters();
  }

  private renderMeters(hit: 'life' | 'heart' | null = null): void {
    const r = CHASE[this.kind];
    const b = this.battle;
    this.ui.life.replaceChildren(h('span', 'chase-label', 'vita'), ...Array.from({ length: r.hp }, (_, i) => h('span', `chase-seg${i < b.hp ? ' on' : ''}`)));
    this.ui.hearts.replaceChildren(
      h('span', 'chase-label', 'cuori'),
      ...Array.from({ length: r.hearts }, (_, i) => h('span', `chase-heart${i < b.hearts ? ' on' : ''}`, i < b.hearts ? '♥' : '♡')),
      // the run of "Perfetto!": HEAL_STREAK of them give a heart back
      h('span', 'chase-label chase-streak-label', 'serie'),
      ...Array.from({ length: HEAL_STREAK }, (_, i) => h('span', `chase-pip${i < b.streak ? ' on' : ''}`)),
    );
    const el = hit === 'life' ? this.ui.life : hit === 'heart' ? this.ui.hearts : null;
    if (el && !this.calm) {
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
    }
  }

  /** A tap (with its point) or A (no point). */
  private press(point?: Point): void {
    if (this.over) return;
    const note = this.notes[this.battle.index];
    if (!note || this.follow) return;
    const t = this.now();
    // its ring is not up yet, or off the circle: no penalty, but a grey dot where she touched
    if (t < note.at - CHASE[this.kind].approach) return point && this.dot(point);
    const v = judgeTap(note, this.kind, t, point, this.radius);
    if (v === 'niente') return point && this.dot(point);
    if (v === 'presto') return this.resolve(false, note, 'Presto!');
    if (note.kind === 'trail') {
      this.follow = { by: point ? 'pointer' : 'key', samples: [], ticks: 0, live: { share: 1, on: true } };
      sfx.blip();
      return;
    }
    this.resolve(true, note, tapGrade(note, this.kind, t) === 'perfetto' ? 'Perfetto!' : 'Bene');
  }

  private resolve(taken: boolean, note: Note, word: string): void {
    this.follow = null;
    this.battle = resolveNote(this.battle, taken, word === 'Perfetto!');
    if (taken) this.stats.taken++;
    else this.stats.missed++;
    const healed = this.battle.healed;
    this.renderMeters(healed ? 'heart' : taken ? 'life' : 'heart');
    const at = note.kind === 'trail' ? trailHead(note, note.at + (note.length ?? 0)) : { x: note.x, y: note.y };
    // the third "Perfetto!" in a row: a heart comes back, and the word says so
    this.word(at, healed ? '+1 ♥' : word, taken);
    if (healed) sfx.confirm();
    if (taken) {
      this.burst(at.x, at.y);
      sfx.sparkle();
    } else {
      sfx.cancel();
      this.startle();
    }
    if (this.battle.outcome) return this.finish();
    // off to the next note
    const next = this.notes[this.battle.index]!;
    const t = this.now();
    const from = { x: this.bug.x, y: this.bug.y };
    // it flies the whole way, arriving on the next circle just as its ring closes (never still)
    this.flight = { from, to: { x: next.x, y: next.y }, start: t, end: Math.max(t + 250, next.at), bend: (Math.random() < 0.5 ? -1 : 1) * (12 + Math.random() * 18) };
  }

  /** a note taken: a ring that opens and goes, and a few sparkles (Art Bible: a small pop) */
  private burst(x: number, y: number): void {
    const color = RARITY[this.kind];
    const ring = this.add.circle(x, y, this.radius, 0, 0).setStrokeStyle(2, color).setDepth(4);
    this.tweens.add({ targets: ring, scale: 1.6, alpha: 0, duration: 220, onComplete: () => ring.destroy() });
    if (this.calm) return;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + Math.random();
      const s = this.add.rectangle(x, y, 2, 2, i % 2 ? 0xfffbe6 : color).setDepth(4);
      this.tweens.add({ targets: s, x: x + Math.cos(a) * 14, y: y + Math.sin(a) * 14, alpha: 0, duration: 300, onComplete: () => s.destroy() });
    }
  }

  /** a note missed: the insect darts aside, a little out of reach */
  private startle(): void {
    if (this.calm) return;
    this.tweens.add({ targets: this.bug, x: this.bug.x + (Math.random() < 0.5 ? -7 : 7), duration: 90, yoyo: true });
  }

  /**
   * The word of a note (Perfetto!, Bene, Presto!, Mancato), small, above the circle (below it near
   * the top band): it rises a little and goes in half a second. Not the slamming text of §7.
   */
  private word(at: Point, text: string, good: boolean): void {
    const below = at.y - this.radius - 10 < 26;
    const y = below ? at.y + this.radius + 4 : at.y - this.radius - 4;
    const el = h('div', `chase-word${good ? ' good' : ''}${below ? ' below' : ''}${this.calm ? ' calm' : ''}`, text);
    el.style.left = `${(at.x / W) * 100}%`;
    el.style.top = `${(y / H) * 100}%`;
    // the heart that comes back in the hearts' red (the --heart token), the rest in the rarity colour
    if (good) el.style.color = text.startsWith('+1') ? 'var(--heart)' : `#${RARITY[this.kind].toString(16).padStart(6, '0')}`;
    this.ui.root.append(el);
    window.setTimeout(() => el.remove(), 600);
  }

  /** a tap away from the circle: a grey dot that fades (it does not count, but she sees it) */
  private dot(p: Point): void {
    const d = this.add.circle(p.x, p.y, 2, 0xd8d2c4, 0.9).setDepth(4);
    this.tweens.add({ targets: d, alpha: 0, duration: 300, onComplete: () => d.destroy() });
  }

  private finish(): void {
    this.over = true;
    this.rings.clear();
    this.tube.clear();
    const caught = this.battle.outcome === 'preso';
    const end = this.now();
    const result: ChaseResult = { outcome: this.battle.outcome, taken: this.stats.taken, missed: this.stats.missed, hearts: this.battle.hearts, ms: Math.max(0, end) };
    if (caught) {
      (this.kind === 'leggendario' || this.kind === 'raro' ? sfx.perfect : sfx.confirm)();
      this.burst(this.bug.x, this.bug.y);
      this.tweens.add({ targets: this.bug, scale: 0.7, duration: 260, yoyo: true });
    } else {
      sfx.whoosh();
      this.tweens.add({ targets: this.bug, y: -40, x: this.bug.x + 30, duration: 700, ease: 'Sine.easeIn' });
    }
    this.ui.banner.textContent = caught ? 'Preso!' : 'È volato via…';
    this.ui.banner.className = `chase-banner show${caught ? ' win' : ''}`;
    this.time.delayedCall(1100, () => (this.req.bench ? this.showNumbers(result) : this.leave(result)));
  }

  /** the test bench: the numbers of this round; A again (another seed), B out */
  private showNumbers(r: ChaseResult): void {
    const again = h('button', 'picker-ok', 'Di nuovo (A)');
    const out = h('button', 'picker-ok ghost', 'Esci (B)');
    const rows: [string, string][] = [
      ['Com’è finita', r.outcome === 'preso' ? 'preso' : 'volato via'],
      ['Durata', `${(r.ms / 1000).toFixed(1)} s`],
      ['Note prese', String(r.taken)],
      ['Note mancate', String(r.missed)],
      ['Cuori rimasti', `${r.hearts}/${CHASE[this.kind].hearts}`],
      ['Seme', String(this.req.seed)],
    ];
    const panel = h('div', 'panel chase-numbers', undefined, [
      h('div', 'panel-title', `Banco di prova · ${MARKS[this.kind]}`),
      ...rows.map(([k, v]) => h('div', 'chase-row', undefined, [h('span', '', k), h('b', '', v)])),
      h('div', 'panel-buttons', undefined, [again, out]),
    ]);
    this.ui.root.append(panel);
    again.onclick = () => this.replay();
    out.onclick = () => this.leave(r);
    this.benchKeys = { r };
  }

  private benchKeys: { r: ChaseResult } | null = null;

  private replay(): void {
    this.benchKeys = null;
    this.scene.restart({ ...this.req, seed: (this.req.seed * 31 + 7) % 100000 });
  }

  private leave(r: ChaseResult): void {
    this.benchKeys = null;
    const done = this.req.onDone;
    this.scene.stop();
    done(r);
  }

  override update(): void {
    if (this.t0 === null) this.t0 = this.time.now + LEAD;
    if (!this.over && this.now() > -400 && this.ui.banner.textContent === 'Seguilo!') {
      this.ui.banner.className = 'chase-banner';
      this.ui.banner.textContent = '';
    }
    if (this.benchKeys) {
      if (input.consumeA()) this.replay();
      else if (input.consumeB()) this.leave(this.benchKeys.r);
      return;
    }
    if (input.consumeB() && !this.over) return this.leave({ outcome: null, taken: this.stats.taken, missed: this.stats.missed, hearts: this.battle.hearts, ms: Math.max(0, this.now()) });
    if (input.consumeA()) this.press();
    const t = this.now();
    this.animateBug(t);
    if (this.over) return;
    const note = this.notes[this.battle.index];
    if (!note) return;
    if (this.follow && note.kind === 'trail') {
      const down = this.follow.by === 'key' ? input.aHeld : this.pointer.down;
      const f = this.follow;
      f.samples.push({ t, down, point: f.by === 'pointer' ? this.pointer.at : undefined });
      f.live = followShare(note, this.kind, f.samples, this.radius);
      // a tick every quarter of the channel passed on its head (the slider ticks of osu!)
      const quarter = Math.min(3, Math.floor(((t - note.at) / (note.length ?? 1)) * 4));
      if (quarter > f.ticks) {
        f.ticks = quarter;
        if (f.live.on) sfx.move();
      }
      if (t > note.at + (note.length ?? 0)) {
        const ok = trailResult(note, this.kind, f.samples, this.radius);
        this.resolve(ok, note, ok ? (trailGrade(note, this.kind, f.samples, this.radius) === 'perfetto' ? 'Perfetto!' : 'Bene') : 'Mancato');
      }
    } else if (!this.follow && missed(note, this.kind, t)) this.resolve(false, note, 'Mancato');
    this.drawRings(t);
  }

  /**
   * A channel (the slider of osu!): a wide tube along the curve, dark edge and a veil of the rarity
   * colour, the end circle, and the arrow that sends it back when it turns back.
   */
  private drawChannel(note: Note, t: number, color: number): void {
    const g = this.tube;
    const path = note.path!;
    // the points close together, so the circles make one smooth tube
    const dots: Point[] = [];
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i]!;
      const b = path[i + 1]!;
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2));
      for (let k = 0; k < n; k++) dots.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
    }
    dots.push(path[path.length - 1]!);
    const r = this.radius;
    const f = this.follow;
    const on = !!f && f.live.on;
    // on the head: the edge lights up (the rarity colour instead of the dark rim) and trembles 1 px,
    // a new place every 60 ms; with "Meno animazioni" only the light
    const shake = on && !this.calm ? { x: (Math.floor(this.time.now / 60) % 3) - 1, y: (Math.floor(this.time.now / 60 + 1) % 3) - 1 } : { x: 0, y: 0 };
    g.fillStyle(on ? color : OUTLINE, on ? 0.95 : 0.85);
    for (const d of dots) g.fillCircle(d.x + shake.x, d.y + shake.y, r + 2);
    if (on) {
      g.fillStyle(OUTLINE, 0.9);
      for (const d of dots) g.fillCircle(d.x, d.y, r);
    }
    g.fillStyle(color, 0.28);
    for (const d of dots) g.fillCircle(d.x, d.y, r);
    g.fillStyle(0x141631, 0.35);
    for (const d of dots) g.fillCircle(d.x, d.y, r - 3);
    // the part followed so far, filled in: where the head was while she was on it
    if (f) {
      g.fillStyle(color, 0.55);
      for (const s of f.samples) {
        if (s.t < note.at || !onHead(note, s, r)) continue;
        const hp = trailHead(note, s.t);
        g.fillCircle(hp.x, hp.y, r - 4);
      }
    }
    // the ticks: a small dot at every quarter, lit once passed
    for (let q = 1; q <= 3; q++) {
      const tp = trailHead(note, note.at + ((note.length ?? 0) * q) / 4);
      const passed = !!f && f.ticks >= q;
      g.fillStyle(OUTLINE, 1).fillCircle(tp.x, tp.y, 2.5);
      g.fillStyle(passed ? color : 0xfffbe6, passed ? 1 : 0.6).fillCircle(tp.x, tp.y, 1.5);
    }
    const end = path[path.length - 1]!;
    g.lineStyle(2, color, 0.9).strokeCircle(end.x, end.y, r - 1);
    // the arrow back, until the head has turned
    const pass = (t - note.at) / ((note.length ?? 1) / (1 + (note.repeats ?? 0)));
    if (note.repeats && pass < 1) {
      const prev = path[path.length - 3] ?? path[0]!;
      const ang = Math.atan2(prev.y - end.y, prev.x - end.x);
      const tip = { x: end.x + Math.cos(ang) * 6, y: end.y + Math.sin(ang) * 6 };
      const l = { x: end.x + Math.cos(ang + 2.4) * 6, y: end.y + Math.sin(ang + 2.4) * 6 };
      const rr = { x: end.x + Math.cos(ang - 2.4) * 6, y: end.y + Math.sin(ang - 2.4) * 6 };
      g.fillStyle(OUTLINE, 1).fillTriangle(tip.x + 1, tip.y + 1, l.x + 1, l.y + 1, rr.x + 1, rr.y + 1);
      g.fillStyle(0xfffbe6, 1).fillTriangle(tip.x, tip.y, l.x, l.y, rr.x, rr.y);
    }
  }

  private animateBug(t: number): void {
    if (this.flapKeys.length > 1) this.bug.setTexture(this.flapKeys[Math.floor(this.time.now / FLAP_MS) % this.flapKeys.length]!);
    const note = this.notes[this.battle.index];
    let p: Point;
    if (!this.over && note?.kind === 'trail' && t >= note.at && t <= note.at + (note.length ?? 0)) p = trailHead(note, t);
    else {
      const f = this.flight;
      const k = f.end <= f.start ? 1 : Math.max(0, Math.min(1, (t - f.start) / (f.end - f.start)));
      const e = k * k * (3 - 2 * k);
      // an arc, not a straight line, and a flutter while it flies
      const dx = f.to.x - f.from.x;
      const dy = f.to.y - f.from.y;
      const len = Math.hypot(dx, dy) || 1;
      const arc = Math.sin(Math.PI * e) * f.bend;
      const flutter = this.calm || k >= 1 ? 0 : Math.sin(this.time.now / 70) * 2 * Math.sin(Math.PI * k);
      p = { x: f.from.x + dx * e + (-dy / len) * arc, y: f.from.y + dy * e + (dx / len) * arc + flutter };
    }
    if (this.over && this.tweens.isTweening(this.bug)) return;
    // hovering: a gentle bob (not with "Meno animazioni")
    const bob = this.calm ? 0 : Math.round(Math.sin(this.time.now / 180) * 1.5);
    this.bug.setPosition(Math.round(p.x), Math.round(p.y) + bob);
    if (this.flight.to.x !== this.flight.from.x) this.bug.setFlipX(this.flight.to.x < this.flight.from.x);
  }

  private drawRings(t: number): void {
    const g = this.rings;
    g.clear();
    this.tube.clear();
    const note = this.notes[this.battle.index];
    if (!note) return;
    const r = CHASE[this.kind];
    const shown = t - (note.at - r.approach);
    if (shown < 0) return;
    const color = RARITY[this.kind];
    if (note.kind === 'trail' && note.path) this.drawChannel(note, t, color);
    const head = this.follow && note.kind === 'trail' ? trailHead(note, t) : { x: note.x, y: note.y };
    // the circle (dark outline, colour inside: Art Bible's outline rule)
    g.lineStyle(4, OUTLINE, 1).strokeCircle(head.x, head.y, this.radius);
    g.lineStyle(2, color, 1).strokeCircle(head.x, head.y, this.radius);
    // following a channel: the bigger follow circle around the head (osu!)
    // full and bright while she is on the head, thin and grey as soon as she slips off
    if (this.follow) {
      if (this.follow.live.on) {
        g.fillStyle(color, 0.18).fillCircle(head.x, head.y, this.radius * 1.7);
        g.lineStyle(4, OUTLINE, 0.9).strokeCircle(head.x, head.y, this.radius * 1.7);
        g.lineStyle(2, color, 1).strokeCircle(head.x, head.y, this.radius * 1.7);
      } else {
        g.lineStyle(1, 0x9a948a, 0.8).strokeCircle(head.x, head.y, this.radius * 1.7);
      }
    }
    if (!this.follow) {
      // the ring closing on it: right on the circle at note.at
      const k = Math.max(0, 1 - shown / r.approach);
      const rr = this.radius * (1 + 1.6 * k);
      g.lineStyle(1, color, 0.45 + 0.55 * (1 - k)).strokeCircle(head.x, head.y, rr);
    }
  }
}
