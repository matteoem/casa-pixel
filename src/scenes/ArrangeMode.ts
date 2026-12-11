import * as Phaser from 'phaser';
import { furnitureTexture } from '../art/textures';
import { tintOf, TINTS, type TintId } from '../art/tints';
import { sfx } from '../audio/sfx';
import { WALL_ROWS } from '../config';
import { composeRoom, homeOf, placementOf, placementProblem, placeWithRiders, ridersOf, templateOf, toBackpackWithRiders, turnsOf, type HomeItem, type PlacedItem, type PlacementProblem } from '../core/home';
import { services } from '../services';
import { choose } from '../ui/overlays';
import { ownedTints } from '../core/catalog';
import { store } from '../game/store';
import { input } from '../input/input';
import { h } from '../ui/modal';
import { covers } from '../world/geometry';
import { ROOMS } from '../world/rooms';
import type { Placement, RoomDef } from '../world/types';

const T = 16;

/** What the arrange mode needs from the house scene. */
export interface ArrangeHost {
  readonly scene: Phaser.Scene;
  /** the room on screen: its id, where tile (0,0) is drawn */
  room(): { readonly def: RoomDef; readonly ox: number; readonly oy: number };
  /** where she stands (a piece can't land on her) */
  playerTile(): { readonly x: number; readonly y: number };
  /** redraw the room, leaving out the piece in hand */
  rebuild(hidden: string | null): void;
}

const WHY: Record<PlacementProblem, string> = {
  fuori: 'Lì non ci sta.',
  occupato: 'C\'è già qualcosa.',
  blocca: 'Così blocchi il passaggio.',
  muro: 'Va appoggiato al muro di fondo.',
  sopra: 'Va sopra un mobile: un tavolo, un comodino, una credenza.',
  stanza: 'Questo va dentro casa.',
};

/**
 * "Arreda": a cursor over the room; A picks a piece up, A again puts it down (red = it can't go
 * there), B puts it back / leaves. With a piece in hand: "Nello zaino" and "Colore".
 * The rules (walls, overlaps, nothing blocked) are core/home.ts; this only draws and drives them.
 */
export class ArrangeMode {
  private cursor: { x: number; y: number };
  private held: HomeItem | null = null;
  /** where the piece in hand came from (null: out of the backpack) */
  private origin: PlacedItem | null = null;
  private readonly frame: Phaser.GameObjects.Graphics;
  private ghost: Phaser.GameObjects.Image | null = null;
  private readonly bar: HTMLElement;
  private readonly tip: HTMLElement;
  private readonly buttons: Record<'take' | 'turn' | 'bag' | 'tint' | 'done', HTMLButtonElement>;
  private problem: PlacementProblem | null = null;

  constructor(
    private readonly host: ArrangeHost,
    hud: HTMLElement,
    private readonly onExit: () => void,
    fromBackpack?: HomeItem,
  ) {
    const me = host.playerTile();
    this.cursor = { x: me.x, y: me.y };
    this.frame = host.scene.add.graphics().setDepth(100000);
    const btn = (label: string, fn: () => void) => {
      const b = h('button', 'arrange-btn', label) as HTMLButtonElement;
      b.onpointerdown = (e) => {
        e.preventDefault();
        fn();
      };
      return b;
    };
    this.buttons = {
      take: btn('Prendi', () => this.pressA()),
      turn: btn('Ruota', () => this.turn()),
      bag: btn('Nello zaino', () => this.toBag()),
      tint: btn('Colore', () => this.nextTint()),
      done: btn('Fine', () => this.pressB()),
    };
    this.tip = h('div', 'arrange-tip');
    this.bar = h('div', 'arrange-bar', undefined, [this.tip, h('div', 'arrange-buttons', undefined, Object.values(this.buttons))]);
    hud.append(this.bar);
    document.body.classList.add('arranging');
    host.scene.input.on('pointerdown', this.onTap, this);
    if (fromBackpack) {
      this.held = fromBackpack;
      this.cursor = this.nearestFree(fromBackpack);
    }
    this.render();
  }

  // ---- input --------------------------------------------------------------------------

  update(): void {
    const d = input.consumeDirPress();
    if (d) {
      const { def } = this.host.room();
      const step = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[d];
      this.cursor = {
        x: Phaser.Math.Clamp(this.cursor.x + (step[0] as number), 0, def.width - 1),
        y: Phaser.Math.Clamp(this.cursor.y + (step[1] as number), 0, def.height - 1),
      };
      sfx.move();
      this.render();
    }
    if (input.consumeA()) this.pressA();
    if (input.consumeB()) this.pressB();
    // the phone button: with a piece in hand, the menu (turn, colour, backpack)
    if (input.consumePhone() && this.held) void this.menu();
  }

  private onTap(p: Phaser.Input.Pointer): void {
    const { ox, oy, def } = this.host.room();
    const cam = this.host.scene.cameras.main;
    const x = Math.floor((p.x + cam.scrollX - ox) / T);
    const y = Math.floor((p.y + cam.scrollY - oy) / T);
    if (x < 0 || y < 0 || x >= def.width || y >= def.height) return;
    // tap a tile to point at it, tap it again to pick up / put down
    if (x === this.cursor.x && y === this.cursor.y) this.pressA();
    else {
      this.cursor = { x, y };
      this.render();
    }
  }

  private pressA(): void {
    if (!this.held) return this.pickUp();
    const me = this.host.playerTile();
    const p = this.asPlacement(this.held, this.cursor.x, this.cursor.y);
    const onHer = (p.layer ?? 'object') === 'object' && covers(p, me.x, me.y);
    const problem = this.problemAt(this.cursor.x, this.cursor.y) ?? (onHer ? 'occupato' : null);
    if (problem) {
      sfx.cancel();
      this.tip.textContent = onHer ? 'Ci sei tu lì sopra!' : WHY[problem];
      this.host.scene.cameras.main.shake(80, 0.003);
      return;
    }
    store.set({ ...store.state, home: placeWithRiders(this.home(), this.held, this.roomId(), this.cursor.x, this.cursor.y, ROOMS) });
    sfx.confirm();
    this.drop();
  }

  private pressB(): void {
    if (this.held) {
      // back where it was (a piece out of the backpack simply stays in the backpack)
      sfx.cancel();
      this.drop();
      return;
    }
    this.exit();
  }

  private async menu(): Promise<void> {
    if (!this.held) return;
    const options = ['Ruota', ...(tintOf(this.held.sprite) ? ['Colore'] : []), 'Nello zaino', 'Indietro'];
    const i = await choose(services().hud, services().modals, 'Cosa faccio?', options);
    if (i === null) return;
    const pick = options[i];
    if (pick === 'Ruota') this.turn();
    else if (pick === 'Colore') this.nextTint();
    else if (pick === 'Nello zaino') this.toBag();
  }

  /** Turns the piece in hand: through its views if it has them, otherwise mirrored. */
  private turn(): void {
    if (!this.held) return;
    this.held = { ...this.held, turn: ((this.held.turn ?? 0) + 1) % turnsOf(this.held.sprite) };
    sfx.blip();
    this.render();
  }

  private pickUp(): void {
    const it = this.pieceAt(this.cursor.x, this.cursor.y);
    if (!it) {
      sfx.cancel();
      this.tip.textContent = this.fixedAt(this.cursor.x, this.cursor.y) ? 'Questo è murato: non si sposta.' : 'Qui non c\'è niente da spostare.';
      return;
    }
    sfx.open();
    this.held = { uid: it.uid, sprite: it.sprite, ...(it.tint ? { tint: it.tint } : {}), ...(it.turn ? { turn: it.turn } : {}) };
    this.origin = it;
    this.host.rebuild(it.uid);
    this.render();
    // what stands on it comes along (it is hidden while she carries the piece)
    const n = ridersOf(this.home(), it.uid, ROOMS).length;
    if (n) this.tip.textContent = n === 1 ? "Con quello che c'è sopra: viene anche lui." : `Con le ${n} cose che ci sono sopra: vengono anche loro.`;
  }

  private toBag(): void {
    if (!this.held) return;
    if (this.origin) store.set({ ...store.state, home: toBackpackWithRiders(this.home(), this.origin.uid, ROOMS) });
    sfx.close();
    this.tip.textContent = 'Messo nello zaino.';
    this.drop(false);
  }

  /** Next fabric colour she owns for this piece (its own colour is always there). */
  private nextTint(): void {
    if (!this.held) return;
    const base = tintOf(this.held.sprite);
    if (!base) return;
    const options = [base, ...ownedTints(store.state, this.held.sprite).filter((t) => t !== base)];
    if (options.length < 2) {
      this.tip.textContent = 'Altri colori nel Negozio, scheda Tinte.';
      return;
    }
    const now = (this.held.tint as TintId | undefined) ?? base;
    const next = options[(options.indexOf(now) + 1) % options.length] as TintId;
    this.held = { ...this.held, tint: next };
    sfx.blip();
    this.render();
    this.tip.textContent = TINTS[next].name;
  }

  private drop(rebuild = true): void {
    this.held = null;
    this.origin = null;
    if (rebuild) this.host.rebuild(null);
    else this.host.rebuild(null);
    this.render();
  }

  exit(): void {
    this.host.scene.input.off('pointerdown', this.onTap, this);
    this.frame.destroy();
    this.ghost?.destroy();
    this.bar.remove();
    document.body.classList.remove('arranging');
    this.host.rebuild(null);
    this.onExit();
  }

  // ---- model --------------------------------------------------------------------------

  private home() {
    return homeOf(store.state.home, ROOMS);
  }

  private roomId() {
    return this.host.room().def.id;
  }

  private baseDef(): RoomDef {
    return ROOMS[this.roomId()] as RoomDef;
  }

  /** The same placement the house draws (views, footprints, mirroring): the ghost never lies. */
  private asPlacement(item: HomeItem, x: number, y: number): Placement {
    return placementOf(item, x, y, ROOMS);
  }

  private problemAt(x: number, y: number): PlacementProblem | null {
    if (!this.held) return null;
    return placementProblem(this.baseDef(), this.home(), this.held, x, y, ROOMS);
  }

  /** The movable piece under the cursor: objects first, then what hangs on the wall, then rugs. */
  private pieceAt(x: number, y: number): PlacedItem | undefined {
    const mine = this.home().placed.filter((p) => p.room === this.roomId());
    const at = (layer: string) => mine.find((p) => (this.asPlacement(p, p.x, p.y).layer ?? 'object') === layer && covers(this.asPlacement(p, p.x, p.y), x, y));
    return at('surface') ?? at('object') ?? at('wall') ?? at('floor');
  }

  private fixedAt(x: number, y: number): boolean {
    return this.baseDef().placements.some((p) => p.fixed && covers(p, x, y));
  }

  /** A free spot near her for a piece out of the backpack. */
  private nearestFree(item: HomeItem): { x: number; y: number } {
    const me = this.host.playerTile();
    const { def } = this.host.room();
    const wall = (templateOf(item, ROOMS).layer ?? 'object') === 'wall';
    let best = { x: me.x, y: wall ? 0 : me.y };
    let bestD = Infinity;
    for (let y = 0; y < def.height; y++)
      for (let x = 0; x < def.width; x++) {
        if (placementProblem(this.baseDef(), this.home(), item, x, y, ROOMS)) continue;
        const d = Math.abs(x - me.x) + Math.abs(y - me.y) + (x === me.x && y === me.y ? 99 : 0);
        if (d < bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    return best;
  }

  // ---- drawing ------------------------------------------------------------------------

  private render(): void {
    const { ox, oy } = this.host.room();
    const sc = this.host.scene;
    this.ghost?.destroy();
    this.ghost = null;
    let w = 1;
    let hgt = 1;
    let fx = this.cursor.x;
    let fy = this.cursor.y;
    this.problem = null;
    if (this.held) {
      const p = this.asPlacement(this.held, this.cursor.x, this.cursor.y);
      const layer = p.layer ?? 'object';
      this.problem = this.problemAt(this.cursor.x, this.cursor.y);
      const img = sc.add.image(0, 0, furnitureTexture(sc, p.sprite, this.held.tint)).setAlpha(0.9).setDepth(99999).setFlipX(p.flip === true);
      const dx = p.dx ?? 0;
      // on a table: show it on the top, as it will be drawn
      const host = layer === 'surface' ? this.host.room().def.placements.find((o) => o.surface && covers(o, p.x, p.y)) : undefined;
      const dy = (p.dy ?? 0) + (host?.surface?.dy ?? 0);
      if (layer === 'object' || layer === 'surface') img.setOrigin(0, 1).setPosition(ox + p.x * T + dx, oy + (p.y + (p.h ?? 1)) * T + dy);
      else img.setOrigin(0, 0).setPosition(ox + p.x * T + dx, oy + p.y * T + dy);
      if (this.problem) img.setTint(0xff7a6a);
      this.ghost = img;
      w = p.w ?? 1;
      hgt = layer === 'wall' ? WALL_ROWS : (p.h ?? 1);
      if (layer === 'wall') fy = 0;
    } else {
      const it = this.pieceAt(this.cursor.x, this.cursor.y);
      if (it) {
        const p = this.asPlacement(it, it.x, it.y);
        fx = p.x;
        fy = (p.layer ?? 'object') === 'wall' ? 0 : p.y;
        w = p.w ?? 1;
        hgt = (p.layer ?? 'object') === 'wall' ? WALL_ROWS : (p.h ?? 1);
      }
    }
    const color = this.held ? (this.problem ? 0xff5a4a : 0x78ab80) : 0xfffaf0;
    this.frame.clear().lineStyle(1, color, 1).strokeRect(ox + fx * T + 0.5, oy + fy * T + 0.5, w * T - 1, hgt * T - 1);
    this.frame.fillStyle(color, 0.12).fillRect(ox + fx * T, oy + fy * T, w * T, hgt * T);
    // what the buttons can do right now
    // the bar moves out of the way: at the top when she works on the lower half of the room
    this.bar.classList.toggle('top', this.cursor.y >= this.host.room().def.height / 2);
    this.buttons.take.textContent = this.held ? 'Posa' : 'Prendi';
    this.buttons.bag.hidden = !this.held;
    this.buttons.turn.hidden = !this.held;
    this.buttons.tint.hidden = !this.held || !tintOf(this.held.sprite);
    this.buttons.done.textContent = this.held ? 'Annulla' : 'Fine';
    if (!this.held) this.tip.textContent = 'Scegli un mobile e premi A (o toccalo due volte)';
    else if (!this.problem) this.tip.textContent = 'A per posarlo qui · B annulla · Invio: ruota e altro';
    else this.tip.textContent = WHY[this.problem];
  }
}

/** For the room composition while a piece is in hand. */
export function roomWithout(def: RoomDef, hidden: string | null): RoomDef {
  return composeRoom(def, homeOf(store.state.home, ROOMS), ROOMS, hidden ?? undefined);
}
