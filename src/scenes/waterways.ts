import * as Phaser from 'phaser';
import { hasSprite } from '../art/sprites';
import { furnitureTexture } from '../art/textures';
import { TILE_SIZE as T } from '../config';
import { DEEP_SPOTS, ISLAND_FAR } from '../world/deep';
import { BRIDGE, CANAL, CANAL_MOUTH } from '../world/lake';
import type { BoatPart } from '../core/boat';
import type { Ambience } from './ambience';

/**
 * The lake's bridge over the canal and the Deep Waters' fog, Island and fishing spots (8/12).
 * Drawn with the room (`a.add`), gone with it.
 */

/** the bridge's depth, from the map's corner: under her standing on its deck, over the boat under it */
export const BRIDGE_DEPTH = (BRIDGE.y + 1) * T - 8;
const OUTLINE = 0x2a1719;

/**
 * The bridge in layers (decided 8/12): the shade on the water under the arch (under the boat),
 * the whole bridge over the boat, she on foot over the bridge (her depth on the deck row is
 * bigger than BRIDGE_DEPTH). The boat in its shade is the scene's (BoatStage, shaded).
 */
export function drawBridge(a: Ambience, ox: number, oy: number): void {
  const { scene } = a;
  const x0 = ox + CANAL.x0 * T;
  const w = (CANAL.x1 - CANAL.x0 + 1) * T;
  const top = oy + BRIDGE.top;
  // the water under the deck, seen through the arch: dark, the light does not get there
  const g = a.add(scene.add.graphics().setDepth(a.depth.floorDecor + 0.7));
  g.fillStyle(OUTLINE, 0.42).fillRect(x0, top + 30, w, 29);
  // its shadow on the water to the south-east (light from the top left), lighter, in two steps
  g.fillStyle(OUTLINE, 0.22).fillRect(x0 + 3, top + 59, w - 3, 3);
  g.fillStyle(OUTLINE, 0.12).fillRect(x0 + 5, top + 62, w - 5, 2);
  a.add(scene.add.image(ox + BRIDGE.left, top, furnitureTexture(scene, 'gen:lakeBridge')).setOrigin(0, 0).setDepth(oy + BRIDGE_DEPTH));
}

/**
 * The canal's mouth, when a part of the boat waits there (core/boat.ts): the planks floating and
 * bobbing (their drawing, or three boards in code until it exists), or, for the motor on the bottom,
 * a ring and bubbles like the Deep Waters' fishing spots. The world shows it: no words (8/12).
 */
export function drawMouth(a: Ambience, ox: number, oy: number, part: BoatPart | null): void {
  if (!part) return;
  const { scene } = a;
  const cx = ox + CANAL_MOUTH.spot.x * T + T / 2;
  const cy = oy + CANAL_MOUTH.spot.y * T + T / 2;
  if (part !== 'planks') return fishingSpot(a, cx, cy);
  const depth = a.depth.floorDecor + 0.6;
  let planks: Phaser.GameObjects.Image | Phaser.GameObjects.Graphics;
  if (hasSprite('furniture', 'driftPlanks')) planks = a.add(scene.add.image(cx, cy, furnitureTexture(scene, 'gen:driftPlanks')).setDepth(depth));
  else {
    // shortcut: three boards in code until driftPlanks.png exists (Claude is drawing it, 8/12)
    const g = scene.add.graphics().setDepth(depth).setPosition(cx, cy);
    for (const [x, y, w, c] of [[-7, -3, 12, 0x9a6a3e], [-4, 0, 11, 0xb07c48], [-6, 3, 10, 0x8a5c34]] as const) {
      g.fillStyle(OUTLINE, 1).fillRect(x - 1, y - 1, w + 2, 4);
      g.fillStyle(c, 1).fillRect(x, y, w, 2);
    }
    planks = a.add(g);
  }
  // a faint ring on the water around them
  a.add(scene.add.ellipse(cx, cy + 3, 22, 7).setStrokeStyle(1, 0xbfe6f2, 0.35).setDepth(depth - 0.05));
  if (a.calm) return;
  a.add(scene.tweens.add({ targets: planks, y: cy + 1, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) as unknown as Phaser.GameObjects.GameObject);
}

/** fog colour (pale blue-grey: Art Bible §4, cold for magic) */
const FOG = 0xb9c9d6;

/**
 * The Deep Waters: fog over the 'n' tiles, thicker the further in (stepped, no gradient), the
 * Island far to the north under it, and the six fishing spots: a shadow going round under the
 * surface and bubbles. With "Meno animazioni" the spots keep a still ring (they carry information).
 */
export function drawDeep(a: Ambience, map: readonly string[], ox: number, oy: number, fogDepth: number): void {
  const { scene } = a;
  // the Island, far away: its drawing when there is one, else a silhouette in code
  if (hasSprite('furniture', 'deepIslandFar')) {
    a.add(scene.add.image(ox + ISLAND_FAR.cx, oy + ISLAND_FAR.bottom, furnitureTexture(scene, 'gen:deepIslandFar')).setOrigin(0.5, 1).setDepth(a.depth.floorDecor + 0.9));
  } else {
    const g = a.add(scene.add.graphics().setDepth(a.depth.floorDecor + 0.9));
    const cx = ox + ISLAND_FAR.cx;
    const by = oy + ISLAND_FAR.bottom;
    // a low hump of land, rows of pixels narrowing upwards, and a huge old stump on it
    const rows = [64, 60, 54, 46, 36, 24];
    rows.forEach((wd, i) => g.fillStyle(i < 2 ? 0x22404c : 0x2c5058, 1).fillRect(cx - wd / 2, by - i * 2 - 2, wd, 2));
    g.fillStyle(0x3a3440, 1).fillRect(cx - 7, by - 30, 14, 20);
    g.fillStyle(0x4a4450, 1).fillRect(cx - 7, by - 30, 4, 20);
    g.fillStyle(0x2e2a34, 1).fillRect(cx - 9, by - 13, 18, 3);
    g.fillStyle(0x56505c, 1).fillRect(cx - 6, by - 31, 12, 2);
    // a crack at its foot
    g.fillStyle(0x141218, 1).fillRect(cx - 1, by - 16, 2, 5);
  }
  // the fog: thicker the further from open water, in steps of 4 px (no gradient, no square tiles)
  const h = map.length;
  const w = map[0]!.length;
  const fogAt = (x: number, y: number) => (map[y]?.[x] ?? 'n') === 'n';
  const REACH = 4;
  const fog = a.add(scene.add.graphics().setDepth(fogDepth));
  const B = 4;
  for (let ty = 0; ty < h; ty++)
    for (let tx = 0; tx < w; tx++) {
      if (!fogAt(tx, ty)) continue;
      for (let by = 0; by < T; by += B)
        for (let bx = 0; bx < T; bx += B) {
          const px = tx * T + bx + B / 2;
          const py = ty * T + by + B / 2;
          // px to the nearest tile of open water around
          let d = REACH * T;
          for (let j = -REACH; j <= REACH; j++)
            for (let i = -REACH; i <= REACH; i++) {
              const x = tx + i;
              const y = ty + j;
              if (x < 0 || y < 0 || x >= w || y >= h || fogAt(x, y)) continue;
              const dx = Math.max(x * T - px, 0, px - (x + 1) * T);
              const dy = Math.max(y * T - py, 0, py - (y + 1) * T);
              d = Math.min(d, Math.hypot(dx, dy));
            }
          // a little wobble, always the same, so the edge is not a ruler
          const wob = (((tx * 7 + bx) * 31 + (ty * 13 + by) * 17) % 7) - 3;
          const k = Math.max(0, Math.min(1, (d + wob) / (REACH * T)));
          fog.fillStyle(FOG, Math.round((0.05 + 0.75 * k) * 10) / 10).fillRect(ox + px - B / 2, oy + py - B / 2, B, B);
        }
    }
  // the edge of the fog drifts a little: its veil breathes slowly
  if (!a.calm) scene.tweens.add({ targets: fog, alpha: 0.88, duration: 4200, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  for (const s of DEEP_SPOTS) fishingSpot(a, ox + s.x * T + T / 2, oy + s.y * T + T / 2);
}

/** a fishing spot: a ring on the water, a shadow going round under it, bubbles coming up */
function fishingSpot(a: Ambience, cx: number, cy: number): void {
  const { scene } = a;
  const floor = a.depth.floorDecor;
  const ring = a.add(scene.add.ellipse(cx, cy, 18, 9).setStrokeStyle(1, 0xbfe6f2, 0.45).setDepth(floor + 0.6));
  const shadow = a.add(scene.add.ellipse(cx, cy, 11, 4, 0x06121e, 0.55).setDepth(floor + 0.55));
  if (a.calm) return;
  const at = { t: Math.random() * Math.PI * 2 };
  a.add(
    scene.tweens.add({
      targets: at,
      t: at.t + Math.PI * 2,
      duration: 5200,
      repeat: -1,
      onUpdate: () => shadow.setPosition(Math.round(cx + Math.cos(at.t) * 4), Math.round(cy + Math.sin(at.t) * 2)),
    }) as unknown as Phaser.GameObjects.GameObject,
  );
  a.add(scene.tweens.add({ targets: ring, scaleX: 1.15, scaleY: 1.15, alpha: 0.5, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.inOut' }) as unknown as Phaser.GameObjects.GameObject);
  const bubble = () => {
    if (!ring.active) return;
    const b = a.add(scene.add.circle(Math.round(cx + (Math.random() - 0.5) * 10), Math.round(cy + (Math.random() - 0.5) * 4), 1, 0, 0).setStrokeStyle(1, 0xdff4fa, 0.9).setDepth(floor + 0.65));
    scene.tweens.add({ targets: b, y: b.y - 4, alpha: 0, scale: 1.6, duration: 700, ease: 'Sine.easeOut', onComplete: () => b.destroy() });
    scene.time.delayedCall(700 + Math.random() * 900, bubble);
  };
  scene.time.delayedCall(Math.random() * 900, bubble);
}
