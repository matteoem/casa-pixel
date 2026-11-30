import * as Phaser from 'phaser';
import { PLAYER_SHEET_KEY, furnitureTexture } from '../art/textures';
import type { TileKey } from '../art/tiles';
import { GAME_HEIGHT, GAME_WIDTH, SCREEN_TILES_H, SCREEN_TILES_W, TILE_SIZE as T, WALL_ROWS } from '../config';
import { FLAVOR } from '../content/flavor';
import { lightingAt, type Lighting } from '../core/lighting';
import { sfx } from '../audio/sfx';
import { content } from '../content/bundle';
import { POSTER_SLOTS, receiveGifts } from '../core/shop';
import { pendingDirt } from '../core/dirt';
import { DIRT_SPOTS } from '../world/dirt';
import { greet, interact, maybeEvent, pendingQuestObjects } from '../game/interactions';
import { setKitchenLauncher } from '../game/kitchen';
import { introIfNeeded, runTutorial } from '../game/onboarding';
import { emit, on } from '../game/signals';
import { music } from '../audio/music';
import { gameNow, store } from '../game/store';
import { input, type Dir } from '../input/input';
import { services } from '../services';
import { DELTA, DOOR_ROW, doorAt, exitDirection, interactionAt, isWalkable } from '../world/geometry';
import { composeRoom, homeOf } from '../core/home';
import { setArrangeLauncher, setRoomGetter } from '../game/arrange';
import { ArrangeMode } from './ArrangeMode';
import { HALL_ARRIVE, HALL_PEDESTALS, ROOMS, startPosition } from '../world/rooms';
import { PORTAL, PORTAL_SPOT, TROPHIES } from '../core/trophies';
import type { PieceSprite } from '../art/furniture';
import type { Door, Placement, RoomDef, RoomId } from '../world/types';

const STEP_MS = 170;

/** Where bought things are delivered: just inside the courtyard gate. */
const PARCEL_ROOM = 'cortile';
const PARCEL_NEAR = { x: 2, y: 5 };

/** The free floor tile closest to the delivery point (the parcel never lands on furniture). */
function parcelSpot(def: RoomDef): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bestD = Infinity;
  for (let y = 3; y < def.height - 1; y++)
    for (let x = 1; x < def.width - 1; x++) {
      if (!isWalkable(def, x, y) || doorAt(def, x, y)) continue;
      const d = Math.abs(x - PARCEL_NEAR.x) + Math.abs(y - PARCEL_NEAR.y);
      if (d < bestD) {
        bestD = d;
        best = { x, y };
      }
    }
  return best;
}
const SLIDE_MS = 450;

const DEPTH_TILES = -10000;
const DEPTH_FLOOR_DECOR = -9000;
const DEPTH_SHADOW = -8500;
const DEPTH_WALL_DECOR = -8000;
const DEPTH_TINT = 50000;
const DEPTH_GLOW = 50001;

const SHADOW_COLOR = 0x2a1719;

interface LoadedRoom {
  def: RoomDef;
  /** World position of tile (0, 0). */
  ox: number;
  oy: number;
  objects: Phaser.GameObjects.GameObject[];
  /** top-left of the screen region the room is drawn in */
  regionX: number;
  regionY: number;
}

/** The house: one room per screen, grid movement, Zelda-style sliding between rooms. */
export class HouseScene extends Phaser.Scene {
  private room!: LoadedRoom;
  private player!: Phaser.GameObjects.Sprite;
  private playerShadow!: Phaser.GameObjects.Image;
  private lighting!: Lighting;
  private tx = 0;
  private ty = 0;
  private facing: Dir = 'down';
  private moving = false;
  private sliding = false;
  private steps = 0;
  /** a gameplay flow (reward, fade, menu sequence) is running: no walking meanwhile */
  private busy = false;
  /** the arrange mode, when she is moving furniture */
  private arranging: ArrangeMode | null = null;
  /** the piece in her hands while arranging: left out of the room drawing */
  private hiddenUid: string | null = null;

  constructor() {
    super('House');
  }

  create(): void {
    this.lighting = lightingAt(gameNow());
    const start = startPosition(window.location.search);
    const def = ROOMS[start.room];
    if (!def) throw new Error(`start room ${start.room} missing`);
    this.room = this.buildRoom(def, 0, 0);
    this.playerShadow = this.add.image(0, 0, this.shadowTexture(12, 5)).setOrigin(0.5, 0.5).setAlpha(0.35).setDepth(DEPTH_SHADOW + 1);
    this.player = this.add.sprite(0, 0, PLAYER_SHEET_KEY, 'down-0').setOrigin(0.5, 1);
    this.placePlayer(start.x, start.y, start.facing);
    // idle blink every few seconds
    this.time.addEvent({
      delay: 3600,
      loop: true,
      callback: () => {
        if (this.moving || this.sliding) return;
        this.player.setFrame(`${this.facing}-blink`);
        this.time.delayedCall(140, () => {
          if (!this.moving && !this.sliding) this.player.setFrame(`${this.facing}-0`);
        });
      },
    });
    services().toast(def.name);
    // once the personal content is unlocked (or skipped): posters, then the evening thought
    this.busy = true;
    void services()
      .ready.then(() => {
        // posters he added as presents: already hers, hung on the wall
        const gifts = receiveGifts(store.state, content().shop ?? []);
        if (gifts.newly.length) {
          store.set(gifts.state);
          services().toast(gifts.newly.length === 1 ? 'C’è un regalo appeso al muro!' : `Ci sono ${gifts.newly.length} regali appesi ai muri!`);
        }
      })
      .then(() => this.loadPosterTextures())
      .then(() => introIfNeeded())
      .then(() => music.start(store.state.owned))
      .finally(() => {
        this.busy = false;
        // first time: the tutorial guides her while she plays; afterwards the usual greeting
        if (!store.state.tutorialDone) void runTutorial();
        else void this.withBusy(greet());
      });
    // the cooking minigame runs as its own scene while the house waits, paused
    setKitchenLauncher(
      (recipe) =>
        new Promise((resolve) => {
          this.scene.pause();
          this.scene.launch('Kitchen', {
            recipe,
            onDone: (stars: number[] | null) => {
              this.scene.resume();
              resolve(stars);
            },
          });
        }),
    );
    setRoomGetter(() => this.room?.def.id ?? null);
    // the arrange mode runs inside the house: the game waits while she moves furniture
    setArrangeLauncher(
      (item) =>
        new Promise((resolve) => {
          if (this.arranging) return resolve();
          const host = {
            scene: this as Phaser.Scene,
            room: () => ({ def: this.room.def, ox: this.room.ox, oy: this.room.oy }),
            playerTile: () => ({ x: this.tx, y: this.ty }),
            rebuild: (hidden: string | null) => {
              this.hiddenUid = hidden;
              this.refreshRoom();
            },
          };
          this.arranging = new ArrangeMode(host, services().hud, () => {
            this.arranging = null;
            resolve();
          }, item);
        }),
    );
    // posters bought/moved on the phone and quests done: redraw the room (sparkles, walls)
    let signature = this.roomSignature();
    store.subscribe(() => {
      const next = this.roomSignature();
      if (next !== signature) {
        signature = next;
        this.refreshRoom();
      }
    });
    // "!" over her head when she faces something she can examine
    // the generated '!' balloon when available, the drawn one otherwise
    const bang = this.textures.exists('emotes:exclaim') ? 'emotes:exclaim' : this.hintTexture();
    this.hint = this.add.image(0, 0, bang).setOrigin(0.5, 1).setDepth(DEPTH_TINT + 10).setVisible(false);
    // little reactions over her head
    on('cooked', () => this.showEmote('heart'));
    on('scheda', () => this.showEmote('sparkles'));
    this.tweens.add({ targets: this.hint, y: '-=2', duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private hint!: Phaser.GameObjects.Image;

  /** Blocks walking while a flow (greeting, reward…) runs. */
  private withBusy(p: Promise<unknown>): Promise<unknown> {
    this.busy = true;
    return p.finally(() => (this.busy = false));
  }

  /** What the room drawing depends on beyond its definition: hung posters and today's quests. */
  private roomSignature(): string {
    const c = store.state.calendar;
    return `${c.day}:${c.phase}|` + JSON.stringify(store.state.placed) + JSON.stringify(store.state.home) + store.state.parcels.length + [...pendingQuestObjects()].join(',');
  }

  private updateHint(): void {
    const idle = !this.moving && !this.sliding && !this.busy && !services().dialog.isOpen && !services().modals.active;
    let show = false;
    if (idle) {
      const { dx, dy } = DELTA[this.facing];
      const id = interactionAt(this.room.def, this.tx + dx, this.ty + dy);
      show = Boolean(id && id !== 'muro');
    }
    this.hint.setVisible(show);
    if (show) this.hint.setPosition(this.player.x, this.player.y - this.player.height - 1);
  }

  /** 9x11 speech bubble with an exclamation mark. */
  /** A balloon (heart, sparkles…) that pops over her head and fades away. */
  private showEmote(name: string): void {
    const key = `emotes:${name}`;
    if (!this.textures.exists(key) || !this.player) return;
    const e = this.add.image(this.player.x, this.player.y - this.player.height - 1, key).setOrigin(0.5, 1).setDepth(DEPTH_TINT + 11);
    e.setScale(0.4);
    this.tweens.add({ targets: e, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.tweens.add({ targets: e, y: e.y - 6, alpha: 0, delay: 1300, duration: 400, onComplete: () => e.destroy() });
  }

  private hintTexture(): string {
    const key = 'hint:bang';
    if (this.textures.exists(key)) return key;
    const rows = [
      '.#######.',
      '#NNNNNNN#',
      '#NNN8NNN#',
      '#NNN8NNN#',
      '#NNN8NNN#',
      '#NNN8NNN#',
      '#NNNNNNN#',
      '#NNN8NNN#',
      '.###.###.',
      '....#....',
    ];
    const colors: Record<string, string> = { '#': '#2a1719', N: '#fffaf0', '8': '#b4473f' };
    const c = document.createElement('canvas');
    c.width = 9;
    c.height = rows.length;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      const col = colors[ch];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }));
    this.textures.addCanvas(key, c);
    return key;
  }

  /** 9x9 outlined star for objects with a quest to do today (dark outline: readable on white walls). */
  private sparkleTexture(): string {
    const key = 'hint:sparkle2';
    if (this.textures.exists(key)) return key;
    const rows = ['....#....', '...#l#...', '...#w#...', '.##lwl##.', '#lwwwwwl#', '.##lwl##.', '...#w#...', '...#l#...', '....#....'];
    const colors: Record<string, string> = { '#': '#4a2621', l: '#fdc93a', w: '#ffffff' };
    const c = document.createElement('canvas');
    c.width = 9;
    c.height = 9;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      const col = colors[ch];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }));
    this.textures.addCanvas(key, c);
    return key;
  }

  // --- posters (bought with coins, hung on fixed wall spots) ------------------------------

  private loadPosterTextures(): Promise<void> {
    const items = content().shop ?? [];
    return Promise.all(
      items.map(
        (it) =>
          new Promise<void>((resolve) => {
            const key = `poster:${it.id}`;
            if (this.textures.exists(key)) return resolve();
            const img = new Image();
            img.onload = () => {
              this.textures.addImage(key, img);
              resolve();
            };
            img.onerror = () => resolve();
            img.src = it.src;
          }),
      ),
    ).then(() => this.refreshRoom());
  }

  /** The room as defined, plus the posters she has hung on its walls and today's dirt. */
  private withPosters(def: RoomDef): RoomDef {
    const placed = store.state.placed;
    // a poster spot now covered by a piece she hung there stays empty
    const wallTaken = (x: number) => def.placements.some((p) => (p.layer ?? 'object') === 'wall' && x >= p.x && x < p.x + (p.w ?? 1));
    const extra: Placement[] = POSTER_SLOTS.filter((s) => s.room === def.id && placed[s.id] && !wallTaken(s.x)).map((s) => ({
      sprite: 'gen:posterFrame',
      x: s.x,
      y: 0,
      dx: -2,
      dy: 12,
      layer: 'wall',
      interact: `poster:${placed[s.id]}`,
    }));
    // cleaning day: stains (walk over them) and rubbish bags (solid, in spots that block no path)
    // (a spot where she has put a piece of furniture is skipped)
    for (const d of pendingDirt(store.state, gameNow(), DIRT_SPOTS).filter((x) => x.room === def.id && isWalkable(def, x.x, x.y))) {
      extra.push({ sprite: d.kind === 'bag' ? 'gen:trashBag' : 'gen:dirtStain', x: d.x, y: d.y, solid: d.kind === 'bag', shadow: d.kind === 'bag', interact: `dirt:${d.id}` });
    }
    // the Hall of Fame: each trophy she won stands on its pedestal
    if (def.id === 'grotta') {
      TROPHIES.forEach((t, i) => {
        const spot = HALL_PEDESTALS[i];
        if (spot && store.state.trophies.includes(t.id)) extra.push({ sprite: t.sprite, x: spot.x, y: spot.y, layer: 'surface', dy: -16, depthRow: spot.y + 1, shadow: false });
      });
    }
    if (def.id === PARCEL_ROOM && store.state.parcels.length) {
      const spot = parcelSpot(def);
      if (spot) extra.push({ sprite: 'gen:parcelClosed', x: spot.x, y: spot.y, interact: 'pacco' });
    }
    return extra.length ? { ...def, placements: [...def.placements, ...extra] } : def;
  }

  /** Rebuilds the current room in place (e.g. after buying a poster). */
  private refreshRoom(): void {
    if (this.sliding || !this.room) return;
    const old = this.room;
    const base = ROOMS[old.def.id];
    if (!base) return;
    this.lighting = lightingAt(gameNow()); // the phase may have changed (lunch, dinner, a new day)
    this.room = this.buildRoom(base, old.regionX, old.regionY);
    for (const o of old.objects) o.destroy();
  }

  override update(): void {
    this.playerShadow.setPosition(this.player.x, this.player.y - 1);
    this.seeThroughHud();
    this.updateHint();
    if (this.sliding) return;
    const { dialog, modals, phone } = services();
    if (dialog.isOpen) {
      if (input.consumeA() || input.consumeB()) dialog.advance();
      input.consumePhone();
      input.consumeDirPress();
      return;
    }
    const modal = modals.active;
    if (modal) {
      const d = input.consumeDirPress();
      if (d) {
        sfx.move();
        modal.onKey(d);
      }
      if (input.consumeA()) {
        sfx.confirm();
        modal.onKey('a');
      }
      if (input.consumeB()) {
        sfx.cancel();
        modal.onKey('b');
      }
      if (input.consumePhone()) modal.onKey('start');
      return;
    }
    if (this.arranging) {
      this.arranging.update();
      return;
    }
    input.consumeDirPress();
    if (this.busy) return; // a flow (fade, reward...) is running
    if (input.consumePhone()) {
      if (!this.moving) phone.open();
      return;
    }
    if (this.moving) return;
    input.consumeB();
    if (input.consumeA()) {
      this.interact();
      return;
    }
    const dir = input.dir;
    if (dir) this.tryStep(dir);
  }

  // --- movement -----------------------------------------------------------------

  private tryStep(dir: Dir): void {
    this.face(dir);
    const { dx, dy } = DELTA[dir];
    const nx = this.tx + dx;
    const ny = this.ty + dy;
    const def = this.room.def;
    if (!isWalkable(def, nx, ny)) return;
    const door = doorAt(def, nx, ny);
    if (door && !ROOMS[door.to]) {
      services().dialog.show((door.to === 'esterno' ? FLAVOR.cancello : FLAVOR.cantiere) ?? []);
      return;
    }

    this.moving = true;
    this.steps++;
    sfx.step();
    this.player.setFrame(`${dir}-${this.steps % 2 ? 1 : 2}`);
    const to = this.worldOf(nx, ny);
    this.shadeFor(nx, ny);
    this.player.setDepth(Math.max(this.player.y, to.y) + 0.1);
    this.time.delayedCall(STEP_MS / 2, () => this.player.setFrame(`${this.facing}-0`));
    this.tweens.add({
      targets: this.player,
      x: to.x,
      y: to.y,
      duration: STEP_MS,
      onComplete: () => {
        this.tx = nx;
        this.ty = ny;
        this.player.setDepth(to.y + 0.1);
        this.moving = false;
        emit('moved');
        if (door) this.goThrough(door);
      },
    });
  }

  private face(dir: Dir): void {
    this.facing = dir;
    if (!this.moving) this.player.setFrame(`${dir}-0`);
  }

  private interact(): void {
    const { dx, dy } = DELTA[this.facing];
    const id = interactionAt(this.room.def, this.tx + dx, this.ty + dy);
    if (!id) return;
    if (id === 'portale') return this.teleport('grotta', HALL_ARRIVE.x, HALL_ARRIVE.y, 'down');
    if (id === 'portaleRitorno') {
      // back home, in front of the portal (wherever she moved it)
      const home = homeOf(store.state.home, ROOMS);
      const portal = home.placed.find((p) => p.sprite === PORTAL);
      const room = (portal?.room ?? PORTAL_SPOT.room) as RoomId;
      const def = composeRoom(ROOMS[room] as RoomDef, home, ROOMS);
      const px = portal?.x ?? PORTAL_SPOT.x;
      const py = portal?.y ?? PORTAL_SPOT.y;
      const near = [[px, py + 1], [px + 1, py + 1], [px - 1, py], [px + 2, py], [px, py - 1]].find(([x, y]) => isWalkable(def, x!, y!));
      const at = near ?? [def.doors[0]!.x, def.doors[0]!.y];
      return this.teleport(room, at[0]!, at[1]!, 'down');
    }
    this.busy = true;
    void interact(id)
      .then(() => emit('interacted'))
      .then(() => maybeEvent())
      .finally(() => (this.busy = false));
  }

  // --- rooms -------------------------------------------------------------------

  private goThrough(door: Door): void {
    const target = ROOMS[door.to];
    if (!target) return;
    this.lighting = lightingAt(gameNow());
    const dir = exitDirection(this.room.def, door);
    const cam = this.cameras.main;
    const { dx, dy } = DELTA[dir];
    const regionX = cam.scrollX + dx * GAME_WIDTH;
    const regionY = cam.scrollY + dy * GAME_HEIGHT;

    const old = this.room;
    this.room = this.buildRoom(target, regionX, regionY);
    const arrive = this.worldOf(door.arrive.x, door.arrive.y);

    this.sliding = true;
    sfx.door();
    this.player.setDepth(DEPTH_TINT - 1);
    this.player.setFrame(`${dir}-1`);
    this.tweens.add({ targets: cam, scrollX: regionX, scrollY: regionY, duration: SLIDE_MS, ease: 'Sine.easeInOut' });
    this.tweens.add({
      targets: this.player,
      x: arrive.x,
      y: arrive.y,
      duration: SLIDE_MS,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        for (const o of old.objects) o.destroy();
        this.placePlayer(door.arrive.x, door.arrive.y, door.arrive.facing);
        this.sliding = false;
        services().toast(target.name);
      },
    });
  }

  /** Through the magic portal: a flash, and she is in the other room. */
  private teleport(to: RoomId, x: number, y: number, facing: Dir): void {
    const target = ROOMS[to];
    if (!target || this.sliding) return;
    this.sliding = true;
    sfx.sparkle();
    const cam = this.cameras.main;
    cam.fadeOut(350, 200, 170, 255);
    cam.once('camerafadeoutcomplete', () => {
      const old = this.room;
      this.lighting = lightingAt(gameNow());
      this.room = this.buildRoom(target, old.regionX, old.regionY);
      for (const o of old.objects) o.destroy();
      this.placePlayer(x, y, facing);
      cam.fadeIn(350, 200, 170, 255);
      this.sliding = false;
      services().toast(target.name);
    });
  }

  private placePlayer(x: number, y: number, facing: Dir): void {
    this.tx = x;
    this.ty = y;
    const w = this.worldOf(x, y);
    this.player.setPosition(w.x, w.y).setDepth(w.y + 0.1);
    this.shadeFor(x, y);
    this.facing = facing;
    this.player.setFrame(`${facing}-0`);
  }

  /** World position of the feet of a character standing on tile (x, y) of the current room. */
  private worldOf(x: number, y: number): { x: number; y: number } {
    // on a flight of stairs going down she sinks a little with every step
    const sink = Math.round(this.descentAt(x, y) * 4);
    return { x: this.room.ox + x * T + T / 2, y: this.room.oy + (y + 1) * T + sink };
  }

  /** 0 at the top of a flight going down, 1 at the bottom; 0 anywhere else. */
  private descentAt(x: number, y: number): number {
    const d = this.room.def.descent;
    if (!d || y !== d.y || x < d.x0 || x > d.x1) return 0;
    return (x - d.x0) / Math.max(1, d.x1 - d.x0);
  }

  /** Going down the stairs she walks into the shade. */
  private shadeFor(x: number, y: number): void {
    const k = this.descentAt(x, y);
    if (k <= 0) this.player.clearTint();
    else {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0xffffff), Phaser.Display.Color.ValueToColor(0x8f8aa6), 100, Math.round(k * 100));
      this.player.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
    }
  }

  /**
   * When she walks under (or right next to) the quest panel or the level badge, they turn
   * see-through: what is behind them (a door, in the living room) stays visible.
   */
  private hudCheckFrame = 0;
  private seeThroughHud(): void {
    if (++this.hudCheckFrame % 6) return;
    const canvas = this.game.canvas.getBoundingClientRect();
    const cam = this.cameras.main;
    const k = (canvas.width / this.scale.width) * cam.zoom;
    const px = canvas.left + (this.player.x - cam.scrollX) * k;
    const py = canvas.top + (this.player.y - cam.scrollY) * k;
    const margin = 2 * T * k;
    const me = { l: px - margin, r: px + margin, t: py - 24 * k - margin, b: py + margin };
    for (const el of document.querySelectorAll<HTMLElement>('.quests, .badge')) {
      const r = el.getBoundingClientRect();
      const over = r.width > 0 && me.l < r.right && me.r > r.left && me.t < r.bottom && me.b > r.top;
      el.classList.toggle('see-through', over);
    }
  }

  private buildRoom(baseDef: RoomDef, regionX: number, regionY: number): LoadedRoom {
    // the room as she arranged it (fixed pieces + her furniture), then posters and dirt
    const def = this.withPosters(composeRoom(baseDef, homeOf(store.state.home, ROOMS), ROOMS, this.hiddenUid ?? undefined));
    const pending = pendingQuestObjects();
    const ox = regionX + Math.floor((SCREEN_TILES_W - def.width) / 2) * T;
    const oy = regionY + Math.floor((SCREEN_TILES_H - def.height) / 2) * T;
    const objects: Phaser.GameObjects.GameObject[] = [];
    const add = <O extends Phaser.GameObjects.GameObject>(o: O): O => {
      objects.push(o);
      return o;
    };

    for (let y = 0; y < def.height; y++) {
      for (let x = 0; x < def.width; x++) {
        add(this.add.image(ox + x * T, oy + y * T, `tile:${this.tileFor(def, x, y)}`).setOrigin(0, 0).setDepth(DEPTH_TILES));
      }
    }
    // soft shadow the back wall casts on the floor
    add(this.add.rectangle(ox + T, oy + WALL_ROWS * T, (def.width - 2) * T, 5, SHADOW_COLOR, 0.22).setOrigin(0, 0).setDepth(DEPTH_SHADOW));

    // every way out is marked: two small light chevrons on the floor, pointing at the exit
    for (const door of def.doors) {
      const dir = exitDirection(def, door);
      const { dx, dy } = DELTA[dir];
      // the floor tile just inside the room, in front of the door
      const tx = door.x - (dir === 'left' || dir === 'right' ? dx : 0);
      const ty = door.y - (dir === 'up' ? dy : dir === 'down' ? dy : 0);
      const cx = ox + tx * T + T / 2;
      const cy = oy + ty * T + T / 2;
      const g = add(this.add.graphics().setDepth(DEPTH_FLOOR_DECOR + 0.5));
      g.fillStyle(0xfffaf0, 0.55);
      for (const k of [-2.5, 2.5]) {
        // a chevron pointing (dx, dy): tip ahead, two wings behind
        const px = cx + dx * k;
        const py = cy + dy * k;
        const sx = -dy;
        const sy = dx;
        g.fillTriangle(px + dx * 2, py + dy * 2, px - dx + sx * 3, py - dy + sy * 3, px - dx - sx * 3, py - dy - sy * 3);
      }
    }

    for (const p of def.placements) {
      if (p.hidden) continue;
      const layer = p.layer ?? 'object';
      const img = add(this.add.image(0, 0, furnitureTexture(this, p.sprite, p.tint)));
      const dx = p.dx ?? 0;
      const dy = p.dy ?? 0;
      if (p.flip) img.setFlipX(true);
      if (p.sprite === PORTAL) {
        // the portal swirls: four frames
        let f = 0;
        const ev = this.time.addEvent({ delay: 160, loop: true, callback: () => img.setTexture(furnitureTexture(this, `gen:portal${(f = (f + 1) % 4)}` as PieceSprite)) });
        img.once('destroy', () => ev.remove());
      }
      if (layer === 'surface') {
        // on the top of a table / nightstand: in front of it in the draw order
        const bottom = oy + (p.y + 1) * T;
        img.setOrigin(0, 1).setPosition(ox + p.x * T + dx, bottom + dy).setDepth(oy + (p.depthRow ?? p.y + 1) * T + 0.5);
      } else if (layer === 'wall') {
        img.setOrigin(0, 0).setPosition(ox + p.x * T + dx, oy + p.y * T + dy).setDepth(DEPTH_WALL_DECOR);
      } else if (layer === 'floor') {
        img.setOrigin(0, 0).setPosition(ox + p.x * T + dx, oy + p.y * T + dy).setDepth(DEPTH_FLOOR_DECOR);
      } else {
        const bottom = oy + (p.y + (p.h ?? 1)) * T;
        img.setOrigin(0, 1).setPosition(ox + p.x * T + dx, bottom + dy).setDepth(p.depthRow !== undefined ? oy + p.depthRow * T : bottom);
        if (p.shadow ?? true) this.addShadow(p, img, add);
      }
      if (p.light && this.lighting.lampsOn) this.addGlow(img.x - img.displayOriginX + p.light.cx, img.y - img.displayOriginY + p.light.cy, p.light.r, add);
      if (p.interact && pending.has(p.interact)) {
        // the nook hides behind the wardrobe: put its sparkle where its edge peeks out
        const sx = p.interact === 'ripostiglio' ? img.x - 1 : img.x - img.displayOriginX + img.width / 2;
        const sy = p.interact === 'ripostiglio' ? img.y - 30 : img.y - img.displayOriginY - 2;
        const spark = add(this.add.image(sx, sy, this.sparkleTexture()).setDepth(DEPTH_TINT + 5));
        this.tweens.add({ targets: spark, alpha: 0.6, scale: 0.8, y: sy - 2, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 400 });
      }
      if (p.interact?.startsWith('poster:')) {
        const key = `poster:${p.interact.slice(7)}`;
        if (this.textures.exists(key)) add(this.add.image(img.x + 2, img.y + 2, key).setOrigin(0, 0).setDepth(DEPTH_WALL_DECOR - 1));
      }
    }

    // windows glow in daylight
    if (!this.lighting.windowsNight) {
      for (const x of def.windows ?? []) this.addGlow(ox + x * T + 8, oy + T + 2, 34, add, 0xfff4dc, 0.35);
    }

    // time-of-day tint over the whole screen region
    if (this.lighting.tintAlpha > 0) {
      add(
        this.add
          .rectangle(regionX, regionY, GAME_WIDTH, GAME_HEIGHT, this.lighting.tint, this.lighting.tintAlpha)
          .setOrigin(0, 0)
          .setBlendMode(Phaser.BlendModes.MULTIPLY)
          .setDepth(DEPTH_TINT),
      );
    }
    return { def, ox, oy, objects, regionX, regionY };
  }

  /** Soft shadow under an object, as wide as its sprite, at its feet. */
  private addShadow(p: Placement, img: Phaser.GameObjects.Image, add: <O extends Phaser.GameObjects.GameObject>(o: O) => O): void {
    const w = Math.round(img.width);
    const h = Math.min(6 + ((p.h ?? 1) - 1) * 3, 12);
    const x = img.x + w / 2 + 1;
    const y = img.y - h / 2 + 2;
    add(this.add.image(x, y, this.shadowTexture(w, h)).setAlpha(0.3).setDepth(DEPTH_SHADOW));
  }

  /** Warm stepped light pool (pixel-art friendly), additive. */
  private addGlow(x: number, y: number, r: number, add: <O extends Phaser.GameObjects.GameObject>(o: O) => O, color = 0xffc46a, alpha = 0.55): void {
    const glow = add(this.add.image(x, y, this.glowTexture()).setScale(r / 32).setTint(color).setAlpha(alpha).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH_GLOW));
    this.tweens.add({ targets: glow, alpha: alpha * 0.85, duration: 900 + Math.random() * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** Rounded pixel blob used for soft floor shadows, cached per size. */
  private shadowTexture(w: number, h: number): string {
    const key = `shadow:${w}x${h}`;
    if (this.textures.exists(key)) return key;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    ctx.fillStyle = `#${SHADOW_COLOR.toString(16).padStart(6, '0')}`;
    for (let y = 0; y < h; y++) {
      const t = Math.abs(y - (h - 1) / 2) / (h / 2);
      const inset = Math.round((1 - Math.sqrt(Math.max(0, 1 - t * t))) * (w / 2) * 0.9);
      ctx.fillRect(inset, y, w - inset * 2, 1);
    }
    this.textures.addCanvas(key, canvas);
    return key;
  }

  /** 64x64 concentric light rings, white (tinted at draw time). */
  private glowTexture(): string {
    const key = 'glow';
    if (this.textures.exists(key)) return key;
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
    // many thin rings with small alpha steps: soft falloff that still reads as pixel light
    for (let r = 32; r >= 2; r -= 2) {
      const t = 1 - r / 32;
      ctx.fillStyle = `rgba(255,255,255,${0.035 + t * t * 0.09})`;
      for (let y = -r; y < r; y++) {
        const half = Math.round(Math.sqrt(r * r - y * y));
        ctx.fillRect(32 - half, 32 + y, half * 2, 1);
      }
    }
    this.textures.addCanvas(key, canvas);
    return key;
  }

  private tileFor(def: RoomDef, x: number, y: number): TileKey {
    const last = def.height - 1;
    const right = def.width - 1;
    const door = doorAt(def, x, y);
    if (x === 0 || x === right) {
      if (door) return x === 0 ? 'sideDoorLeft' : 'sideDoorRight';
      if (y === 0) return x === 0 ? 'trimTopLeft' : 'trimTopRight';
      if (y === last) return x === 0 ? 'trimBottomLeft' : 'trimBottomRight';
      return x === 0 ? 'trimLeft' : 'trimRight';
    }
    if (y === last) {
      if (!door) return 'trimBottom';
      return def.floor[0] === 'floorCementine' ? 'bottomDoorCementine' : def.floor[0]?.startsWith('floorStone') ? 'bottomDoorStone' : 'bottomDoorCotto';
    }
    if (y < WALL_ROWS) {
      if (doorAt(def, x, DOOR_ROW)) return (['doorTop', 'doorMid', 'doorBottom'] as const)[y] ?? 'doorBottom';
      if (def.windows?.includes(x) && y < 2) {
        const night = this.lighting.windowsNight;
        if (y === 0) return night ? 'windowTopNight' : 'windowTopDay';
        return night ? 'windowBottomNight' : 'windowBottomDay';
      }
      if (def.wall === 'hedge') return (['hedgeTop', 'hedgeMid', 'hedgeBottom'] as const)[y] ?? 'hedgeBottom';
      if (def.wall === 'cave') return (['caveTop', 'caveMid', 'caveBottom'] as const)[y] ?? 'caveBottom';
      return (['wallTop', 'wallMid', 'wallBottom'] as const)[y] ?? 'wallBottom';
    }
    return this.floorFor(def, x, y);
  }

  private floorFor(def: RoomDef, x: number, y: number): TileKey {
    const variants = def.floor;
    return variants[(x * 7 + y * 13) % variants.length] ?? 'floorCotto0';
  }
}
