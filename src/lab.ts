/**
 * Sprite lab (dev only, /lab.html): the player sprite magnified, every pose, the walk cycle
 * animated, and the real game scale on the real floor next to real furniture.
 */
import playerUrl from './assets/player.png';
import playerSheet from './assets/player.json';
import { breathOut } from './art/breath';
import { FURNITURE } from './art/furniture';
import { paint } from './art/grid';
import { SIGNS } from './art/signs';
import { TILES } from './art/tiles';

type Facing = 'down' | 'up' | 'left' | 'right';
const FACINGS: Facing[] = ['down', 'up', 'right', 'left'];
const LABEL: Record<Facing, string> = { down: 'di fronte', up: 'di spalle', right: 'destra', left: 'sinistra' };
const WALK: (0 | 1 | 2)[] = [1, 0, 2, 0];
const FW = playerSheet.frameWidth;
const FH = playerSheet.frameHeight;

const sheet = new Image();
sheet.src = playerUrl;
await sheet.decode();

function drawFrame(ctx: CanvasRenderingContext2D, name: string, x: number, y: number): void {
  const i = playerSheet.frames.indexOf(name);
  if (i >= 0) ctx.drawImage(sheet, i * FW, 0, FW, FH, x, y, FW, FH);
}

function pixelCanvas(w: number, h: number, scale: number): { c: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.style.width = `${w * scale}px`;
  c.style.height = `${h * scale}px`;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingEnabled = false;
  return { c, ctx };
}

function floor(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) paint(ctx, TILES.floorCotto0, x, y);
}

function figure(canvas: HTMLElement, caption: string): HTMLElement {
  const f = document.createElement('figure');
  const cap = document.createElement('figcaption');
  cap.textContent = caption;
  f.append(canvas, cap);
  return f;
}

// walk cycles, animated
const walk = document.getElementById('walk') as HTMLElement;
const walkers = FACINGS.map((facing) => {
  const { c, ctx } = pixelCanvas(FW + 8, FH + 6, 8);
  walk.append(figure(c, LABEL[facing]));
  return { facing, ctx };
});
let tick = 0;
setInterval(() => {
  tick++;
  for (const { facing, ctx } of walkers) {
    floor(ctx, FW + 8, FH + 6);
    ctx.fillStyle = 'rgba(42,23,25,0.3)';
    ctx.fillRect(7, FH + 1, FW - 6, 3);
    drawFrame(ctx, `${facing}-${WALK[tick % WALK.length] ?? 0}`, 4, 3);
  }
}, 170);

// road signs for the minigame
const signRow = document.getElementById('signs') as HTMLElement;
for (const [id, s] of Object.entries(SIGNS)) {
  const { c, ctx } = pixelCanvas(32, 32, 3);
  paint(ctx, s.grid);
  signRow.append(figure(c, id));
}

// outfit experiment: recoloured sheets (tools/outfit_recolor.py), dev-only from reference/
const outfitRow = document.getElementById('outfits') as HTMLElement;
const outfitNames = ['originale', 'maglione-bordeaux', 'camicia-quadri', 'jeans-chiari'];
const outfitWalkers: { img: HTMLImageElement; ctx: CanvasRenderingContext2D; facing: Facing }[] = [];
for (const name of outfitNames) {
  const img = new Image();
  img.src = name === 'originale' ? playerUrl : `/reference/stile/gpt/outfit_test/${name}.png`;
  for (const facing of ['down', 'right'] as Facing[]) {
    const { c, ctx } = pixelCanvas(FW + 8, FH + 6, 6);
    outfitRow.append(figure(c, `${name} · ${LABEL[facing]}`));
    outfitWalkers.push({ img, ctx, facing });
  }
}
setInterval(() => {
  for (const { img, ctx, facing } of outfitWalkers) {
    if (!img.complete || !img.naturalWidth) continue;
    floor(ctx, FW + 8, FH + 6);
    const i = playerSheet.frames.indexOf(`${facing}-${WALK[tick % WALK.length] ?? 0}`);
    ctx.drawImage(img, i * FW, 0, FW, FH, 4, 3, FW, FH);
  }
}, 170);

// every frame, magnified
const all = document.getElementById('frames') as HTMLElement;
for (const name of playerSheet.frames) {
  const { c, ctx } = pixelCanvas(FW, FH, 6);
  drawFrame(ctx, name, 0, 0);
  all.append(figure(c, name));
}

// breathing while standing still (as in the game: art/breath.ts, rhythm of HouseScene)
for (const facing of FACINGS) {
  const { c, ctx } = pixelCanvas(FW, FH, 6);
  drawFrame(ctx, `${facing}-0`, 0, 0);
  const still = ctx.getImageData(0, 0, FW, FH);
  const out = new ImageData(breathOut(still.data, FW, FH), FW, FH);
  const draw = (breath: boolean) => ctx.putImageData(breath ? out : still, 0, 0);
  setInterval(() => {
    draw(true);
    setTimeout(() => draw(false), 900);
  }, 2500);
  all.append(figure(c, `respiro · ${LABEL[facing]}`));
}

// game scale next to furniture
const scene = document.getElementById('scene') as HTMLElement;
const { c: sc, ctx: sctx } = pixelCanvas(112, 64, 3);
floor(sctx, 112, 64);
paint(sctx, FURNITURE.armchair, 4, 64 - 30 - 2);
drawFrame(sctx, 'down-0', 26, 64 - FH - 2);
paint(sctx, FURNITURE.chairLeft, 46, 64 - 26 - 4);
drawFrame(sctx, 'right-0', 64, 64 - FH - 2);
paint(sctx, FURNITURE.floorLamp, 86, 64 - 36 - 1);
scene.append(figure(sc, 'poltrona · lei · sedia · lei di profilo · lampada'));

// portraits are personal content: they live in reference/ritratti (private) and show up here
// only on the dev machine; in the game they will come from the encrypted bundle
const portraits = document.getElementById('portraits') as HTMLElement;
for (const name of ['lei-contenta']) {
  for (const scale of [6, 2.2]) {
    const img = document.createElement('img');
    img.src = `/reference/ritratti/${name}.png`;
    img.style.imageRendering = 'pixelated';
    img.style.border = `${Math.round(scale * 2)}px solid #b8703c`;
    img.style.outline = `${Math.max(1, Math.round(scale / 2))}px solid #4a2621`;
    img.onload = () => (img.style.width = `${img.naturalWidth * scale}px`);
    img.onerror = () => img.closest('figure')?.remove();
    portraits.append(figure(img, scale > 3 ? `${name} (${scale}x)` : 'come sul telefono'));
  }
}

// reference photos (only exist locally, in reference/, never in the build)
const refs = document.getElementById('refs') as HTMLElement;
for (const n of ['11', '12', '04', '16', '07']) {
  const img = document.createElement('img');
  img.src = `/reference/foto/lei/${n}.jpeg`;
  img.alt = `riferimento ${n}`;
  img.onerror = () => img.remove();
  refs.append(img);
}
