import * as Phaser from 'phaser';
import { glassMask, portalWater, swirlFrame, windShift, type Box } from '../art/ambient';

/**
 * The small signs of life of a room (Art Bible §7, the cozy vocabulary): flames that flicker and
 * throw a few sparks, sunlight on the floor under the windows with dust floating in it, the glass
 * dark at night, fireflies in the garden, steam on the stove when a meal is due, clothes in the
 * wind. Everything is slow and calm, a handful of pixels at a time; with "Meno animazioni"
 * (`calm`) only what stays still is drawn. Built with the room and destroyed with it.
 */
export interface Ambience {
  readonly scene: Phaser.Scene;
  /** adds an object to the room: it goes away with it */
  readonly add: <O extends Phaser.GameObjects.GameObject>(o: O) => O;
  /** the soft round light texture of the house (64 px, radius 32) */
  readonly glowKey: string;
  readonly depth: { readonly floorDecor: number; readonly glow: number };
  /** "Meno animazioni": nothing moves */
  readonly calm: boolean;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Calls `fn` again and again, every `every()` ms, while `anchor` lives. */
function loop(a: Ambience, anchor: Phaser.GameObjects.GameObject, every: () => number, fn: () => void): void {
  let ev: Phaser.Time.TimerEvent | null = null;
  const next = () => {
    ev = a.scene.time.delayedCall(every(), () => {
      if (!anchor.active) return;
      fn();
      next();
    });
  };
  next();
  anchor.once(Phaser.GameObjects.Events.DESTROY, () => ev?.remove());
}

/** A one-pixel speck that lives a moment: it is the room's, so a room change takes it away. */
function speck(a: Ambience, x: number, y: number, color: number, alpha: number, depth: number): Phaser.GameObjects.Rectangle {
  return a.add(a.scene.add.rectangle(Math.round(x), Math.round(y), 1, 1, color, alpha).setOrigin(0, 0).setDepth(depth));
}

/**
 * A flame's light: it does not breathe evenly like a lamp, it wavers (now brighter, now a bit
 * less, at uneven moments). With `ember`, sparks of that colour rise from it and go out.
 */
export function flame(a: Ambience, x: number, y: number, r: number, color: number, alpha: number, ember?: number): void {
  const glow = a.add(a.scene.add.image(x, y, a.glowKey).setScale(r / 32).setTint(color).setAlpha(alpha).setBlendMode(Phaser.BlendModes.ADD).setDepth(a.depth.glow));
  if (a.calm) return;
  loop(a, glow, () => rand(90, 260), () => glow.setAlpha(alpha * rand(0.72, 1)).setScale((r / 32) * rand(0.96, 1.03)));
  if (ember === undefined) return;
  loop(a, glow, () => rand(380, 820), () => {
    const s = speck(a, x + rand(-2, 2), y - 3, ember, 0.9, a.depth.glow + 1).setBlendMode(Phaser.BlendModes.ADD);
    a.scene.tweens.add({ targets: s, y: s.y - rand(7, 12), x: s.x + rand(-2, 2), alpha: 0, duration: rand(800, 1200), ease: 'Sine.easeOut', onComplete: () => s.destroy() });
  });
}

/**
 * Sunlight on the floor under a window: a slanted pool of warm light, pixel by pixel (`side`: 1
 * leans right, the morning sun; -1 leans left, the afternoon), with dust floating in it.
 * `x`: the left of the glass, `y`: where the floor begins, `w`: the glass width.
 */
export function sunPatch(a: Ambience, x: number, y: number, w: number, side: 1 | -1): void {
  const LEN = 22;
  const g = a.add(a.scene.add.graphics().setDepth(a.depth.floorDecor + 0.5).setBlendMode(Phaser.BlendModes.ADD));
  for (let row = 0; row < LEN; row++) {
    const shift = Math.floor(row / 2) * side;
    // stepped falloff: bright near the window, then two softer bands
    const alpha = row < LEN * 0.55 ? 0.28 : row < LEN * 0.8 ? 0.18 : 0.09;
    g.fillStyle(0xffe9ad, alpha).fillRect(x + shift, y + row, w, 1);
  }
  if (a.calm) return;
  for (let i = 0; i < 3; i++) {
    const row = rand(3, LEN - 4);
    const dot = speck(a, x + Math.floor(row / 2) * side + rand(1, w - 1), y + row, 0xfffbe6, 0, a.depth.floorDecor + 0.6);
    a.scene.tweens.add({ targets: dot, alpha: 0.75, y: dot.y - rand(3, 6), x: dot.x + rand(-2, 2), duration: rand(1800, 2800), delay: rand(0, 1500), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
}

/** Night behind the glass of a generated door or window: a night-blue veil over its panes only. */
export function nightGlass(a: Ambience, img: Phaser.GameObjects.Image): void {
  const key = `${img.texture.key}#notte`;
  const textures = a.scene.textures;
  if (!textures.exists(key)) {
    const src = img.texture.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(src, 0, 0);
    const px = g.getImageData(0, 0, c.width, c.height);
    g.putImageData(new ImageData(glassMask(px.data, [35, 44, 88]), c.width, c.height), 0, 0);
    textures.addCanvas(key, c);
  }
  a.add(a.scene.add.image(img.x, img.y, key).setOrigin(img.originX, img.originY).setFlipX(img.flipX).setAlpha(0.82).setDepth(img.depth + 0.01));
}

/** Fireflies: warm specks wandering slowly over `zone`, lighting up and going out. */
export function fireflies(a: Ambience, zone: { x: number; y: number; w: number; h: number }, n: number): void {
  if (a.calm) return;
  for (let i = 0; i < n; i++) {
    const fly = speck(a, zone.x + rand(0, zone.w), zone.y + rand(0, zone.h), 0xfde07a, 0, a.depth.glow + 1).setBlendMode(Phaser.BlendModes.ADD);
    const halo = a.add(a.scene.add.image(fly.x, fly.y, a.glowKey).setScale(8 / 32).setTint(0xfde07a).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(a.depth.glow));
    const wander = () => {
      if (!fly.active) return;
      const to = { x: Phaser.Math.Clamp(fly.x + rand(-14, 14), zone.x, zone.x + zone.w), y: Phaser.Math.Clamp(fly.y + rand(-8, 8), zone.y, zone.y + zone.h) };
      a.scene.tweens.add({ targets: [fly, halo], x: to.x, y: to.y, duration: rand(2200, 3800), ease: 'Sine.easeInOut', onComplete: wander });
    };
    wander();
    a.scene.tweens.add({ targets: fly, alpha: 1, duration: rand(700, 1100), delay: rand(0, 2500), hold: rand(400, 1200), yoyo: true, repeat: -1, repeatDelay: rand(800, 2200) });
    a.scene.tweens.add({ targets: halo, alpha: 0.5, duration: rand(700, 1100), delay: rand(0, 2500), hold: rand(400, 1200), yoyo: true, repeat: -1, repeatDelay: rand(800, 2200) });
  }
}

/** A thin wisp of steam rising from (x, y): a meal is waiting on the stove. */
export function steam(a: Ambience, x: number, y: number, depth: number): void {
  if (a.calm) return;
  const anchor = a.add(a.scene.add.rectangle(x, y, 1, 1, 0, 0));
  const key = puffTexture(a.scene);
  loop(a, anchor, () => rand(420, 700), () => {
    const s = a.add(a.scene.add.image(Math.round(x + rand(-2, 2)), y, key).setAlpha(0.9).setDepth(depth));
    a.scene.tweens.add({ targets: s, y: y - rand(12, 18), x: s.x + rand(-3, 3), alpha: 0, duration: rand(1500, 2000), ease: 'Sine.easeOut', onComplete: () => s.destroy() });
  });
}

/** A little puff of steam, 4x3: white with a grey-blue underside, so it reads on a light counter. */
function puffTexture(scene: Phaser.Scene): string {
  const key = 'steam-puff';
  if (scene.textures.exists(key)) return key;
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 3;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#fffbe6';
  g.fillRect(1, 0, 2, 1);
  g.fillRect(0, 1, 4, 1);
  g.fillStyle = '#b9c7d6';
  g.fillRect(1, 2, 2, 1);
  scene.textures.addCanvas(key, c);
  return key;
}

/**
 * Something the wind moves, in three poses: still (0), pushed (1), pushed further (2). `x` is
 * where it stands: the gust reaches it a moment later the further right it is.
 */
export interface Swayer {
  readonly x: number;
  pose(k: 0 | 1 | 2): void;
}

/**
 * The wind of an outdoor room: every few seconds one gust crosses it from left to right, and
 * everything that sways (ivy runners, grass tufts, clothes on the line) bends and comes back as
 * it passes, so it all reads as the same air.
 */
export function wind(a: Ambience, items: readonly Swayer[], fromX: number): void {
  if (a.calm || !items.length) return;
  const anchor = a.add(a.scene.add.rectangle(0, 0, 1, 1, 0, 0));
  const SEQ = [1, 2, 2, 1, 0] as const;
  const STEP = 150; // ms per pose
  const SPEED = 3; // ms per pixel: the gust crosses a room in under a second
  loop(a, anchor, () => rand(3500, 7000), () => {
    for (const it of items) {
      const start = Math.max(0, it.x - fromX) * SPEED;
      SEQ.forEach((k, i) => a.scene.time.delayedCall(start + STEP * i, () => anchor.active && it.pose(k)));
    }
  });
}

/** A picture whose part in `box` the wind pushes 1 or 2 pixels (clothes on a line). */
export function clothes(a: Ambience, img: Phaser.GameObjects.Image, box: Box): Swayer {
  const still = img.texture.key;
  const textures = a.scene.textures;
  const key = (n: 1 | 2) => `${still}#vento${n}`;
  if (!a.calm && !textures.exists(key(2))) {
    const src = img.texture.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const flip = (b: Box) => (img.flipX ? { ...b, x0: src.width - b.x1, x1: src.width - b.x0 } : b);
    const dir = img.flipX ? -1 : 1;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(src, 0, 0);
    const base = g.getImageData(0, 0, c.width, c.height).data;
    const one = windShift(base, c.width, flip(box), dir);
    // the bottom swings further than the top
    const two = windShift(one, c.width, flip({ ...box, y0: Math.round((box.y0 + box.y1) / 2) }), dir);
    for (const [n, px] of [[1, one], [2, two]] as const) {
      const cn = document.createElement('canvas');
      cn.width = c.width;
      cn.height = c.height;
      (cn.getContext('2d') as CanvasRenderingContext2D).putImageData(new ImageData(px, c.width, c.height), 0, 0);
      textures.addCanvas(key(n), cn);
    }
  }
  return { x: img.x + img.width / 2, pose: (k) => img.active && img.setTexture(k ? key(k) : still) };
}

/** A wall tile with ivy runners: the wind swaps it for its pushed versions (art/tiles.ts). */
export function ivy(img: Phaser.GameObjects.Image, keys: readonly [string, string, string]): Swayer {
  return { x: img.x + 8, pose: (k) => img.active && img.setTexture(keys[k]) };
}

/** A tuft of grass on the meadow, bending in the wind (three little blades, leaf ramp). */
export function grassTuft(a: Ambience, x: number, y: number, depth: number, kind: 'grass' | 'wheat' = 'grass'): Swayer {
  const keys = tuftTextures(a.scene, kind);
  const img = a.add(a.scene.add.image(Math.round(x), Math.round(y), keys[0]).setOrigin(0.5, 1).setDepth(depth));
  return { x, pose: (k) => img.active && img.setTexture(keys[k]) };
}

/** the colours of a tuft: lit tip, blade, root (grass: the leaf ramp; wheat: golden, with its ear) */
const TUFT = { grass: ['#6fae4c', '#44833c', '#2a5732'], wheat: ['#f6df85', '#ddb33f', '#a8822a'] } as const;

function tuftTextures(scene: Phaser.Scene, kind: 'grass' | 'wheat'): [string, string, string] {
  // four blades from a shared root; in the wind the tips lean k pixels, the roots stay
  // (leaf ramp of art/ramps.ts: F lit tip, D blade, S root)
  const W = 12;
  const H = 7;
  const blades = [
    { x: 3, h: 5 },
    { x: 5, h: 7 },
    { x: 7, h: 6 },
    { x: 9, h: 4 },
  ];
  return ([0, 1, 2] as const).map((k) => {
    const key = kind === 'grass' ? `tuft-${k}` : `tuft-${kind}-${k}`;
    const [tip, blade, root] = TUFT[kind];
    if (scene.textures.exists(key)) return key;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    for (const b of blades) {
      for (let y = H - b.h; y < H; y++) {
        const lean = Math.round((k * (H - 1 - y)) / (H - 1));
        g.fillStyle = y <= H - b.h + (kind === 'wheat' ? 1 : 0) ? tip : y === H - 1 ? root : blade;
        g.fillRect(b.x + lean, y, 1, 1);
      }
    }
    g.fillStyle = root;
    g.fillRect(3, H - 1, 7, 1);
    scene.textures.addCanvas(key, c);
    return key;
  }) as [string, string, string];
}

/**
 * A cloud passing over the garden: a big soft shadow, slowly crossing the room from left to
 * right, kept inside `room` (it never darkens the frame around it). One at a time.
 */
export function cloudShadows(a: Ambience, room: { x: number; y: number; w: number; h: number }, depth: number): void {
  if (a.calm) return;
  const g = a.add(a.scene.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.MULTIPLY));
  const RX = 46;
  const RY = 20;
  let cx = 0;
  let cy = 0;
  let moving = false;
  const draw = () => {
    g.clear();
    if (!moving) return;
    // stepped soft edge: a darker core inside a lighter rim, pixel rows clipped to the room
    for (const [rx, ry, alpha] of [[RX, RY, 0.1], [RX - 10, RY - 5, 0.08]] as const) {
      for (let dy = -ry; dy <= ry; dy++) {
        const half = Math.round(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
        const y = Math.round(cy + dy);
        const x0 = Math.max(room.x, Math.round(cx - half));
        const x1 = Math.min(room.x + room.w, Math.round(cx + half));
        if (y < room.y || y >= room.y + room.h || x1 <= x0) continue;
        g.fillStyle(0x36508a, alpha).fillRect(x0, y, x1 - x0, 1);
      }
    }
  };
  const start = () => {
    cx = room.x - RX;
    cy = room.y + rand(RY, room.h - RY);
    moving = true;
  };
  loop(a, g, () => 60, () => {
    if (!moving) return;
    cx += 1;
    if (cx - RX > room.x + room.w) {
      moving = false;
      a.scene.time.delayedCall(rand(8000, 15000), () => g.active && start());
    }
    draw();
  });
  a.scene.time.delayedCall(rand(1500, 4000), () => g.active && start());
}

/** Butterflies over the garden by day (a yellow one and an orange one): two-frame flappers drifting around. */
export function butterflies(a: Ambience, zone: { x: number; y: number; w: number; h: number }, depth: number): void {
  if (a.calm) return;
  const kinds = [butterflyTextures(a.scene, 'gialla', '#fde07a', '#e3ae3d'), butterflyTextures(a.scene, 'arancio', '#d8924f', '#94532f')];
  for (const [open, shut] of kinds) {
    const b = a.add(a.scene.add.image(Math.round(zone.x + rand(0, zone.w)), Math.round(zone.y + rand(0, zone.h)), open).setDepth(depth));
    let up = true;
    loop(a, b, () => rand(110, 170), () => b.setTexture((up = !up) ? open : shut));
    const fly = () => {
      if (!b.active) return;
      const to = { x: Phaser.Math.Clamp(b.x + rand(-40, 40), zone.x, zone.x + zone.w), y: Phaser.Math.Clamp(b.y + rand(-20, 20), zone.y, zone.y + zone.h) };
      b.setFlipX(to.x < b.x);
      a.scene.tweens.add({ targets: b, x: to.x, y: to.y, duration: rand(2500, 4500), ease: 'Sine.easeInOut', onComplete: () => a.scene.time.delayedCall(rand(300, 1500), fly) });
    };
    fly();
  }
}

/** A 7x5 butterfly, wings open and shut, outlined in the house's dark brown (Art Bible §5). */
function butterflyTextures(scene: Phaser.Scene, name: string, light: string, dark: string): [string, string] {
  const rows = {
    open: ['.oo.oo.', 'oLLoLLo', 'oLDoDLo', '.oDoDo.', '..o.o..'],
    shut: ['..o.o..', '.oLoLo.', '.oLoLo.', '..ooo..', '.......'],
  };
  const keys = (['open', 'shut'] as const).map((f) => {
    const key = `butterfly-${name}-${f}`;
    if (scene.textures.exists(key)) return key;
    const c = document.createElement('canvas');
    c.width = 7;
    c.height = 5;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    rows[f].forEach((row, y) => [...row].forEach((ch, x) => {
      const col = ch === 'L' ? light : ch === 'D' ? dark : ch === 'o' ? '#2a1719' : null;
      if (!col) return;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }));
    scene.textures.addCanvas(key, c);
    return key;
  });
  return [keys[0]!, keys[1]!];
}

/**
 * A magic portal drawn in one picture: its water turns (8 steps round the arch, art/ambient.ts),
 * like the cave's portal with its four drawn frames. `top`: rows above it (the gem) stay still.
 */
export function swirl(a: Ambience, img: Phaser.GameObjects.Image, top: number): void {
  if (a.calm) return;
  const still = img.texture.key;
  const STEPS = 8;
  const key = (k: number) => `${still}#vortice${k}`;
  const textures = a.scene.textures;
  if (!textures.exists(key(STEPS - 1))) {
    const src = img.texture.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const g = c.getContext('2d') as CanvasRenderingContext2D;
    g.drawImage(src, 0, 0);
    const base = g.getImageData(0, 0, c.width, c.height).data;
    const water = portalWater(base, c.width, c.height, top);
    for (let k = 0; k < STEPS; k++) {
      const ck = document.createElement('canvas');
      ck.width = c.width;
      ck.height = c.height;
      (ck.getContext('2d') as CanvasRenderingContext2D).putImageData(new ImageData(swirlFrame(base, c.width, water, (k * 2 * Math.PI) / STEPS), c.width, c.height), 0, 0);
      textures.addCanvas(key(k), ck);
    }
  }
  let k = 0;
  loop(a, img, () => 140, () => img.setTexture(key((k = (k + 1) % STEPS))));
}

/**
 * Light glinting on water: little two-pixel sparkles appearing and fading here and there over
 * `spots` (the water's pixel points), a handful at a time.
 */
export function waterGlints(a: Ambience, spots: () => { x: number; y: number }, n: number, depth: number): void {
  if (a.calm) return;
  for (let i = 0; i < n; i++) {
    const g = a.add(a.scene.add.rectangle(0, 0, 2, 1, 0xe8fbff, 0).setOrigin(0, 0).setDepth(depth));
    const again = () => {
      if (!g.active) return;
      const p = spots();
      g.setPosition(Math.round(p.x), Math.round(p.y));
      // slow: a glint brightens for about a second, lingers, fades as slowly (a quick blink
      // next to the floating lily pads read as flicker)
      a.scene.tweens.add({ targets: g, fillAlpha: 0.6, duration: rand(1000, 1400), hold: rand(600, 1200), yoyo: true, ease: 'Sine.easeInOut', delay: rand(1500, 4000), onComplete: again });
    };
    again();
  }
}

/** Something floating (a lily pad, a boat): it rocks up and down by a pixel, slowly. */
export function floatOnWater(a: Ambience, img: Phaser.GameObjects.Image): void {
  if (a.calm) return;
  a.scene.tweens.add({ targets: img, y: img.y + 1, duration: rand(1100, 1600), delay: rand(0, 900), yoyo: true, repeat: -1, ease: 'Stepped', easeParams: [1] });
}

/**
 * Rings on the water: now and then, here and there, a little ring opens on the surface and fades
 * (a fish under it, a drop). One pixel thick, whole pixels, a few at a time.
 */
export function ripples(a: Ambience, spots: () => { x: number; y: number }, n: number, depth: number): void {
  if (a.calm) return;
  for (let i = 0; i < n; i++) {
    const g = a.add(a.scene.add.graphics().setDepth(depth));
    const k = { r: 0 };
    const again = () => {
      if (!g.active) return;
      const p = spots();
      const x = Math.round(p.x);
      const y = Math.round(p.y);
      a.scene.tweens.add({
        targets: k,
        r: 1,
        duration: rand(1400, 1900),
        delay: rand(2500, 7000),
        onUpdate: () => {
          // wide and flat (seen from above at an angle), from 2 to 10 px across
          const w = 2 + Math.round(k.r * 8);
          const h = Math.max(1, Math.round(w / 3));
          g.clear().lineStyle(1, 0xcdeff2, 0.7 * (1 - k.r)).strokeEllipse(x, y, w, h);
        },
        onComplete: () => {
          g.clear();
          k.r = 0;
          again();
        },
      });
    };
    again();
  }
}
