import { LAKE_PORTAL, LAKE_PORTAL_SPOT } from '../core/books';
import { armLake, lakeWelcomeIfDue } from '../game/fishing';
import { LAKE_ARRIVE } from '../world/rooms';
import { logEvent } from '../game/log';
import * as Phaser from 'phaser';
import { PLAYER_SHEET_KEY, furnitureTexture } from '../art/textures';
import { hasSprite } from '../art/sprites';
import type { TileKey } from '../art/tiles';
import { GAME_HEIGHT, GAME_WIDTH, SCREEN_TILES_H, SCREEN_TILES_W, TILE_SIZE as T, WALL_ROWS } from '../config';
import { cameraFor, roomOrigin } from '../world/camera';
import { nextMove, REST, type Hold } from '../input/walk';
import { groundAt, paintLake } from '../art/lakeGround';

const SCREEN_TILES = { w: SCREEN_TILES_W, h: SCREEN_TILES_H };
const SCREEN_PX = { w: GAME_WIDTH, h: GAME_HEIGHT };
/** the camera keeps her middle, not her feet, in the middle of the screen */
const HEAD = 12;
import { FLAVOR } from '../content/flavor';
import { lightingAt, roomLighting, type Lighting } from '../core/lighting';
import { sfx, vacuumHum } from '../audio/sfx';
import { INGREDIENTS } from '../content/cookbook';
import { neglectOf, type Neglect } from '../core/daily';
import { checkIn } from '../game/checkIn';
import { dustIn, FIND_TEXT, progressOf, setVacuumHolder, sweep } from '../game/vacuum';
import { content } from '../content/bundle';
import { receiveGifts } from '../core/shop';
import { greet, houseCleaned, interact, maybeEvent, pendingQuestObjects } from '../game/interactions';
import { setKitchenLauncher } from '../game/kitchen';
import { setChaseLauncher, type ChaseResult } from '../game/chase';
import { christmasWelcomeIfDue, introIfNeeded, runTutorial } from '../game/onboarding';
import { emit, on } from '../game/signals';
import { maybeVisit, meetGuest, sheetFor } from '../game/visits';
import type { ContactId } from '../core/contacts';
import { inBox, ornamentOf, TREE_SPRITE } from '../core/ornaments';

/** The Christmas lights: the coloured ones twinkle in turns, the warm ones breathe. */
const LIGHT_STRANDS: Readonly<Record<string, 'chase' | 'breathe'>> = { 'gen:xmasLights': 'chase', 'gen:fairyLightsBlue': 'chase', 'gen:fairyLights': 'breathe', 'gen:fairyLightsLong': 'breathe' };
import { music } from '../audio/music';
import { hearTrack, PLACES } from '../core/placeMusic';
import { gameNow, now, store } from '../game/store';
import { ghostOnArrival, listenToGhost } from '../game/lakeGhost';
import { GHOST_SHEET_KEY, GhostStage } from './ghostStage';
import { merchantInGarden, talkToMerchant } from '../game/merchant';
import { boatPiece, crossBridge, fishPart, mouthPart } from '../game/boat';
import { partAt } from '../core/boat';
import { BOAT_LINES } from '../content/boat';
import { deepOpen } from '../core/deep';
import { goDeepFishing } from '../game/deepFishing';
import { setLineLauncher, type LineResult } from '../game/lineFight';
import { think } from '../ui/overlays';
import { BoatStage } from './boatStage';
import { BRIDGE_DEPTH, drawBridge, drawDeep, drawMouth } from './waterways';
import { BRIDGE, CANAL, CANAL_ARRIVE, CANAL_END_Y, CANAL_REEDS, MOORING } from '../world/lake';
import { DEEP_ARRIVE, DEEP_EXIT_Y, DEEP_FALLBACK, DEEP_SPOTS, ISLAND_DOCK } from '../world/deep';
import { ISLAND_ARRIVE, STUMP_FRONT } from '../world/island';
import { COLONY, COLONY_AT, ELDER, MATERIAL_PLACES, PRATO_ARRIVE, TINY_SPOTS } from '../world/meadow';
import { atStump, islandWelcomeIfDue, leavePrato, lookAtColony, pickHere, pratoWelcomeIfDue, talkToElder } from '../game/colony';
import { colonyTalk, doorWelcomeIfDue, storeroomElder, talkToJarAnt, talkToQueen, throughPortal, twinSeen } from '../game/colonyRooms';
import { COLONY_ARRIVE, colonyView, INGRESSO, JAR_ANT, PORTAL as COLONY_PORTAL_ID, QUEEN, REGINA, TWIN, TWIN_FRONT } from '../world/colony';
import { COLONY_PORTAL } from '../core/colonyPortal';
import { colonySprite, materialsOut, type Material } from '../core/colony';
import { MERCHANT_SPOT } from '../world/rooms';
import { input, type Dir } from '../input/input';
import { services } from '../services';
import { covers, DELTA, DOOR_ROW, doorAt, exitDirection, interactionAt, isSailable, isWalkable, isWater, terrainAt } from '../world/geometry';
import { caseFor, CORNERS, MUSEUM_ARRIVE, MUSEUM_ENTRANCE, swimBox } from '../world/museum';
import { CRACK_SPOT } from '../world/rooms';
import { atCrack, leaveMuseum, lookAtCase, readPlaque, museumWelcome, talkToGuide, talkToWorker } from '../game/museum';
import { spriteKey } from '../art/sprites';
import { composeRoom, homeOf } from '../core/home';
import { setArrangeLauncher, setRoomGetter } from '../game/arrange';
import { ArrangeMode } from './ArrangeMode';
import { GOLD_PEDESTALS, HALL_ARRIVE, HALL_PEDESTALS, INSECT_SPOTS, pedestalDx, pedestalDy, ROOMS, startPosition } from '../world/rooms';
import { PORTAL, PORTAL_SPOT, TROPHIES } from '../core/trophies';
import type { PieceSprite } from '../art/furniture';
import { lessMotionNow } from '../game/motion';
import { setFishingStage } from '../game/fishingCast';
import { LakeStage } from './fishingStage';
import { insectsOut } from '../core/insects';
import { ALL_INSECTS } from '../content/insects';
import { huntInsect, FIELD_HALO, fieldTexture, insectTexture } from '../game/insects';
import { mealDue } from '../core/calendar';
import { butterflies, clothes, cloudShadows, fireflies, flame, floatOnWater, grassTuft, ivy, nightGlass, ripples, steam, sunPatch, swirl, waterGlints, wind, type Ambience, type Swayer } from './ambience';
import { DEV_TOOLS } from '../devTools';
import type { Door, Placement, RoomDef, RoomId } from '../world/types';

const STEP_MS = 170;
/** the boat a tile (B held: faster, as she runs) */
const SAIL_MS = 220;
const SAIL_FAST_MS = 130;
/** a step running (B held): about twice as fast */
const RUN_MS = 95;
/** her breathing while standing still: one breath every BREATH_MS (tired: BREATH_TIRED_MS) */
const BREATH_MS = 2500;
const BREATH_TIRED_MS = 4000;
const BREATH_OUT_MS = 900;
const BREATH_AFTER_MS = 1000;
/**
 * Pieces with a flame: their light wavers instead of breathing (scenes/ambience.ts). `always`:
 * lit at any hour (the magic places); `ember`: sparks of that colour rise from it.
 */
const FLAMES: Readonly<Record<string, { always?: boolean; color?: number; ember?: number }>> = {
  'gen:brazier': { always: true, color: 0x9bc0ea, ember: 0xbff6ff },
  'gen:lakeLantern': { always: true, color: 0x9bc0ea },
  'gen:deepPost': { always: true, color: 0xffd27a },
  'gen:fireplace': { ember: 0xffd27a },
  'gen:gardenLantern': {},
  'gen:candleJar': {},
  // the Drop on its altar: a scarlet glow that never goes out
  'gen:dropAltar': { always: true, color: 0xff5a3c },
};
const GLASS_DOOR = 'gen:slidingGlass';
/** the icons of the materials of the Prato Alto (src/assets/sprites/ui/) */
const MAT_ICON: Readonly<Record<Material, string>> = { seed: 'matSeed', dew: 'matDew', petal: 'matPetal', crumb: 'matCrumb', twig: 'matTwig', resin: 'matResin' };
const ANT_CRACK = 'gen:antCrack';
const DRYING_RACK = 'gen:dryingRack';
/** the clothes under the drying rack's bar (its picture's pixels): they sway, the rack does not */
const CLOTHES = { x0: 7, x1: 42, y0: 14, y1: 29 };
/** the ivy tile of the hedge walls, still and in the wind (art/tiles.ts) */
const IVY = ['tile:hedgeMid', 'tile:hedgeMidWind1', 'tile:hedgeMidWind2'] as const;
/** pieces floating on the lake: they rock with the water */
const FLOATING: ReadonlySet<string> = new Set(['gen:lakeLily', 'gen:lakeBoat', 'gen:boatTrawler']);
/** what the wind moves at the lake: how much of the drawing, from the top (the crown, the tips of the reeds) */
const SWAYS: Readonly<Record<string, number>> = { 'gen:grassWall1': 0.45, 'gen:grassWall2': 0.45, 'gen:shoreReeds': 0.6, 'gen:lakeReeds': 0.6, 'gen:shoreOak': 0.55, 'gen:shoreBirch': 0.5, 'gen:lakePine': 0.5, 'gen:shoreLemonTree': 0.5 };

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
  /** the dusty tiles ("x,y") still to vacuum, with their drawing */
  dust: Map<string, Phaser.GameObjects.Image>;
  /** the insect out on this shore ("x,y" -> its id), caught with A */
  insects: Map<string, string>;
  /** the Prato Alto: the materials out today ("x,y" -> its place), picked with A */
  materials: Map<string, number>;
}

/** Plants droop when she stays away. */
const PLANT = /plant|monstera|cactus|fiddleFig|potGeranium|potLemon|potLavender/i;

/** The vacuum drawn in code (until the drawn sheet arrives): rows of palette letters. */
const VACUUM_COLORS: Record<string, string> = { o: '#3b2430', m: '#7fd1b9', M: '#4fa58c', l: '#c9f2e4', g: '#4a4058', c: '#d9eef5', d: '#5c5866', y: '#ffe27a', s: '#9a95a3' };
const VACUUM_ROWS: Record<'down' | 'up' | 'right', readonly string[]> = {
  down: ['...oooo...', '...oggo...', '...oooo...', '...omMo...', '...omMo...', '...omMo...', '...omMo...', '..oooooo..', '..olmmMo..', '..occcMo..', '..occcMo..', '..olmmMo..', '..oMMMMo..', '.oooooooo.', 'oddddddddo', 'odyyddsddo', 'oddddddddo', '.oooooooo.'],
  up: ['.oooooooo.', 'oddddddddo', 'odsddddddo', '.oooooooo.', '..oMMMMo..', '..olmmMo..', '..olmmMo..', '..oooooo..', '...omMo...', '...omMo...', '...omMo...', '...omMo...', '...oooo...', '...oggo...', '...oggo...', '...oooo...'],
  right: ['ooo.............', 'oggo............', 'oggmo...........', '.oomMo..........', '...omMo.........', '....omMo........', '.....omMo.......', '......omMo......', '.......oooooo...', '.......olmmMo...', '......olcccMo...', '......olcccMo...', '......oMMMMMo...', '......ooooooooo.', '.....odddddddddo', '.....oddddddyydo', '.....odddddddddo', '......ooooooooo.'],
};

/** The house: one room per screen, grid movement, Zelda-style sliding between rooms. */
export class HouseScene extends Phaser.Scene {
  private room!: LoadedRoom;
  private player!: Phaser.GameObjects.Sprite;
  /** the guest of today's visit, when in this room (see placeGuest) */
  private guest: { sprite: Phaser.GameObjects.Sprite; x: number; y: number; who: ContactId } | null = null;
  /** the room the guest is in, once welcomed (it changes now and then while she is elsewhere) */
  private guestRoom: RoomId = 'cucina';
  private guestVisit = '';
  /** the ghost of the lake (core/lakeGhost.ts decides, ghostStage.ts shows): his spot this visit */
  private ghostStage!: GhostStage;
  private ghostSpot: number | null = null;
  /** the weekend merchant, when she is in the garden on a weekend (game/merchant.ts) */
  private merchant: Phaser.GameObjects.Sprite | null = null;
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
  /** she holds the vacuum (switched on) */
  private vacuumOn = false;
  private vacuumImg!: Phaser.GameObjects.Image;
  private hum: { stop: () => void } | null = null;
  private vacuumHud!: { el: HTMLElement; fill: HTMLElement; pct: HTMLElement; room: HTMLElement };
  /** how sad the house is (days without quizzes): see core/daily.ts */
  private neglect: Neglect = 0;
  /** she is in the trawler (8/12): the boat moves on the water instead of her on the ground */
  private sailing = false;
  private boat!: BoatStage;
  /** the tile the boat is heading for while it moves */
  private sailTo: { x: number; y: number } | null = null;
  /** when she last said something about the fog (not at every bump) */
  private fogSaid = -Infinity;

  constructor() {
    super('House');
  }

  create(): void {
    this.lighting = lightingAt(gameNow());
    const start = startPosition(window.location.search);
    const def = ROOMS[start.room];
    if (!def) throw new Error(`start room ${start.room} missing`);
    this.room = this.buildRoom(def, 0, 0);
    this.ghostStage = new GhostStage(this, (x, y) => this.worldOf(x, y), () => lessMotionNow());
    this.placeGuest();
    this.placeGhost(true);
    this.placeMerchant();
    this.playerShadow = this.add.image(0, 0, this.shadowTexture(12, 5)).setOrigin(0.5, 0.5).setAlpha(0.35).setDepth(DEPTH_SHADOW + 1);
    this.player = this.add.sprite(0, 0, PLAYER_SHEET_KEY, 'down-0').setOrigin(0.5, 1);
    this.placePlayer(start.x, start.y, start.facing);
    this.boat = new BoatStage(this, () => lessMotionNow(), DEPTH_FLOOR_DECOR + 0.8);
    // the Deep Waters are crossed by boat only (?abissi starts there)
    if (start.room === 'abissi') {
      this.sailing = true;
      this.boat.board(start.facing);
    }
    this.follow();
    this.vacuumImg = this.add.image(0, 0, this.vacuumTexture('down')).setVisible(false);
    this.mountVacuumHud();
    setVacuumHolder({ holding: () => this.vacuumOn, take: () => this.takeVacuum(), putAway: () => this.putAwayVacuum() });
    // fishing at the lake happens here, in the room (scenes/fishingStage.ts)
    setFishingStage(
      new LakeStage({
        scene: this,
        player: this.player,
        facing: () => this.facing,
        tile: () => ({ x: this.tx, y: this.ty }),
        room: () => this.room,
        emote: (name) => this.showEmote(name),
        calm: () => lessMotionNow(),
        surface: DEPTH_FLOOR_DECOR + 0.5,
      }),
    );
    // a sad house: now and then she sighs (2 days away) or yawns (3)
    this.time.addEvent({
      delay: 7000,
      loop: true,
      callback: () => {
        if (this.neglect >= 2 && !this.moving && !this.sliding && !this.busy && !services().dialog.isOpen) this.showEmote(this.neglect === 3 ? 'zzz' : 'sweat');
      },
    });
    // idle blink every few seconds
    this.time.addEvent({
      delay: 3600,
      loop: true,
      callback: () => {
        if (this.moving || this.sliding || this.player.frame.name.endsWith('-breath')) return;
        this.player.setFrame(`${this.facing}-blink`);
        this.time.delayedCall(140, () => {
          if (!this.moving && !this.sliding) this.player.setFrame(`${this.facing}-0`);
        });
      },
    });
    this.breathe();
    services().toast(def.name);
    // once the personal content is unlocked (or skipped): posters, then the evening thought
    this.busy = true;
    void services()
      .ready.then(() => {
        // posters he added as presents: already hers, in the backpack (she hangs them with Arreda)
        const gifts = receiveGifts(store.state, content().shop ?? []);
        if (gifts.newly.length) {
          store.set(gifts.state);
          services().toast(gifts.newly.length === 1 ? 'C’è un regalo nello zaino: lo appendi da Arreda!' : `Ci sono ${gifts.newly.length} regali nello zaino: li appendi da Arreda!`);
        }
      })
      .then(() => this.loadPosterTextures())
      .then(() => introIfNeeded())
      .then(() => music.start(store.state.owned, this.room.def.id))
      .then(() => this.heardHere())
      .finally(() => {
        this.busy = false;
        // first time: the tutorial guides her while she plays; afterwards the usual greeting
        if (!store.state.tutorialDone) void runTutorial();
        // then, in December, his welcome to Christmas (once): it guides her to the advent calendar
        // the bell first: the Christmas welcome waits for her to open the phone
        else void this.withBusy(checkIn().then(() => greet())).then(() => maybeVisit()).then(() => {
            // the lake may speak now; the Christmas welcome waits for her to open the phone
            armLake(() => this.scene.isActive() && !this.moving && !this.sliding && !this.busy && !services().dialog.isOpen && !services().modals.active);
            return christmasWelcomeIfDue();
          });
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
    // the insect minigame, the same way: the house waits, paused
    setChaseLauncher(
      (req) =>
        new Promise((resolve) => {
          this.scene.pause();
          this.scene.launch('Chase', {
            ...req,
            onDone: (r: ChaseResult) => {
              this.scene.resume();
              resolve(r);
            },
          });
        }),
    );
    // the deep-water minigame ("Giro di lenza"), the same way
    setLineLauncher(
      (req) =>
        new Promise((resolve) => {
          this.scene.pause();
          this.scene.launch('Line', {
            ...req,
            onDone: (r: LineResult) => {
              this.scene.resume();
              resolve(r);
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
    return `${c.day}:${c.phase}|n${neglectOf(store.state, now())}|` + JSON.stringify(store.state.placed) + JSON.stringify(store.state.home) + store.state.parcels.length + [...pendingQuestObjects()].join(',') + JSON.stringify(store.state.tree.placed) + inBox(store.state).length + store.state.lightsMode + `|${store.state.visit?.guest ?? ''}:${store.state.visit?.stage ?? ''}|${store.state.insectsTaken?.ids.length ?? 0}` + `|col${store.state.colony.stage}:${store.state.colony.picked?.day ?? ''}:${store.state.colony.picked?.spots.length ?? 0}:${store.state.colony.drop}:${store.state.colony.twin}`;
  }

  private updateHint(): void {
    const idle = !this.moving && !this.sliding && !this.busy && !services().dialog.isOpen && !services().modals.active;
    let show = false;
    if (idle && this.sailing) show = this.nearSpot() || this.nearMooring() || this.nearDock();
    else if (idle) {
      const { dx, dy } = DELTA[this.facing];
      const id = interactionAt(this.room.def, this.tx + dx, this.ty + dy);
      const guestThere = this.guest && this.guest.x === this.tx + dx && this.guest.y === this.ty + dy;
      const bug = this.room.insects.has(`${this.tx + dx},${this.ty + dy}`) || this.room.materials.has(`${this.tx + dx},${this.ty + dy}`);
      // the giant grass of the Prato Alto is everywhere: no "!" at every wall
      show = Boolean((id && id !== 'muro' && id !== 'erbaPrato') || guestThere || bug || this.ghostStage.at(this.tx + dx, this.ty + dy) || this.merchantAt(this.tx + dx, this.ty + dy));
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

  /**
   * A creature in its museum case (world/museum.ts): moving inside the glass (or over an open
   * display) at its museum size; a "?" while the ants have not shown it yet.
   */
  private showExhibit(id: string, img: Phaser.GameObjects.Image, add: <O extends Phaser.GameObjects.GameObject>(o: O) => O): void {
    const c = caseFor(id);
    // the drawing's top-left corner: the case's water is measured from there
    const ox = Math.round(img.x - img.displayOriginX);
    const oy = Math.round(img.y - img.displayOriginY);
    const depth = img.depth + 0.1;
    if (!store.state.museum.shown.includes(id)) {
      add(this.add.image(ox + (c.inside.x0 + c.inside.x1) / 2, oy + (c.inside.y0 + c.inside.y1) / 2, this.questionTexture()).setDepth(depth).setAlpha(0.8));
      return;
    }
    const bug = ALL_INSECTS.find((i) => i.id === id);
    // fish: the museum drawing (two poses), the Bestiario one if it is missing
    const museum = this.textures.exists(spriteKey('museum', id));
    const tex = bug
      ? insectTexture(this, id, bug.family)
      : { a: museum ? spriteKey('museum', id) : this.museumStandIn(id, c), b: this.textures.exists(spriteKey('museum', `${id}-2`)) ? spriteKey('museum', `${id}-2`) : null };
    if (!this.textures.exists(tex.a)) return;
    // the museum drawings are cut to the size they are shown at (they fit their case's water):
    // never scaled, or the pixels of the two poses would come out uneven
    const pic = add(this.add.image(0, 0, tex.a).setDepth(depth));
    const sizeOf = (key: string) => {
      const f = this.textures.getFrame(key);
      return { w: f.width * pic.scaleX, h: f.height * pic.scaleY };
    };
    const a = sizeOf(tex.a);
    const b = tex.b ? sizeOf(tex.b) : a;
    const box = swimBox(c, { w: Math.max(a.w, b.w), h: Math.max(a.h, b.h) });
    // where its middle is now (moves smoothly); drawn with its corner on a whole pixel
    const at = { x: (box.left + box.right) / 2, y: box.y };
    const draw = () => {
      pic.setPosition(ox + Math.round(at.x - pic.displayWidth / 2) + pic.displayWidth / 2, oy + Math.round(at.y - pic.displayHeight / 2) + pic.displayHeight / 2);
    };
    draw();
    let frame = 0;
    if (tex.b)
      add(
        this.time.addEvent({
          delay: 280,
          loop: true,
          callback: () => {
            pic.setTexture((frame ^= 1) ? tex.b! : tex.a);
            draw();
          },
        }) as unknown as Phaser.GameObjects.GameObject,
      );
    if (lessMotionNow()) return;
    // swimming (or flying) from side to side in its water, turning at each end, bobbing a little
    const room = box.right - box.left;
    if (room >= 2) {
      at.x = box.left;
      add(
        this.tweens.add({
          targets: at,
          x: box.right,
          duration: 1800 + room * 60,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.inOut',
          onUpdate: draw,
          onYoyo: () => pic.setFlipX(true),
          onRepeat: () => pic.setFlipX(false),
        }) as unknown as Phaser.GameObjects.GameObject,
      );
    }
    // the bob stays inside the water: half a pixel of margin each way is not enough, so only down
    const bob = Math.min(2, Math.floor(c.inside.y1 - (box.y + Math.max(a.h, b.h) / 2)));
    if (bob >= 1) add(this.tweens.add({ targets: at, y: box.y + bob, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', onUpdate: draw }) as unknown as Phaser.GameObjects.GameObject);
  }

  /**
   * A fish with no museum drawing yet (the deep ones, 8/12): its Bestiario drawing made smaller by
   * a whole factor until it fits its case's water, each block of pixels taking its commonest
   * colour (no blur). shortcut: a stand-in, until its two museum poses are cut with
   * reference/pacchetti/museo/_comuni/slice_all.py like the lake's.
   */
  private museumStandIn(id: string, c: ReturnType<typeof caseFor>): string {
    const key = `museum-standin:${id}`;
    if (this.textures.exists(key)) return key;
    const srcKey = spriteKey('fish', id);
    if (!this.textures.exists(srcKey)) return srcKey;
    const img = this.textures.get(srcKey).getSourceImage() as HTMLImageElement;
    const room = { w: c.inside.x1 - c.inside.x0 - 6, h: c.inside.y1 - c.inside.y0 - 6 };
    const k = Math.max(1, Math.ceil(Math.max(img.width / room.w, img.height / room.h)));
    const src = document.createElement('canvas');
    src.width = img.width;
    src.height = img.height;
    const sctx = src.getContext('2d')!;
    sctx.drawImage(img, 0, 0);
    const data = sctx.getImageData(0, 0, img.width, img.height).data;
    const w = Math.ceil(img.width / k);
    const h = Math.ceil(img.height / k);
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const octx = out.getContext('2d')!;
    const px = octx.createImageData(w, h);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const count = new Map<number, number>();
        let opaque = 0;
        let cells = 0;
        for (let j = 0; j < k; j++)
          for (let i = 0; i < k; i++) {
            const sx = x * k + i;
            const sy = y * k + j;
            if (sx >= img.width || sy >= img.height) continue;
            cells++;
            const o = (sy * img.width + sx) * 4;
            if (data[o + 3]! < 128) continue;
            opaque++;
            const col = (data[o]! << 16) | (data[o + 1]! << 8) | data[o + 2]!;
            count.set(col, (count.get(col) ?? 0) + 1);
          }
        if (opaque * 2 < cells) continue;
        const col = [...count.entries()].sort((a, b) => b[1] - a[1])[0]![0];
        const o = (y * w + x) * 4;
        px.data[o] = col >> 16;
        px.data[o + 1] = (col >> 8) & 255;
        px.data[o + 2] = col & 255;
        px.data[o + 3] = 255;
      }
    octx.putImageData(px, 0, 0);
    this.textures.addCanvas(key, out);
    return key;
  }

  /** The "?" on an empty museum case. */
  private questionTexture(): string {
    const key = 'hint:question';
    if (this.textures.exists(key)) return key;
    const rows = ['.####.', '##..##', '....##', '...##.', '..##..', '..##..', '......', '..##..', '..##..'];
    const c = document.createElement('canvas');
    c.width = 6;
    c.height = 9;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    ctx.fillStyle = '#fff4dc';
    rows.forEach((r, y) => [...r].forEach((ch, x) => ch === '#' && ctx.fillRect(x, y, 1, 1)));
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

  /** The room as arranged, plus the parcels and the trophies. */
  private withPosters(def: RoomDef): RoomDef {
    // posters are pieces of the house now (hung with Arreda): composeRoom already has them
    const extra: Placement[] = [];
    // the Hall of Fame: each trophy she won stands on its pedestal
    if (def.id === 'grotta' || def.id === 'alaOro') {
      // the everyday trophies in the cave, the hard ones on the golden pedestals of the wing
      const list = TROPHIES.filter((t) => !t.hard === (def.id === 'grotta'));
      const spots = def.id === 'grotta' ? HALL_PEDESTALS : GOLD_PEDESTALS;
      list.forEach((t, i) => {
        const spot = spots[i];
        if (!spot || !store.state.trophies.includes(t.id)) return;
        // in the middle of the pedestal (sprites are drawn from the tile's left edge)
        const width = this.textures.get(furnitureTexture(this, t.sprite)).getSourceImage().width;
        extra.push({ sprite: t.sprite, x: spot.x, y: spot.y, layer: 'surface', dx: pedestalDx(width), dy: pedestalDy(def.id === 'alaOro'), depthRow: spot.y + 1, shadow: false });
      });
    }
    if (def.id === PARCEL_ROOM && store.state.parcels.length) {
      const spot = parcelSpot(def);
      if (spot) extra.push({ sprite: 'gen:parcelClosed', x: spot.x, y: spot.y, interact: 'pacco' });
    }
    return extra.length ? { ...def, placements: [...def.placements, ...extra] } : def;
  }

  /** The music of the room she walked into (core/placeMusic.ts: the places have their own). */
  private musicHere(): void {
    void music.enter(this.room.def.id, store.state.owned);
    this.heardHere();
  }

  /** Hearing a place's track in its place puts it on sale in the shop (once). */
  private heardHere(): void {
    if (music.choice !== PLACES) return;
    const next = hearTrack(store.state, this.room.def.id);
    if (next !== store.state) store.set(next);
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
    this.placeGuest();
    this.placeGhost(false);
    this.placeMerchant();
  }

  /** The weekend merchant in the garden (drawn with the room; his sheet: src/assets/merchant.png). */
  private placeMerchant(): void {
    this.merchant?.destroy();
    this.merchant = null;
    if (this.room.def.id !== 'cortile' || !merchantInGarden()) return;
    const w = this.worldOf(MERCHANT_SPOT.x, MERCHANT_SPOT.y);
    // until his drawing exists, in development only, a stand-in (the ghost's frame, warmed up)
    const real = this.textures.exists('merchant');
    if (!real && !DEV_TOOLS) return;
    const s = real ? this.add.sprite(w.x, w.y, 'merchant', 0) : this.add.sprite(w.x, w.y, GHOST_SHEET_KEY, 0).setTint(0xc08050);
    s.setOrigin(0.5, 1).setDepth(w.y + 0.1);
    if (real) {
      // he breathes: the scarf and the parcels on top move by a pixel
      if (!this.anims.exists('merchant-idle')) {
        this.anims.create({ key: 'merchant-idle', frames: this.anims.generateFrameNumbers('merchant', { frames: [0, 1] }), frameRate: 1.4, repeat: -1 });
      }
      s.play('merchant-idle');
    }
    this.room.objects.push(s);
    this.merchant = s;
  }

  private merchantAt(x: number, y: number): boolean {
    return Boolean(this.merchant?.active && x === MERCHANT_SPOT.x && y === MERCHANT_SPOT.y);
  }

  /** The ghost at the lake: decided when she arrives (`fresh`), drawn again when the room is redrawn. */
  private placeGhost(fresh: boolean): void {
    this.ghostStage.clear();
    if (this.room.def.id !== 'lago') {
      this.ghostSpot = null;
      return;
    }
    if (fresh) this.ghostSpot = ghostOnArrival();
    if (this.ghostSpot !== null) this.ghostStage.show(this.ghostSpot, (o) => this.room.objects.push(o));
  }

  // --- the guest of the day ----------------------------------------------------

  /** Their walking sheet, from the sealed content: a texture with the same frames as hers. */
  private guestTexture(who: ContactId): Promise<string | null> {
    const key = `guest:${who}`;
    if (this.textures.exists(key)) return Promise.resolve(key);
    const url = sheetFor(who);
    if (!url) return Promise.resolve(null);
    return new Promise((resolve) => {
      this.textures.once(`addtexture-${key}`, () => {
        const tex = this.textures.get(key);
        const img = tex.getSourceImage() as HTMLImageElement;
        const w = img.width / 12;
        ['down', 'left', 'up', 'right'].forEach((f, k) => [0, 1, 2].forEach((n) => tex.add(`${f}-${n}`, 0, (k * 3 + n) * w, 0, w, img.height)));
        resolve(key);
      });
      this.textures.addBase64(key, url);
    });
  }

  /** Where the guest is: at the gate in the garden, or in a room of the house, walking around. */
  private placeGuest(): void {
    this.guest?.sprite.destroy();
    this.guest = null;
    const v = store.state.visit;
    if (!v || !this.room) return;
    const def = this.room.def;
    // a new visit: once in, the guest starts from the kitchen (the front door is there)
    const key = `${v.day}:${v.guest}`;
    if (this.guestVisit !== key) {
      this.guestVisit = key;
      this.guestRoom = 'cucina';
    }
    // inside, the guest wanders: walking into a room, sometimes she finds them there
    const HOUSE: RoomId[] = ['salone', 'cucina', 'camera', 'corridoio'];
    if (v.stage === 'inside' && def.id !== this.guestRoom && HOUSE.includes(def.id) && Math.random() < 0.3) this.guestRoom = def.id;
    const room = v.stage === 'door' ? 'cortile' : this.guestRoom;
    if (def.id !== room) return;
    let spot: { x: number; y: number } | null = v.stage === 'door' ? { x: 2, y: 6 } : null;
    if (!spot) {
      const free: { x: number; y: number }[] = [];
      for (let y = 0; y < def.height; y++) for (let x = 0; x < def.width; x++) if (isWalkable(def, x, y) && !doorAt(def, x, y) && (x !== this.tx || y !== this.ty)) free.push({ x, y });
      spot = free[Math.floor(Math.random() * free.length)] ?? null;
    }
    if (!spot) return;
    const at = spot;
    const roomNow = this.room;
    void this.guestTexture(v.guest).then((key) => {
      if (!key || this.room !== roomNow || store.state.visit?.guest !== v.guest) return;
      const w = this.worldOf(at.x, at.y);
      const sprite = this.add.sprite(w.x, w.y, key, v.stage === 'door' ? 'right-0' : 'down-0').setOrigin(0.5, 1).setDepth(w.y + 0.1);
      roomNow.objects.push(sprite);
      this.guest = { sprite, x: at.x, y: at.y, who: v.guest };
      if (v.stage === 'inside') this.wander(sprite);
    });
  }

  /** A guest inside walks around now and then, a tile at a time, never through her or a door. */
  private wander(sprite: Phaser.GameObjects.Sprite): void {
    const tick = this.time.addEvent({
      delay: 1800 + Math.random() * 1600,
      loop: true,
      callback: () => {
        const g = this.guest;
        if (!g || g.sprite !== sprite || this.busy || services().modals.active || services().dialog.isOpen) return;
        const dirs: Dir[] = ['up', 'down', 'left', 'right'];
        const dir = dirs[Math.floor(Math.random() * 4)]!;
        const { dx, dy } = DELTA[dir];
        const nx = g.x + dx;
        const ny = g.y + dy;
        const def = this.room.def;
        if (Math.random() < 0.3 || !isWalkable(def, nx, ny) || doorAt(def, nx, ny) || (nx === this.tx && ny === this.ty)) return void sprite.setFrame(`${dir}-0`);
        g.x = nx;
        g.y = ny;
        const to = this.worldOf(nx, ny);
        sprite.setFrame(`${dir}-1`);
        this.time.delayedCall(STEP_MS / 2, () => sprite.active && sprite.setFrame(`${dir}-2`));
        this.tweens.add({ targets: sprite, x: to.x, y: to.y, duration: STEP_MS * 1.3, onComplete: () => sprite.active && sprite.setFrame(`${dir}-0`).setDepth(to.y + 0.1) });
      },
    });
    sprite.once('destroy', () => tick.remove());
  }

  /** when she last moved (scene time): she breathes only after standing still a moment */
  private lastMoved = 0;

  /**
   * Standing still, she breathes: head and shoulders sink by a pixel for a moment (art/breath.ts),
   * one breath every 2.5 s, a slower tired one in a neglected house. Only when nothing else is
   * going on, and never with "Meno animazioni" (game/motion.ts).
   */
  private breathe(): void {
    this.time.delayedCall(this.neglect >= 2 ? BREATH_TIRED_MS : BREATH_MS, () => {
      const still = `${this.facing}-0`;
      const calm = !this.moving && !this.sliding && !this.busy && !this.arranging && !this.vacuumOn && !services().dialog.isOpen && !services().phone.isOpen;
      if (calm && !lessMotionNow() && this.time.now - this.lastMoved >= BREATH_AFTER_MS && this.player.frame.name === still) {
        this.player.setFrame(`${this.facing}-breath`);
        this.time.delayedCall(BREATH_OUT_MS, () => {
          if (this.player.frame.name.endsWith('-breath')) this.player.setFrame(`${this.facing}-0`);
        });
      }
      this.breathe();
    });
  }

  override update(): void {
    if (this.moving || this.sliding) this.lastMoved = this.time.now;
    this.playerShadow.setPosition(this.player.x, this.player.y - 1).setVisible(!this.sailing);
    this.player.setVisible(!this.sailing);
    if (this.sailing) this.syncBoat();
    this.placeVacuum();
    this.seeThroughHud();
    this.updateHint();
    if (this.sliding) return;
    this.follow();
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
    // a tap turns her on the spot, holding walks (input/walk.ts)
    const move = nextMove(this.hold, input.dir, this.facing, this.time.now);
    this.hold = move.hold;
    if (move.act === 'turn' && input.dir) this.face(input.dir);
    else if (move.act === 'step' && input.dir) {
      if (this.sailing) this.trySail(input.dir);
      else this.tryStep(input.dir);
    }
  }

  /** the direction held, as the last read saw it (tap or hold) */
  private hold: Hold = REST;

  // --- movement -----------------------------------------------------------------

  private tryStep(dir: Dir): void {
    this.face(dir);
    const { dx, dy } = DELTA[dir];
    const nx = this.tx + dx;
    const ny = this.ty + dy;
    const def = this.room.def;
    if (this.guest && this.guest.x === nx && this.guest.y === ny) return;
    if (this.ghostStage.at(nx, ny) || this.merchantAt(nx, ny)) return;
    // a material of the Prato Alto lies there: picked with A, not walked over
    if (this.room.materials.has(`${nx},${ny}`)) return;
    if (!isWalkable(def, nx, ny)) {
      // against a wall or a piece of furniture: the nozzle still cleans the tile in front
      if (this.vacuumOn) this.sweepHere();
      return;
    }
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
    // three days away: she drags her feet; B held: she runs (not while vacuuming)
    const running = input.bHeld && !this.vacuumOn;
    const ms = this.neglect === 3 ? Math.round(STEP_MS * (running ? 0.9 : 1.4)) : running ? RUN_MS : STEP_MS;
    this.time.delayedCall(ms / 2, () => this.player.setFrame(`${this.facing}-0`));
    this.tweens.add({
      targets: this.player,
      x: to.x,
      y: to.y,
      duration: ms,
      onComplete: () => {
        this.tx = nx;
        this.ty = ny;
        this.player.setDepth(to.y + 0.1);
        this.moving = false;
        emit('moved');
        if (door) this.goThrough(door);
        else if (this.vacuumOn) this.sweepHere();
        // on the bridge over the canal: the first time, she wonders (game/boat.ts)
        else if (def.id === 'lago' && ny === BRIDGE.y && nx >= CANAL.x0 && nx <= CANAL.x1 && !store.state.boat.bridge) void this.withBusy(crossBridge());
      },
    });
  }

  private face(dir: Dir): void {
    this.facing = dir;
    if (!this.moving) this.player.setFrame(`${dir}-0`);
    if (this.sailing) this.boat.face(dir);
  }

  // --- the boat (8/12) -----------------------------------------------------------

  /** A step of the boat: only on open water (geometry isSailable); the canal leads to the Deep Waters and back. */
  private trySail(dir: Dir): void {
    this.face(dir);
    const { dx, dy } = DELTA[dir];
    const nx = this.tx + dx;
    const ny = this.ty + dy;
    const def = this.room.def;
    if (!isSailable(def, nx, ny)) {
      if (def.id === 'abissi' && terrainAt(def, nx, ny) === 'n') this.intoFog();
      return;
    }
    this.moving = true;
    this.sailTo = { x: nx, y: ny };
    const to = this.worldOf(nx, ny);
    const ms = input.bHeld ? SAIL_FAST_MS : SAIL_MS;
    this.tweens.add({
      targets: this.player,
      x: to.x,
      y: to.y,
      duration: ms,
      onComplete: () => {
        this.tx = nx;
        this.ty = ny;
        this.sailTo = null;
        this.player.setDepth(to.y + 0.1);
        this.moving = false;
        emit('moved');
        this.afterSail();
      },
    });
  }

  /** Into the forest's tunnel at the top of the canal: the Deep Waters; out of theirs at the bottom: the lake. */
  private afterSail(): void {
    const id = this.room.def.id;
    if (id === 'lago' && this.tx >= CANAL.x0 && this.tx <= CANAL.x1 && this.ty <= CANAL_END_Y) {
      logEvent('boat', 'deep');
      this.teleport('abissi', DEEP_ARRIVE.x, DEEP_ARRIVE.y, 'up', () => {
        if (store.state.tipsSeen.includes('abissi')) return;
        store.set({ ...store.state, tipsSeen: [...store.state.tipsSeen, 'abissi'] });
        void this.withBusy(think(services().hud, services().modals, BOAT_LINES.deepWelcome));
      });
    } else if (id === 'abissi' && this.ty >= DEEP_EXIT_Y) {
      logEvent('boat', 'lake');
      this.teleport('lago', CANAL_ARRIVE.x, CANAL_ARRIVE.y, 'down');
    }
  }

  /** the fog of the Deep Waters: she says so, not at every bump */
  private intoFog(): void {
    if (this.time.now - this.fogSaid < 6000) return;
    this.fogSaid = this.time.now;
    logEvent('deep', 'fog');
    void this.withBusy(think(services().hud, services().modals, BOAT_LINES.fog));
  }

  /** the boat sits within a tile of the Island's landing (8/12) */
  private nearDock(): boolean {
    return this.room.def.id === 'abissi' && Math.max(Math.abs(ISLAND_DOCK.x - this.tx), Math.abs(ISLAND_DOCK.y - this.ty)) <= 1;
  }

  /** Ashore on the Island: she steps onto its pier, the trawler moored beside it. */
  private dock(): void {
    logEvent('boat', 'island');
    this.teleport('isola', ISLAND_ARRIVE.x, ISLAND_ARRIVE.y, 'up', () => {
      this.sailing = false;
      this.boat.leave();
      void this.withBusy(islandWelcomeIfDue());
    });
  }

  /** Aboard again at the Island's pier: back on the Deep Waters, by the landing. */
  private boardFromIsland(): void {
    logEvent('boat', 'from island');
    this.teleport('abissi', ISLAND_DOCK.x, ISLAND_DOCK.y, 'down', () => {
      this.sailing = true;
      this.boat.board('down');
    });
  }

  /** the boat sits within a tile of a fishing spot of the Deep Waters */
  private nearSpot(): boolean {
    return this.room.def.id === 'abissi' && DEEP_SPOTS.some((p) => Math.max(Math.abs(p.x - this.tx), Math.abs(p.y - this.ty)) <= 1);
  }

  /** the boat is back by the pier, where it is moored */
  private nearMooring(): boolean {
    return this.room.def.id === 'lago' && Math.max(Math.abs(MOORING.x - this.tx), Math.abs(MOORING.y - this.ty)) <= 1;
  }

  /** A from the boat: a deep cast by a fishing spot, off at the pier; at the lake no fishing from it. */
  private boatAction(): void {
    if (this.nearDock()) return this.dock();
    if (this.nearSpot()) {
      this.busy = true;
      void goDeepFishing().finally(() => (this.busy = false));
      return;
    }
    if (this.nearMooring()) return this.disembark();
    const { dx, dy } = DELTA[this.facing];
    const id = interactionAt(this.room.def, this.tx + dx, this.ty + dy);
    const lines = this.room.def.id === 'lago' ? BOAT_LINES.shore : id ? (FLAVOR[id] ?? null) : null;
    if (lines) void this.withBusy(think(services().hud, services().modals, lines));
  }

  /** She gets on the trawler at the pier (A on it once it is repaired): the boat in her place. */
  private board(): void {
    this.sailing = true;
    this.refreshRoom();
    this.placePlayer(MOORING.x, MOORING.y, 'right');
    this.boat.board('right');
    logEvent('boat', 'on');
    sfx.whoosh();
    if (!store.state.tipsSeen.includes('barca')) {
      store.set({ ...store.state, tipsSeen: [...store.state.tipsSeen, 'barca'] });
      void this.withBusy(think(services().hud, services().modals, BOAT_LINES.aboard));
    }
  }

  /** Off at the pier: she stands at its end, the trawler moored again. */
  private disembark(): void {
    this.sailing = false;
    this.boat.leave();
    this.placePlayer(MOORING.x - 1, MOORING.y, 'right');
    this.refreshRoom();
    logEvent('boat', 'off');
    sfx.step();
  }

  /** The boat follows the (hidden) her: behind the bridge and in its shade while it passes under it. */
  private syncBoat(): void {
    const r = this.room;
    const inCanal = (t: { x: number; y: number }) => r.def.id === 'lago' && t.x >= CANAL.x0 && t.x <= CANAL.x1;
    const here = { x: this.tx, y: this.ty };
    const tiles = this.sailTo ? [here, this.sailTo] : [here];
    const under = tiles.some((t) => inCanal(t) && t.y >= BRIDGE.underY0 && t.y <= BRIDGE.underY1);
    const shaded = tiles.some((t) => inCanal(t) && t.y >= BRIDGE.y && t.y < BRIDGE.underY1);
    const depth = under ? r.oy + BRIDGE_DEPTH - 1 : this.player.y + 0.1;
    this.boat.sync(this.player.x, this.player.y - T / 2, this.moving, depth, shaded);
  }

  private interact(): void {
    if (this.sailing) return this.boatAction();
    const { dx, dy } = DELTA[this.facing];
    if (this.ghostStage.at(this.tx + dx, this.ty + dy)) {
      // he speaks (to the lake, not to her), then fades: gone for this visit
      this.busy = true;
      this.ghostSpot = null;
      void listenToGhost()
        .then(() => this.ghostStage.vanish())
        .finally(() => (this.busy = false));
      return;
    }
    if (this.merchantAt(this.tx + dx, this.ty + dy)) {
      this.busy = true;
      void talkToMerchant().finally(() => (this.busy = false));
      return;
    }
    if (this.guest && this.guest.x === this.tx + dx && this.guest.y === this.ty + dy) {
      // the guest turns to her
      const back: Record<Dir, Dir> = { up: 'down', down: 'up', left: 'right', right: 'left' };
      this.guest.sprite.setFrame(`${back[this.facing]}-0`);
      this.busy = true;
      void meetGuest().finally(() => (this.busy = false));
      return;
    }
    const mat = this.room.materials.get(`${this.tx + dx},${this.ty + dy}`);
    if (mat !== undefined) {
      this.busy = true;
      void pickHere(mat).finally(() => (this.busy = false));
      return;
    }
    const bug = this.room.insects.get(`${this.tx + dx},${this.ty + dy}`);
    if (bug) {
      this.busy = true;
      void huntInsect(bug)
        .then(() => this.refreshRoom())
        .finally(() => (this.busy = false));
      return;
    }
    const id = interactionAt(this.room.def, this.tx + dx, this.ty + dy);
    if (!id) return;
    // a part of the boat waits at the canal's mouth: the cast is for it (game/boat.ts)
    const part = id === 'lago' && this.room.def.id === 'lago' ? mouthPart(this.tx + dx, this.ty + dy) : null;
    if (part) {
      this.busy = true;
      void fishPart(part)
        .then(() => this.refreshRoom())
        .finally(() => (this.busy = false));
      return;
    }
    // the trawler (stage 3): A on it and she is aboard
    if (id === 'barcaLago' && deepOpen(store.state)) return this.board();
    if (id === 'barcaIsola') return this.boardFromIsland();
    if (id === 'portale') return this.teleport('grotta', HALL_ARRIVE.x, HALL_ARRIVE.y, 'down');
    if (id === 'portaleRitorno') return this.backThrough(PORTAL, PORTAL_SPOT);
    if (id === 'portaleLago') {
      this.teleport('lago', LAKE_ARRIVE.x, LAKE_ARRIVE.y, 'down');
      // the first time: he explains the lake, once she is there
      this.time.delayedCall(900, () => {
        this.busy = true;
        void lakeWelcomeIfDue().finally(() => (this.busy = false));
      });
      return;
    }
    if (id === 'portaleLagoRitorno') return this.backThrough(LAKE_PORTAL, LAKE_PORTAL_SPOT);
    // the ants' museum (game/museum.ts)
    const museum = this.museumAction(id, this.tx + dx, this.ty + dy);
    if (museum) {
      this.busy = true;
      void museum.finally(() => (this.busy = false));
      return;
    }
    this.busy = true;
    void interact(id)
      .then(() => id === 'barcaLago' && this.refreshRoom())
      .then(() => emit('interacted'))
      .then(() => maybeEvent())
      .then(() => maybeVisit())
      .finally(() => (this.busy = false));
  }

  /** The crack, the cases, the guide ant, the way home: null for anything else. */
  private museumAction(id: string, x: number, y: number): Promise<void> | null {
    if (id === 'fessura') return atCrack().then((go) => (go ? this.shrinkInto(MUSEUM_ENTRANCE, MUSEUM_ARRIVE, museumWelcome) : undefined));
    // the Island's stump and the Prato Alto behind it (8/12): the same shrinking, the same growing back
    if (id === 'fessuraCeppo') return atStump().then((go) => (go ? this.shrinkInto('prato', PRATO_ARRIVE, pratoWelcomeIfDue) : undefined));
    if (id === 'fessuraPrato') return leavePrato().then((go) => (go ? this.growOut('isola', STUMP_FRONT) : undefined));
    if (id === ELDER) return this.room.def.id === 'coloniaMagazzino' ? storeroomElder() : talkToElder();
    // the colony's door: in once it stands again (stage 1), the old ruin before
    if (id === COLONY) return store.state.colony.stage >= 1 ? new Promise((resolve) => this.teleport(INGRESSO, COLONY_ARRIVE.x, COLONY_ARRIVE.y, COLONY_ARRIVE.facing, () => void doorWelcomeIfDue().finally(() => resolve()), false)) : lookAtColony();
    if (id === QUEEN) return talkToQueen();
    if (id === JAR_ANT) return talkToJarAnt(this.room.def.id === REGINA ? 'regina' : 'museo').then((said) => (said ? this.refreshRoom() : talkToWorker('barattolo')));
    // the portal for the colony (core/colonyPortal.ts): home -> the Island, its twin -> home
    if (id === COLONY_PORTAL_ID)
      return throughPortal().then(({ go, firstTime }) => {
        if (go) this.teleport('isola', TWIN_FRONT.x, TWIN_FRONT.y, 'down', firstTime ? () => void twinSeen() : undefined);
      });
    if (id === TWIN) return throughPortal().then(({ go }) => (go ? this.backThrough(COLONY_PORTAL.sprite, { room: 'salone', x: 2, y: 5 }) : undefined));
    const talk = colonyTalk(id);
    if (talk) return talk;
    // the way home: the arch of the entrance, or the crack at the far end of a hall
    if (id === 'uscitaMuseo' || id === 'fessuraMuseo') return leaveMuseum().then((go) => (go ? this.growOut(CRACK_SPOT.room, CRACK_SPOT) : undefined));
    if (id === 'formicaGuida') return talkToGuide();
    if (id.startsWith('formicaMuseo:')) return talkToWorker(id.slice('formicaMuseo:'.length));
    if (id === 'targaSala') {
      const corner = CORNERS[this.room.def.id]?.find((c) => x >= c.x0 && x < c.x1 && y >= c.y0 && y < c.y1);
      return corner ? readPlaque(corner.hall) : null;
    }
    if (id === 'vetrina') {
      const p = this.room.def.placements.find((q) => q.exhibit && covers(q, x, y));
      return p?.exhibit ? lookAtCase(p.exhibit) : null;
    }
    return null;
  }

  /** She eats the portion: she shrinks to nothing in front of the crack and is in the small world (the museum, the Prato Alto). */
  private shrinkInto(room: RoomId, at: { readonly x: number; readonly y: number }, welcome: () => Promise<void>): Promise<void> {
    return new Promise((resolve) => {
      sfx.sparkle();
      const done = () => {
        this.teleport(room, at.x, at.y, room === 'prato' ? 'up' : 'down', () => {
          this.player.setScale(1);
          this.busy = true;
          void welcome().finally(() => {
            this.busy = false;
            resolve();
          });
        });
      };
      if (lessMotionNow()) return done();
      this.tweens.add({ targets: this.player, scaleX: 0.15, scaleY: 0.15, duration: 700, ease: 'Back.easeIn', onComplete: done });
    });
  }

  /** Out of the small world: back in front of its crack (the kitchen's, the stump's), growing back to her size. */
  private growOut(room: RoomId, at: { readonly x: number; readonly y: number }): Promise<void> {
    return new Promise((resolve) => {
      this.teleport(room, at.x, at.y, 'down', () => {
        if (lessMotionNow()) return resolve();
        this.player.setScale(0.15);
        sfx.sparkle();
        this.tweens.add({ targets: this.player, scaleX: 1, scaleY: 1, duration: 600, ease: 'Back.easeOut', onComplete: () => resolve() });
      });
    });
  }

  // --- rooms -------------------------------------------------------------------

  private goThrough(door: Door): void {
    const target = ROOMS[door.to];
    if (!target) return;
    if (target.terrain) return this.teleport(door.to, door.arrive.x, door.arrive.y, door.arrive.facing, undefined, false);
    this.lighting = lightingAt(gameNow());
    const dir = exitDirection(this.room.def, door);
    const cam = this.cameras.main;
    const { dx, dy } = DELTA[dir];
    // the next room's region, just past the edge of the screen on the way out (a big room going
    // left or up ends there); across the way out, lined up so that the camera only slides along it
    const size = { w: target.width * T, h: target.height * T };
    const view = cameraFor(size, SCREEN_PX, { x: door.arrive.x * T + T / 2, y: (door.arrive.y + 1) * T - HEAD });
    const along = (scroll: number, d: number, screen: number, room: number) => (d > 0 ? scroll + screen : scroll - Math.max(screen, room));
    const regionX = dx ? along(cam.scrollX, dx, GAME_WIDTH, size.w) : cam.scrollX - view.x;
    const regionY = dy ? along(cam.scrollY, dy, GAME_HEIGHT, size.h) : cam.scrollY - view.y;

    const old = this.room;
    logEvent('room', target.id);
    this.room = this.buildRoom(target, regionX, regionY);
    this.musicHere();
    this.placeGuest();
    this.placeGhost(true);
    this.placeMerchant();
    const arrive = this.worldOf(door.arrive.x, door.arrive.y);

    this.sliding = true;
    sfx.door();
    this.player.setDepth(DEPTH_TINT - 1);
    this.player.setFrame(`${dir}-1`);
    this.tweens.add({ targets: cam, scrollX: regionX + view.x, scrollY: regionY + view.y, duration: SLIDE_MS, ease: 'Sine.easeInOut' });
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
        if (this.vacuumOn) {
          this.updateVacuumHud();
          this.sweepHere();
        } else this.noticeDust();
      },
    });
  }

  /** Through the magic portal: a flash, and she is in the other room. */
  /** Back home through a portal: in front of it, wherever she moved it. */
  private backThrough(sprite: string, spot: { readonly room: string; readonly x: number; readonly y: number }): void {
    const home = homeOf(store.state.home, ROOMS);
    const portal = home.placed.find((p) => p.sprite === sprite);
    const room = (portal?.room ?? spot.room) as RoomId;
    const def = composeRoom(ROOMS[room] as RoomDef, home, ROOMS);
    const px = portal?.x ?? spot.x;
    const py = portal?.y ?? spot.y;
    const near = [[px, py + 1], [px + 1, py + 1], [px - 1, py], [px + 2, py], [px, py - 1]].find(([x, y]) => isWalkable(def, x!, y!));
    const at = near ?? [def.doors[0]!.x, def.doors[0]!.y];
    this.teleport(room, at[0]!, at[1]!, 'down');
  }

  private teleport(to: RoomId, x: number, y: number, facing: Dir, after?: () => void, magic = true): void {
    const target = ROOMS[to];
    if (!target || this.sliding) return;
    this.sliding = true;
    if (magic) sfx.sparkle();
    else sfx.door();
    const cam = this.cameras.main;
    cam.fadeOut(350, 200, 170, 255);
    cam.once('camerafadeoutcomplete', () => {
      const old = this.room;
      this.lighting = lightingAt(gameNow());
      logEvent('room', target.id);
      this.room = this.buildRoom(target, old.regionX, old.regionY);
      this.musicHere();
      for (const o of old.objects) o.destroy();
      this.placeGuest();
      this.placeGhost(true);
      this.placeMerchant();
      this.placePlayer(x, y, facing);
      this.follow();
      cam.fadeIn(350, 200, 170, 255);
      this.sliding = false;
      services().toast(target.name);
      after?.();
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

  /**
   * The camera on her room: still on a room that fits the screen, following her (never past the
   * edges) in a bigger one.
   */
  private follow(): void {
    const r = this.room;
    const size = { w: r.def.width * T, h: r.def.height * T };
    const at = cameraFor(size, SCREEN_PX, { x: this.player.x - r.ox, y: this.player.y - HEAD - r.oy });
    const cam = this.cameras.main;
    if (cam.scrollX !== r.regionX + at.x || cam.scrollY !== r.regionY + at.y) cam.setScroll(r.regionX + at.x, r.regionY + at.y);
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
    // three days away: she looks a bit pale
    if (k <= 0) {
      if (this.neglect === 3) this.player.setTint(0xe6dcd6);
      else this.player.clearTint();
    }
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
    const composed = this.withPosters(composeRoom(baseDef, homeOf(store.state.home, ROOMS), ROOMS, this.hiddenUid ?? undefined));
    // the lake: the moored trawler is not there while she sails it, the canal's reeds go with the trawler
    const lakeDef: RoomDef =
      composed.id === 'lago'
        ? { ...composed, placements: composed.placements.filter((p) => !(this.sailing && p.interact === 'barcaLago') && !(p.interact === CANAL_REEDS && deepOpen(store.state))) }
        : composed;
    // the colony's rooms and those its people left (world/colony.ts): caved-in passages, who is where
    const def = colonyView(lakeDef, store.state);
    const pending = pendingQuestObjects();
    this.neglect = neglectOf(store.state, now());
    // a small room sits in the middle of its screen; a big one starts at the region's corner
    const at = roomOrigin({ w: def.width, h: def.height }, SCREEN_TILES);
    const ox = regionX + at.x * T;
    const oy = regionY + at.y * T;
    const objects: Phaser.GameObjects.GameObject[] = [];
    const add = <O extends Phaser.GameObjects.GameObject>(o: O): O => {
      objects.push(o);
      return o;
    };
    // the room's signs of life (scenes/ambience.ts); still with "Meno animazioni"
    const amb: Ambience = { scene: this, add, glowKey: this.glowTexture(), depth: { floorDecor: DEPTH_FLOOR_DECOR, glow: DEPTH_GLOW }, calm: lessMotionNow() };
    const glassTiles: number[] = [];

    // what the wind moves in this room (outdoors): one gust crosses them all
    const swayers: Swayer[] = [];
    // a map with no walls (the lake): its ground is one painted picture (art/lakeGround.ts)
    if (def.terrain) add(this.add.image(ox, oy, this.groundTexture(def.id, def.terrain, def.palette)).setOrigin(0, 0).setDepth(DEPTH_TILES));
    for (let y = 0; y < (def.terrain ? 0 : def.height); y++) {
      for (let x = 0; x < def.width; x++) {
        const tile = this.tileFor(def, x, y);
        const img = add(this.add.image(ox + x * T, oy + y * T, `tile:${tile}`).setOrigin(0, 0).setDepth(DEPTH_TILES));
        if (tile === 'hedgeMid') swayers.push(ivy(img, IVY));
      }
    }
    // the dust to vacuum (on the floor, over the rugs)
    const dust = new Map<string, Phaser.GameObjects.Image>();
    for (const key of dustIn(def.id)) {
      const [x, y] = key.split(',').map(Number) as [number, number];
      dust.set(key, add(this.add.image(ox + x * T, oy + y * T, this.dustTexture((x * 5 + y * 3) % 3)).setOrigin(0, 0).setDepth(DEPTH_FLOOR_DECOR + 0.2)));
    }
    // days away: cobwebs in the top corners (indoors)
    if (this.neglect >= 2 && !def.wall && !def.terrain) {
      add(this.add.image(ox + T, oy, this.cobwebTexture()).setOrigin(0, 0).setDepth(DEPTH_WALL_DECOR + 1).setAlpha(0.85));
      add(this.add.image(ox + (def.width - 1) * T, oy, this.cobwebTexture()).setOrigin(1, 0).setFlipX(true).setDepth(DEPTH_WALL_DECOR + 1).setAlpha(0.85));
    }
    // soft shadow the back wall casts on the floor
    if (!def.terrain) add(this.add.rectangle(ox + T, oy + WALL_ROWS * T, (def.width - 2) * T, 5, SHADOW_COLOR, 0.22).setOrigin(0, 0).setDepth(DEPTH_SHADOW));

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
      // the boat at the pier: its drawing follows its repairs (game/boat.ts)
      // a drawing still to come (the Deep Waters' rocks and reeds): the lake's in its place
      const fallback = DEEP_FALLBACK[p.sprite] && !hasSprite('furniture', p.sprite.slice(4)) ? DEEP_FALLBACK[p.sprite]! : p.sprite;
      // the old colony of the Prato Alto: its drawing follows the stages rebuilt (core/colony.ts)
      const drawn = p.interact === COLONY ? (colonySprite(store.state.colony.stage) as PieceSprite) : fallback;
      const img = add(this.add.image(0, 0, furnitureTexture(this, p.interact === 'barcaLago' ? boatPiece() : drawn, p.tint)));
      // every stage in the middle of the same footprint (the last drawing is narrower)
      const dx = (p.dx ?? 0) + (p.interact === COLONY ? Math.round((COLONY_AT.w * T - img.width) / 2) : 0);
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
        // lights hang over the pictures and the windows
        img.setOrigin(0, 0).setPosition(ox + p.x * T + dx, oy + p.y * T + dy).setDepth(DEPTH_WALL_DECOR + (p.overlay ? 2 : 0));
      } else if (layer === 'floor') {
        img.setOrigin(0, 0).setPosition(ox + p.x * T + dx, oy + p.y * T + dy).setDepth(DEPTH_FLOOR_DECOR);
      } else {
        const bottom = oy + (p.y + (p.h ?? 1)) * T;
        img.setOrigin(0, 1).setPosition(ox + p.x * T + dx, bottom + dy).setDepth(p.depthRow !== undefined ? oy + p.depthRow * T : bottom);
        if (p.shadow ?? true) this.addShadow(p, img, add);
      }
      // days away: the plants droop and lose their colour
      if (this.neglect >= 1 && (PLANT.test(p.sprite) || p.interact === 'pianta')) img.setTint(0xcfc08a).setScale(1, this.neglect >= 2 ? 0.86 : 0.93);
      const strand = LIGHT_STRANDS[p.sprite];
      const fire = FLAMES[p.sprite];
      if (strand) this.animateLights(img, p, strand, add);
      // underground (the ants' colony) the lights are always lit: there is no day down there
      else if (fire && p.light && (fire.always || this.lighting.lampsOn || def.wall === 'earth')) flame(amb, img.x - img.displayOriginX + p.light.cx, img.y - img.displayOriginY + p.light.cy, p.light.r, fire.color ?? 0xffc46a, 0.55, fire.ember);
      else if (p.light && (this.lighting.lampsOn || def.wall === 'earth')) this.addGlow(img.x - img.displayOriginX + p.light.cx, img.y - img.displayOriginY + p.light.cy, p.light.r, add);
      if (p.sprite === GLASS_DOOR) {
        if (this.lighting.windowsNight) nightGlass(amb, img);
        else glassTiles.push(p.x);
      }
      if (p.sprite === DRYING_RACK) swayers.push(clothes(amb, img, CLOTHES));
      // by the lake the wind moves the reeds and the crowns of the trees
      const sway = def.terrain ? SWAYS[drawn] : undefined;
      if (sway) swayers.push(clothes(amb, img, { x0: 0, x1: img.width, y0: 0, y1: Math.round(img.height * sway) }));
      // the lake's portal is one picture: its water turns in code (the cave's has four frames); its gem
      // sits in the top 8 rows
      if (p.sprite === LAKE_PORTAL) swirl(amb, img, 8);
      if (FLOATING.has(p.sprite)) floatOnWater(amb, img);
      if (p.sprite === TREE_SPRITE) this.decorateTree(img, add);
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
      if (p.exhibit) this.showExhibit(p.exhibit, img, add);
      // the guide ant shifts from foot to foot, the Decana breathes, the queen breathes slowly (their second pose, when drawn)
      const ant = p.sprite === 'gen:antGuide' || p.sprite === 'gen:antElder' || p.sprite === 'gen:antQueen' ? p.sprite.slice(4) : null;
      if (ant && this.textures.exists(spriteKey('furniture', `${ant}-2`))) {
        const a = spriteKey('furniture', ant);
        const b = spriteKey('furniture', `${ant}-2`);
        let frame = 0;
        const slow = ant === 'antQueen';
        add(this.time.addEvent({ delay: slow ? 1400 : 600, loop: true, callback: () => img.setTexture((frame ^= 1) ? b : a) }) as unknown as Phaser.GameObjects.GameObject);
      }
      // the crack in the skirting board: a faint violet light, brighter once she has magic dust
      if (p.sprite === ANT_CRACK) this.addGlow(img.x + 8, img.y + 8, store.state.magic.dust > 0 || store.state.magic.gifted ? 22 : 14, add, 0xb070ff, 0.6);
    }

    // the legendary fish: beams of pale light fall from above on their corner, slowly breathing
    const giants = CORNERS[def.id]?.find((c) => c.hall === 'museoGiganti');
    if (giants) {
      const x0 = ox + giants.x0 * T;
      const w = (giants.x1 - giants.x0) * T;
      const y0 = oy + WALL_ROWS * T;
      const y1 = oy + giants.y1 * T;
      [0.18, 0.5, 0.8].forEach((at, k) => {
        const g = add(this.add.graphics().setDepth(DEPTH_TINT - 1).setBlendMode(Phaser.BlendModes.ADD));
        const top = Math.round(x0 + w * at);
        // a slanted band, wider at the floor: flat colour, no gradient (Art Bible)
        g.fillStyle(0x9fd8ff, 1).fillPoints([new Phaser.Math.Vector2(top, y0), new Phaser.Math.Vector2(top + 22, y0), new Phaser.Math.Vector2(top + 58, y1), new Phaser.Math.Vector2(top + 12, y1)], true);
        g.setAlpha(0.07);
        if (!lessMotionNow()) this.tweens.add({ targets: g, alpha: 0.13, duration: 2600 + k * 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: k * 900 });
      });
    }

    // windows glow in daylight, and the sun lies on the floor below them (morning: it leans
    // right; afternoon: left)
    if (!this.lighting.windowsNight) {
      const side = store.state.calendar.phase === 'pomeriggio' ? -1 : 1;
      for (const x of def.windows ?? []) {
        this.addGlow(ox + x * T + 8, oy + T + 2, 34, add, 0xfff4dc, 0.35);
        sunPatch(amb, ox + x * T + 2, oy + WALL_ROWS * T, 12, side);
      }
      for (const x of glassTiles) sunPatch(amb, ox + x * T + 3, oy + WALL_ROWS * T, 10, side);
    }
    // the ants' colony (11/12): warm spores in the air, the corners a little darker (a veil, the drawings untouched)
    if (def.wall === 'earth') {
      fireflies(amb, { x: ox + 2 * T, y: oy + WALL_ROWS * T, w: (def.width - 4) * T, h: (def.height - WALL_ROWS - 2) * T }, 3);
      this.earthShade(ox, oy, def.width * T, def.height * T, add);
    }
    // the garden at night: fireflies over the flower beds, the warm light of home by its door
    if (def.id === 'cortile' && this.lighting.windowsNight) {
      fireflies(amb, { x: ox + T, y: oy + T, w: (def.width - 2) * T, h: 3 * T }, 7);
      const home = def.doors.find((d) => d.to === 'cucina');
      if (home) this.addGlow(ox + home.x * T + 8, oy + home.y * T + 4, 40, add, 0xffc46a, 0.5);
    }
    // the garden by day: butterflies over the beds and the patio, clouds passing over
    if (def.id === 'cortile' && !this.lighting.windowsNight) {
      butterflies(amb, { x: ox + T, y: oy + T, w: (def.width - 2) * T, h: 6 * T }, DEPTH_TINT - 2);
      cloudShadows(amb, { x: ox, y: oy, w: def.width * T, h: def.height * T }, DEPTH_TINT - 3);
    }
    // open water glints here and there
    const water = def.water;
    if (water) {
      const spot = () => {
        for (let i = 0; i < 20; i++) {
          const tx = water.x0 + Math.floor(Math.random() * (water.x1 - water.x0));
          const ty = water.y0 + Math.floor(Math.random() * (water.y1 - water.y0));
          if (isWater(def, tx, ty)) return { x: ox + tx * T + 2 + Math.random() * 12, y: oy + ty * T + 2 + Math.random() * 12 };
        }
        return { x: ox + water.x0 * T + 4, y: oy + water.y0 * T + 4 };
      };
      waterGlints(amb, spot, 4, DEPTH_FLOOR_DECOR + 0.6);
    }
    // the meadow by the lake: tufts of grass here and there (the same places every time)
    if (def.floor[0]?.startsWith('floorMeadow') && !def.terrain) {
      for (let y = WALL_ROWS; y < def.height; y++) {
        for (let x = 0; x < def.width; x++) {
          const h = (x * 73 + y * 151 + x * y * 7) % 100;
          // only on open meadow: not on the pier (a bridge over the water), not under furniture
          if (h >= 45 || !this.tileFor(def, x, y).startsWith('floorMeadow') || def.placements.some((p) => p.bridge && x >= p.x && x < p.x + (p.w ?? 1) && y >= p.y && y < p.y + (p.h ?? 1)) || !isWalkable(def, x, y)) continue;
          swayers.push(grassTuft(amb, ox + x * T + 2 + (h % 12), oy + y * T + 8 + (h % 8), DEPTH_FLOOR_DECOR + 0.3));
        }
      }
    }
    if (def.terrain) this.lakeLife(def, ox, oy, amb, swayers);
    // the bridge over the canal, in layers; the Deep Waters' fog, Island and fishing spots
    if (def.id === 'lago') drawBridge(amb, ox, oy);
    if (def.id === 'lago') drawMouth(amb, ox, oy, partAt(store.state, 'mouth'));
    if (def.id === 'abissi' && def.terrain) drawDeep(amb, def.terrain, ox, oy, DEPTH_TINT - 1);
    wind(amb, swayers, ox);
    // a meal is due: a wisp of steam over the stove
    const stove = def.id === 'cucina' ? def.placements.find((p) => p.interact === 'fornelli') : undefined;
    // (the burners are drawn in the counter's picture, on the left edge of the stove's tile)
    if (stove && mealDue(store.state.calendar)) steam(amb, ox + stove.x * T - 2, oy + stove.y * T - 6, DEPTH_TINT - 1);

    // time-of-day tint over the whole screen region: only out in the garden (indoors never dark)
    const look = roomLighting(this.lighting, def.id);
    if (look.tintAlpha > 0) {
      add(
        this.add
          .rectangle(regionX, regionY, Math.max(GAME_WIDTH, def.width * T), Math.max(GAME_HEIGHT, def.height * T), look.tint, look.tintAlpha)
          .setOrigin(0, 0)
          .setBlendMode(Phaser.BlendModes.MULTIPLY)
          .setDepth(DEPTH_TINT),
      );
    }
    // the insect out on this shore now (core/insects.ts): hovering, fluttering, A to catch it. In
    // the Prato Alto the Minuscoli (8/12), drawn whole: she is as small as they are
    const insects = new Map<string, string>();
    const prato = def.id === 'prato';
    const spots = prato ? TINY_SPOTS : INSECT_SPOTS;
    for (const here of def.id === 'lago' || prato ? insectsOut(store.state, prato ? 'prato' : 'lago') : []) {
      const spot = spots[here.shore];
      if (!spot) continue;
      const sp = ALL_INSECTS.find((i) => i.id === here.id);
      if (sp) {
        insects.set(`${spot.x},${spot.y}`, sp.id);
        const flies = sp.flies ?? (sp.family !== 'beetles' && sp.family !== 'hoppers' && sp.family !== 'tiny');
        const cx = ox + spot.x * T + T / 2;
        const cy = oy + spot.y * T + T - 2;
        const tex = prato ? insectTexture(this, sp.id, sp.family) : fieldTexture(this, sp.id, sp.family);
        const shadow = add(this.add.ellipse(cx, cy, 8, 3, SHADOW_COLOR, 0.25).setDepth(DEPTH_FLOOR_DECOR + 0.4));
        const bug = add(this.add.image(cx, flies ? cy - 6 : cy, tex.a).setOrigin(0.5, 1).setDepth(oy + spot.y * T + T + 0.2));
        // every insect she can catch has the twinkle of the things to do (the same as in the house),
        // over its head and following it: the butterflies that are only scenery have none
        const spark = add(this.add.image(bug.x + 5, bug.y - bug.height - 2, this.sparkleTexture()).setDepth(DEPTH_TINT + 5));
        if (!lessMotionNow()) add(this.tweens.add({ targets: spark, alpha: 0.35, scale: 0.75, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: Math.random() * 400 }) as unknown as Phaser.GameObjects.GameObject);
        const keepOver = () => {
          if (!bug.active || !spark.active) return void this.events.off('update', keepOver);
          spark.setPosition(Math.round(bug.x + 5), Math.round(bug.y - bug.height - 2));
        };
        this.events.on('update', keepOver);
        // the halo of its rarity, behind it and following it; the legendary one breathes
        const halo = FIELD_HALO[sp.kind];
        if (halo) {
          const glow = add(this.add.image(bug.x, bug.y - bug.height / 2, this.glowTexture()).setScale(Math.max(26, bug.width + 10) / 64).setTint(halo.color).setAlpha(halo.alpha).setBlendMode(Phaser.BlendModes.ADD).setDepth(bug.depth - 0.01));
          bug.on('destroy', () => glow.destroy());
          const follow = () => {
            if (!bug.active || !glow.active) return void this.events.off('update', follow);
            glow.setPosition(bug.x, bug.y - bug.height / 2);
          };
          this.events.on('update', follow);
          if (sp.kind === 'leggendario' && !lessMotionNow()) add(this.tweens.add({ targets: glow, alpha: 0.25, scale: 22 / 64, duration: 1300, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) as unknown as Phaser.GameObjects.GameObject);
        }
        // two poses when there are two drawings; the ones that fly also drift and bob over their spot
        let frame = 0;
        if (tex.b) add(this.time.addEvent({ delay: flies ? 160 : 260, loop: true, callback: () => bug.setTexture((frame ^= 1) ? tex.b! : tex.a) }) as unknown as Phaser.GameObjects.GameObject);
        if (flies && !lessMotionNow()) {
          add(this.tweens.add({ targets: bug, y: cy - 9, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) as unknown as Phaser.GameObjects.GameObject);
          add(this.tweens.add({ targets: [bug, shadow], x: cx + 4, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) as unknown as Phaser.GameObjects.GameObject);
        } else if (!lessMotionNow()) {
          add(this.tweens.add({ targets: bug, x: cx + 2, duration: 900, yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [2] }) as unknown as Phaser.GameObjects.GameObject);
        }
      }
    }
    // the materials of the Prato Alto out today (core/colony.ts): on the ground, bobbing a little
    const materials = new Map<string, number>();
    if (prato)
      for (const m of materialsOut(store.state, now())) {
        const place = MATERIAL_PLACES[m.spot];
        if (!place) continue;
        materials.set(`${place.x},${place.y}`, m.spot);
        const cx = ox + place.x * T + T / 2;
        const bottom = oy + (place.y + 1) * T - 1;
        add(this.add.ellipse(cx, bottom - 1, 12, 4, SHADOW_COLOR, 0.25).setDepth(DEPTH_FLOOR_DECOR + 0.4));
        const icon = add(this.add.image(cx, bottom - 2, spriteKey('ui', MAT_ICON[m.mat])).setOrigin(0.5, 1).setDepth(bottom + 0.2));
        const spark = add(this.add.image(cx + 6, bottom - icon.height - 3, this.sparkleTexture()).setDepth(DEPTH_TINT + 5));
        if (!lessMotionNow()) {
          add(this.tweens.add({ targets: icon, y: bottom - 4, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut', delay: m.spot * 130 }) as unknown as Phaser.GameObjects.GameObject);
          add(this.tweens.add({ targets: spark, alpha: 0.35, scale: 0.75, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: m.spot * 90 }) as unknown as Phaser.GameObjects.GameObject);
        }
      }
    return { def, ox, oy, objects, regionX, regionY, dust, insects, materials };
  }

  // --- the vacuum ---------------------------------------------------------------

  /** rooms whose dust she already noticed today ("<game day>:<room>") */
  private noticed = new Set<string>();

  /** Coming into a dusty room (without the vacuum): a quick thought, once a day per room. */
  private noticeDust(): void {
    const id = this.room.def.id;
    const key = `${store.state.calendar.day}:${id}`;
    if (!this.room.dust.size || this.noticed.has(key) || this.busy || services().dialog.isOpen) return;
    this.noticed.add(key);
    const where = id === 'camera' ? "L'aspirapolvere è qui, nel ripostiglio dietro l'armadio." : "L'aspirapolvere è nel ripostiglio, dietro l'armadio in camera.";
    void this.withBusy(new Promise<void>((resolve) => services().dialog.show(['Wow, questa stanza è proprio impolverata…', `Forse dovrei passare l'aspirapolvere. ${where}`], resolve)));
  }

  private takeVacuum(): void {
    if (this.vacuumOn) return;
    this.vacuumOn = true;
    this.hum = vacuumHum();
    this.vacuumImg.setVisible(true);
    this.vacuumHud.el.classList.remove('hidden');
    this.refreshRoom(); // the nook stops sparkling
    this.updateVacuumHud();
    this.sweepHere();
  }

  private putAwayVacuum(): void {
    if (!this.vacuumOn) return;
    this.vacuumOn = false;
    this.hum?.stop();
    this.hum = null;
    this.vacuumImg.setVisible(false);
    this.vacuumHud.el.classList.add('hidden');
    this.refreshRoom();
  }

  /** The vacuum in her hands, on the side she faces; it rocks while she walks. */
  private placeVacuum(): void {
    if (!this.vacuumOn) return;
    const p = this.player;
    const f = this.facing;
    const rock = this.moving ? Math.round(Math.sin(this.time.now / 40)) : 0;
    const img = this.vacuumImg.setTexture(this.vacuumTexture(f === 'left' ? 'right' : f)).setFlipX(f === 'left');
    if (f === 'down') img.setOrigin(0.5, 1).setPosition(p.x + 3, p.y + 4 + rock).setDepth(p.depth + 0.01);
    else if (f === 'up') img.setOrigin(0.5, 1).setPosition(p.x + 6, p.y - 7 + rock).setDepth(p.depth - 0.01);
    else if (f === 'right') img.setOrigin(0, 1).setPosition(p.x - 2 + rock, p.y + 1).setDepth(p.depth + 0.01);
    else img.setOrigin(1, 1).setPosition(p.x + 2 - rock, p.y + 1).setDepth(p.depth + 0.01);
  }

  /** Where the dust goes: the nozzle on the floor, in front of her. */
  private nozzle(): { x: number; y: number } {
    const { dx, dy } = DELTA[this.facing];
    return { x: this.player.x + dx * 10, y: this.player.y - 2 + (dy > 0 ? 4 : dy < 0 ? -14 : 0) };
  }

  /** Cleans the tile she stands on and the one in front (where the nozzle is). */
  private sweepHere(): void {
    const room = this.room;
    if (!room.dust.size) return;
    const { dx, dy } = DELTA[this.facing];
    const keys = [`${this.tx + dx},${this.ty + dy}`, `${this.tx},${this.ty}`].filter((k) => room.dust.has(k));
    if (!keys.length) return;
    const r = sweep(room.def.id, keys);
    sfx.suck();
    for (const k of keys) this.suckTile(room, k, 0);
    let wait = 0;
    for (const f of r.found) {
      const ing = f.ingredient ? INGREDIENTS[f.ingredient]?.name : null;
      this.time.delayedCall(wait, () => {
        sfx.coin();
        this.showEmote('sparkles');
        this.popFound(room, f.tile, f.kind);
        services().toast(ing ? `${ing}! ${FIND_TEXT.ingrediente}` : (FIND_TEXT[f.kind] ?? 'Qualcosa sotto la polvere!'));
      });
      wait += 1700;
    }
    if (r.roomDone) {
      // the room counts as clean: the last specks fly away by themselves
      [...room.dust.keys()].forEach((k, i) => this.suckTile(room, k, 120 + i * 18));
      this.time.delayedCall(wait, () => {
        sfx.sparkle();
        services().toast(r.finished ? 'Casa pulita!' : `${room.def.name}: pulito!`);
      });
    }
    this.updateVacuumHud();
    if (r.finished) {
      this.time.delayedCall(700 + wait, () => this.putAwayVacuum());
      void this.withBusy(new Promise((res) => this.time.delayedCall(900 + wait, res)).then(() => houseCleaned()));
    }
  }

  /** What was under the dust jumps out of its tile, then fades away. */
  private popFound(room: LoadedRoom, tile: string, kind: string): void {
    const drawn = { calzino: 'lostSock', mollettone: 'lostClip', bottone: 'lostButton', scontrino: 'lostReceipt' }[kind];
    if (!drawn || room !== this.room) return;
    const [x, y] = tile.split(',').map(Number) as [number, number];
    const img = this.add.image(room.ox + x * T + T / 2, room.oy + (y + 1) * T - 2, furnitureTexture(this, `gen:${drawn}` as PieceSprite)).setOrigin(0.5, 1).setDepth(DEPTH_TINT + 9);
    this.tweens.add({ targets: img, y: img.y - 12, duration: 260, ease: 'Quad.easeOut', yoyo: true, hold: 900 });
    this.tweens.add({ targets: img, alpha: 0, delay: 1500, duration: 300, onComplete: () => img.destroy() });
  }

  /** The dust of a tile is sucked towards the nozzle, and the floor shines for a moment. */
  private suckTile(room: LoadedRoom, key: string, delay: number): void {
    const img = room.dust.get(key);
    if (!img) return;
    room.dust.delete(key);
    const to = this.nozzle();
    const cx = img.x + T / 2;
    const cy = img.y + T / 2;
    this.tweens.add({ targets: img, alpha: 0, delay, duration: 200, onComplete: () => img.destroy() });
    for (let i = 0; i < 4; i++) {
      const bit = this.add.rectangle(cx + (i % 2 ? 4 : -4), cy + (i < 2 ? -3 : 3), 1, 1, i % 2 ? 0x8b8680 : 0xb7b0a6).setDepth(DEPTH_TINT - 2);
      this.tweens.add({ targets: bit, x: to.x, y: to.y, alpha: 0.2, delay: delay + i * 30, duration: 220, ease: 'Quad.easeIn', onComplete: () => bit.destroy() });
    }
    const shine = this.add.rectangle(cx, cy, T - 4, T - 4, 0xffffff, 0).setDepth(DEPTH_FLOOR_DECOR + 0.3);
    this.tweens.add({ targets: shine, fillAlpha: 0.35, delay: delay + 120, duration: 120, yoyo: true, onComplete: () => shine.destroy() });
  }

  private mountVacuumHud(): void {
    const el = document.createElement('div');
    el.className = 'vacuum-hud hidden';
    const label = document.createElement('span');
    label.textContent = 'Casa pulita';
    const bar = document.createElement('span');
    bar.className = 'vacuum-bar';
    const fill = document.createElement('span');
    fill.className = 'vacuum-fill';
    bar.append(fill);
    const pct = document.createElement('span');
    const room = document.createElement('span');
    room.className = 'vacuum-room';
    el.append(label, bar, pct, room);
    services().hud.append(el);
    this.vacuumHud = { el, fill, pct, room };
  }

  private updateVacuumHud(): void {
    const p = progressOf(this.room.def.id);
    const pct = (k: number) => `${Math.floor(k * 100)}%`;
    this.vacuumHud.fill.style.width = pct(p.house);
    this.vacuumHud.pct.textContent = pct(p.house);
    this.vacuumHud.room.textContent = p.room < 1 ? `${this.room.def.name} ${pct(p.room)}` : `${this.room.def.name} ✓`;
  }

  private vacuumTexture(view: 'down' | 'up' | 'right'): string {
    // the drawn sheet (reference/nuovi/aspirapolvere); the one drawn in code if it is missing
    const drawn = `vacuum${view[0]!.toUpperCase()}${view.slice(1)}`;
    if (hasSprite('furniture', drawn)) return furnitureTexture(this, `gen:${drawn}` as PieceSprite);
    const key = `vacuum:${view}`;
    if (this.textures.exists(key)) return key;
    const rows = VACUUM_ROWS[view];
    const c = document.createElement('canvas');
    c.width = rows[0]!.length;
    c.height = rows.length;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    rows.forEach((r, y) => [...r].forEach((ch, x) => {
      const col = VACUUM_COLORS[ch];
      if (col) {
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }));
    this.textures.addCanvas(key, c);
    return key;
  }

  /** A tile of dust: grey specks and a fluff ball, three variants. */
  private dustTexture(variant: number): string {
    const key = `dust:${variant}`;
    if (this.textures.exists(key)) return key;
    const c = document.createElement('canvas');
    c.width = T;
    c.height = T;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    let seed = 1234 + variant * 977;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // a grey film over the whole tile, patchy: next to each other the tiles make one dusty floor
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        ctx.fillStyle = `rgba(196,190,184,${(0.26 + rnd() * 0.16).toFixed(2)})`;
        ctx.fillRect(x, y, 1, 1);
      }
    const greys = ['rgba(120,112,104,0.85)', 'rgba(150,142,132,0.8)', 'rgba(96,88,84,0.7)', 'rgba(214,208,200,0.85)'];
    for (let i = 0; i < 34; i++) {
      ctx.fillStyle = greys[Math.floor(rnd() * greys.length)]!;
      ctx.fillRect(1 + Math.floor(rnd() * 14), 1 + Math.floor(rnd() * 14), 1, 1);
    }
    // a little fluff ball
    const fx = 3 + Math.floor(rnd() * 8);
    const fy = 4 + Math.floor(rnd() * 7);
    ctx.fillStyle = 'rgba(160,152,144,0.8)';
    ctx.fillRect(fx, fy, 3, 2);
    ctx.fillRect(fx + 1, fy - 1, 2, 1);
    ctx.fillStyle = 'rgba(200,194,186,0.8)';
    ctx.fillRect(fx + 1, fy, 1, 1);
    this.textures.addCanvas(key, c);
    return key;
  }

  /** A cobweb for a top corner (top-left; mirrored for the other one). */
  private cobwebTexture(): string {
    const key = 'cobweb';
    if (this.textures.exists(key)) return key;
    const c = document.createElement('canvas');
    c.width = 12;
    c.height = 12;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    ctx.fillStyle = 'rgba(235,232,240,0.8)';
    // three threads from the corner…
    for (let i = 0; i < 12; i++) {
      ctx.fillRect(i, 0, 1, 1);
      ctx.fillRect(0, i, 1, 1);
      if (i < 9) ctx.fillRect(i, i, 1, 1);
    }
    // …and the rings across them
    for (const r of [4, 7, 10]) {
      for (let t = 0; t <= r; t++) ctx.fillRect(t, Math.max(0, Math.round(r - t * 0.9)), 1, 1);
    }
    this.textures.addCanvas(key, c);
    return key;
  }

  /** Soft shadow under an object, as wide as its sprite, at its feet. */
  private addShadow(p: Placement, img: Phaser.GameObjects.Image, add: <O extends Phaser.GameObjects.GameObject>(o: O) => O): void {
    const w = Math.round(img.width);
    const h = Math.min(6 + ((p.h ?? 1) - 1) * 3, 12);
    const x = img.x + w / 2 + 1;
    const y = img.y - h / 2 + 2;
    add(this.add.image(x, y, this.shadowTexture(w, h)).setAlpha(0.3).setDepth(DEPTH_SHADOW));
  }

  /**
   * The small tree in the house shows what hangs on the big one: a dot of colour on each hook,
   * the topper, the garlands (the lights twinkle and glow). It sparkles while ornaments wait in
   * the box.
   */
  private decorateTree(img: Phaser.GameObjects.Image, add: <O extends Phaser.GameObjects.GameObject>(o: O) => O): void {
    const left = img.x - img.displayOriginX;
    const top = img.y - img.displayOriginY;
    const w = img.width;
    const h = img.height;
    const depth = img.depth + 0.1;
    const hex = (c: string) => parseInt(c.slice(1), 16);
    const blink = store.state.lightsMode === 'blink';
    for (const it of store.state.tree.placed) {
      const o = ornamentOf(it.id);
      if (!o) continue;
      if (it.chain) {
        // a garland, as she bent it on the big tree: a dot every other link
        const lights = o.id === 'lucine';
        it.chain.forEach(([fx, fy], i) => {
          if (!lights && i % 2) return;
          const color = lights ? [0xff5a5a, 0xffd84a, 0x6ad0ff][i % 3]! : 0xf1cf55;
          const dot = add(this.add.rectangle(Math.round(left + fx * w), Math.round(top + fy * h), 1, 1, color).setOrigin(0, 0).setDepth(depth));
          if (lights && blink) this.tweens.add({ targets: dot, alpha: 0.25, duration: 400, yoyo: true, repeat: -1, delay: (i % 3) * 400, ease: 'Stepped' });
        });
        if (lights && this.lighting.lampsOn && store.state.lightsMode !== 'off') this.addGlow(left + it.x * w, top + it.y * h, 18, add, 0xffd8a0, 0.35);
        continue;
      }
      const x = Math.round(left + it.x * w);
      const y = Math.round(top + it.y * h);
      const big = o.kind === 'top' || o.photo;
      add(this.add.rectangle(x, y, big ? 2 : 1, 2, hex(o.color)).setOrigin(0, 0).setDepth(depth));
      if (o.rarity === 'leggendaria' || o.rarity === 'epica') {
        const glint = add(this.add.rectangle(x, y, 1, 1, 0xffffff).setOrigin(0, 0).setDepth(depth + 0.01));
        this.tweens.add({ targets: glint, alpha: 0, duration: 700, yoyo: true, repeat: -1, delay: Math.random() * 900 });
      }
    }
    // ornaments waiting in the box: the tree calls her
    if (inBox(store.state).length) {
      const spark = add(this.add.image(left + w * 0.8, top + 10, this.sparkleTexture()).setDepth(DEPTH_TINT + 5));
      this.tweens.add({ targets: spark, alpha: 0.6, scale: 0.8, y: top + 8, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  /**
   * Christmas lights, as she chose on any of them: off (dim, no glow), steady, or twinkling. The
   * coloured ones twinkle in two groups of bulbs that take turns; the warm ones breathe slowly.
   */
  private animateLights(img: Phaser.GameObjects.Image, p: Placement, kind: 'chase' | 'breathe', add: <O extends Phaser.GameObjects.GameObject>(o: O) => O): void {
    const mode = store.state.lightsMode;
    if (mode === 'off') {
      img.setTint(0x9a8f86);
      return;
    }
    const gx = img.x - img.displayOriginX + (p.light?.cx ?? img.width / 2);
    const gy = img.y - img.displayOriginY + (p.light?.cy ?? img.height / 2);
    const r = p.light?.r ?? 30;
    if (mode === 'fixed') {
      if (this.lighting.lampsOn) this.addGlow(gx, gy, r, add);
      return;
    }
    const slow = kind === 'breathe';
    if (slow) {
      // the bulbs brighten and dim: an additive copy that comes and goes
      const copy = add(this.add.image(img.x, img.y, img.texture.key).setOrigin(img.originX, img.originY).setDepth(img.depth + 0.01).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0));
      this.tweens.add({ targets: copy, alpha: 0.5, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else {
      const [a, b] = this.lightFrames(img.texture.key);
      let f = 0;
      const ev = this.time.addEvent({ delay: 520, loop: true, callback: () => img.setTexture((f ^= 1) ? a : b) });
      img.once('destroy', () => ev.remove());
    }
    if (!this.lighting.lampsOn) return;
    const glow = add(this.add.image(gx, gy, this.glowTexture()).setScale(r / 32).setTint(0xffc46a).setAlpha(0.55).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH_GLOW));
    this.tweens.add({ targets: glow, alpha: 0.28, duration: slow ? 1400 : 520, yoyo: true, repeat: -1, ease: slow ? 'Sine.easeInOut' : 'Stepped' });
  }

  /** Two frames of a strand: the bulbs in every other stretch dimmed, then the others. */
  private lightFrames(key: string): [string, string] {
    const names: [string, string] = [`${key}:blinkA`, `${key}:blinkB`];
    if (this.textures.exists(names[0])) return names;
    const src = this.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    names.forEach((name, n) => {
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      const g = c.getContext('2d') as CanvasRenderingContext2D;
      g.drawImage(src, 0, 0);
      const data = g.getImageData(0, 0, c.width, c.height);
      for (let y = 0; y < c.height; y++) {
        for (let x = 0; x < c.width; x++) {
          const i = (y * c.width + x) * 4;
          const bright = Math.max(data.data[i]!, data.data[i + 1]!, data.data[i + 2]!) > 95;
          if (!bright || Math.floor(x / 6) % 2 !== n) continue;
          for (let k = 0; k < 3; k++) data.data[i + k] = Math.round(data.data[i + k]! * 0.45);
        }
      }
      g.putImageData(data, 0, 0);
      this.textures.addCanvas(name, c);
    });
    return names;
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
  /**
   * The life of the lake: grass and wheat in the wind (the same places every time), rings and
   * glints on the water, butterflies over the flowers by day, fireflies over the meadows at night.
   */
  private lakeLife(def: RoomDef, ox: number, oy: number, amb: Ambience, swayers: Swayer[]): void {
    const terrain = def.terrain!;
    // the Prato Alto: no grass tufts on the earth (she is as small as an ant), no water
    if (def.palette === 'prato') return;
    for (let y = 1; y < def.height - 1; y++)
      for (let x = 1; x < def.width - 1; x++) {
        const c = terrain[y]![x]!;
        const h = (x * 73 + y * 151 + x * y * 7) % 100;
        if (!isWalkable(def, x, y) || !(c === 'h' ? h < 55 : 'gmo'.includes(c) ? h < 22 : false)) continue;
        const px = x * T + 2 + (h % 12);
        const py = y * T + 8 + (h % 8);
        // only where the painted ground is that same ground (not on the edge of the path)
        if (groundAt(terrain, px, py) !== c) continue;
        swayers.push(grassTuft(amb, ox + px, oy + py, DEPTH_FLOOR_DECOR + 0.3, c === 'h' ? 'wheat' : 'grass'));
      }
    const w = def.water!;
    const spot = () => {
      for (let i = 0; i < 30; i++) {
        const tx = w.x0 + Math.floor(Math.random() * (w.x1 - w.x0));
        const ty = w.y0 + Math.floor(Math.random() * (w.y1 - w.y0));
        if (terrain[ty]?.[tx] === 'w' && isWater(def, tx, ty)) return { x: ox + tx * T + 3 + Math.random() * 10, y: oy + ty * T + 4 + Math.random() * 8 };
      }
      return { x: ox + w.x0 * T + 8, y: oy + w.y0 * T + 8 };
    };
    ripples(amb, spot, 3, DEPTH_FLOOR_DECOR + 0.6);
    // the Deep Waters: no meadows, no flowers (their life is the fog and the spots: drawDeep)
    if (def.id !== 'lago') return;
    // the zones of a ground, as rectangles in px (the box around its tiles)
    const box = (c: string) => {
      let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
      terrain.forEach((r, y) => [...r].forEach((ch, x) => {
        if (ch !== c) return;
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
      }));
      return { x: ox + x0 * T, y: oy + y0 * T, w: (x1 - x0 + 1) * T, h: (y1 - y0 + 1) * T };
    };
    if (this.lighting.windowsNight) for (const c of ['f', 'h', 'm', 'o']) fireflies(amb, box(c), 5);
    else {
      butterflies(amb, box('f'), DEPTH_TINT - 2);
      butterflies(amb, box('o'), DEPTH_TINT - 2);
    }
  }

  /** The painted ground of a map room (the lake): painted once, then kept. */
  private groundTexture(id: string, terrain: readonly string[], palette?: 'deep' | 'prato'): string {
    const key = `ground:${id}`;
    if (this.textures.exists(key)) return key;
    const p = paintLake(terrain, palette ?? 'lake');
    const c = document.createElement('canvas');
    c.width = p.w;
    c.height = p.h;
    (c.getContext('2d') as CanvasRenderingContext2D).putImageData(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0, 0);
    this.textures.addCanvas(key, c);
    return key;
  }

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

  /** Stepped dark bands along the edges of an underground room: its light gathers in the middle. */
  private earthShade(x: number, y: number, w: number, h: number, add: <O extends Phaser.GameObjects.GameObject>(o: O) => O): void {
    const g = add(this.add.graphics().setDepth(DEPTH_TINT - 2));
    const bands = [0.22, 0.14, 0.07];
    bands.forEach((a, i) => {
      const k = i * 6;
      g.fillStyle(0x2a1719, a);
      g.fillRect(x + k, y + k, w - 2 * k, 6).fillRect(x + k, y + h - k - 6, w - 2 * k, 6);
      g.fillRect(x + k, y + k + 6, 6, h - 2 * k - 12).fillRect(x + w - k - 6, y + k + 6, 6, h - 2 * k - 12);
    });
  }

  private tileFor(def: RoomDef, x: number, y: number): TileKey {
    const last = def.height - 1;
    const right = def.width - 1;
    const door = doorAt(def, x, y);
    // outdoors on the meadow a way out is a gap in the hedge or the border: more meadow
    const open = def.floor[0]?.startsWith('floorMeadow') ?? false;
    if (open && (door || (y < WALL_ROWS && doorAt(def, x, DOOR_ROW)))) return this.floorFor(def, x, y);
    // the ants' colony: earth all round, a way through is a gap in it (an arch in the back wall)
    if (def.wall === 'earth') {
      if (y < WALL_ROWS) return doorAt(def, x, DOOR_ROW) ? ((['earthDoorTop', 'earthDoorMid', 'earthDoorBottom'] as const)[y] ?? 'earthDoorBottom') : (`earth${(x * 7 + 3) % 5}${(['Top', 'Mid', 'Bottom'] as const)[y]}` as TileKey);
      // a side or bottom way through is a trodden path in the frame
      if (door) return 'floorEarth2';
      if (y === last) return 'earthBottom';
      if (x === 0 || x === right) {
        const l = x === 0;
        if (y === WALL_ROWS) return l ? 'earthCornerLeft' : 'earthCornerRight';
        if (doorAt(def, x, y - 1) || doorAt(def, x, y + 1)) return l ? 'earthOpeningLeft' : 'earthOpeningRight';
        return l ? 'earthSideLeft' : 'earthSideRight';
      }
    }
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
    const w = def.water;
    if (w && x >= w.x0 && x < w.x1 && y >= w.y0 && y < w.y1) return y === w.y0 ? 'waterShore' : (['water0', 'water1', 'water2'] as const)[(x * 5 + y * 3) % 3] ?? 'water0';
    const area = [...(def.areas ?? [])].reverse().find((a) => x >= a.x0 && x < a.x1 && y >= a.y0 && y < a.y1);
    const variants = area?.floor ?? def.floor;
    return variants[(x * 7 + y * 13) % variants.length] ?? 'floorCotto0';
  }
}
