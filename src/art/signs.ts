import { Pen, type Grid } from './grid';

/** Italian road signs, 32x32 pixel art, for the road-signs minigame. */

const MAP = {
  '#': '#1a1416',
  r: '#c8282a',
  R: '#8e1b1e',
  w: '#f8f6ee',
  W: '#cfcac0',
  b: '#1f56a8',
  B: '#163f7c',
  y: '#f2c21b',
  k: '#222024',
};

const S = 32;
const C = 15.5;

function each(p: Pen, test: (x: number, y: number) => string | null): void {
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const ch = test(x, y);
      if (ch) p.px(x, y, ch);
    }
  }
}

function disc(p: Pen, r: number, ch: string, cx = C, cy = C): void {
  each(p, (x, y) => (Math.hypot(x - cx, y - cy) <= r ? ch : null));
}

/** Round sign: dark outline, border colour, inner colour. */
function round(p: Pen, border: string, inner: string, borderW = 4): void {
  disc(p, 15, '#');
  disc(p, 14, border);
  disc(p, 14 - borderW, inner);
}

function triangle(p: Pen, up: boolean, border: string, inner: string): void {
  const inside = (x: number, y: number, inset: number) => {
    const yy = up ? y : 31 - y;
    const top = 3 + inset * 1.8;
    const bottom = 29 - inset;
    if (yy < top || yy > bottom) return false;
    const half = ((yy - 3) / 26) * 14.5 - inset * 1.15;
    return Math.abs(x - C) <= half;
  };
  each(p, (x, y) => (inside(x, y, 0) ? '#' : null));
  each(p, (x, y) => (inside(x, y, 1) ? border : null));
  each(p, (x, y) => (inside(x, y, 4.5) ? inner : null));
}

/** 3x5 pixel font for the few letters signs need. */
const GLYPHS: Record<string, string[]> = {
  S: ['www', 'w..', 'www', '..w', 'www'],
  T: ['www', '.w.', '.w.', '.w.', '.w.'],
  O: ['www', 'w.w', 'w.w', 'w.w', 'www'],
  P: ['ww.', 'w.w', 'ww.', 'w..', 'w..'],
  '5': ['www', 'w..', 'ww.', '..w', 'ww.'],
  '0': ['.w.', 'w.w', 'w.w', 'w.w', '.w.'],
  '!': ['w', 'w', 'w', '.', 'w'],
};

function text(p: Pen, s: string, x: number, y: number, ch: string, scale = 1): void {
  let cx = x;
  for (const c of s) {
    const g = GLYPHS[c];
    if (!g) continue;
    g.forEach((row, j) => [...row].forEach((v, i) => v === 'w' && p.rect(cx + i * scale, y + j * scale, scale, scale, ch)));
    cx += ((g[0]?.length ?? 3) + 1) * scale;
  }
}

function arrowUp(p: Pen, ch: string, cx = 16, top = 7, bottom = 25): void {
  p.rect(cx - 2, top + 5, 4, bottom - top - 5, ch);
  for (let i = 0; i < 6; i++) p.rect(cx - i - 1, top + i, (i + 1) * 2, 1, ch);
}

function sign(draw: (p: Pen) => void): Grid {
  const p = new Pen(S, S);
  draw(p);
  return p.toGrid(MAP);
}

export const SIGNS: Record<string, { name: string; grid: Grid }> = {
  stop: {
    name: 'Fermarsi e dare precedenza (Stop)',
    grid: sign((p) => {
      const oct = (inset: number) => (x: number, y: number) => {
        const dx = Math.abs(x - C);
        const dy = Math.abs(y - C);
        return dx <= 15 - inset && dy <= 15 - inset && dx + dy <= 21.5 - inset * 1.4;
      };
      each(p, (x, y) => (oct(0)(x, y) ? '#' : null));
      each(p, (x, y) => (oct(1)(x, y) ? 'w' : null));
      each(p, (x, y) => (oct(2.5)(x, y) ? 'r' : null));
      // 4 letters x 4 px = 15 px wide, centred
      text(p, 'STOP', 9, 13, 'w', 1);
    }),
  },
  precedenza: { name: 'Dare precedenza', grid: sign((p) => triangle(p, false, 'r', 'w')) },
  'divieto-accesso': {
    name: 'Senso vietato',
    grid: sign((p) => {
      round(p, 'r', 'r', 0);
      p.rect(6, 13, 20, 6, 'w');
    }),
  },
  'divieto-transito': { name: 'Divieto di transito', grid: sign((p) => round(p, 'r', 'w')) },
  'divieto-sosta': {
    name: 'Divieto di sosta',
    grid: sign((p) => {
      round(p, 'r', 'b');
      each(p, (x, y) => (Math.abs(x - y) <= 1.6 && Math.hypot(x - C, y - C) < 11 ? 'r' : null));
    }),
  },
  'divieto-fermata': {
    name: 'Divieto di fermata',
    grid: sign((p) => {
      round(p, 'r', 'b');
      each(p, (x, y) => ((Math.abs(x - y) <= 1.6 || Math.abs(x + y - 31) <= 1.6) && Math.hypot(x - C, y - C) < 11 ? 'r' : null));
    }),
  },
  'limite-50': {
    name: 'Limite massimo di velocità 50 km/h',
    grid: sign((p) => {
      round(p, 'r', 'w');
      text(p, '50', 9, 11, 'k', 2);
    }),
  },
  pericolo: {
    name: 'Altri pericoli',
    grid: sign((p) => {
      triangle(p, true, 'r', 'w');
      p.rect(15, 12, 2, 8, 'k').rect(15, 22, 2, 2, 'k');
    }),
  },
  'curva-destra': {
    name: 'Curva pericolosa a destra',
    grid: sign((p) => {
      triangle(p, true, 'r', 'w');
      p.rect(12, 18, 3, 7, 'k');
      for (let i = 0; i < 6; i++) p.rect(12 + i, 17 - i, 3, 2, 'k');
      p.rect(17, 11, 4, 2, 'k').rect(19, 11, 2, 4, 'k');
    }),
  },
  rotatoria: {
    name: 'Rotatoria',
    grid: sign((p) => {
      round(p, 'b', 'b', 0);
      each(p, (x, y) => {
        const d = Math.hypot(x - C, y - C);
        return d > 6 && d < 9.5 ? 'w' : null;
      });
      p.rect(22, 9, 4, 3, 'w').rect(5, 20, 4, 3, 'w').rect(10, 4, 3, 4, 'w');
      p.px(12, 13, 'b').px(19, 18, 'b');
    }),
  },
  'diritto-precedenza': {
    name: 'Diritto di precedenza',
    grid: sign((p) => {
      each(p, (x, y) => {
        const d = Math.abs(x - C) + Math.abs(y - C);
        if (d > 15.5) return null;
        if (d > 14.5) return '#';
        if (d > 10.5) return 'w';
        return 'y';
      });
    }),
  },
  dritto: {
    name: 'Direzione obbligatoria diritto',
    grid: sign((p) => {
      round(p, 'b', 'b', 0);
      arrowUp(p, 'w');
    }),
  },
  parcheggio: {
    name: 'Parcheggio',
    grid: sign((p) => {
      p.rect(2, 2, 28, 28, '#').rect(3, 3, 26, 26, 'b').frame(4, 4, 24, 24, 'w');
      text(p, 'P', 10, 8, 'w', 3);
    }),
  },
  'senso-unico': {
    name: 'Senso unico parallelo',
    grid: sign((p) => {
      p.rect(0, 8, 32, 16, '#').rect(1, 9, 30, 14, 'b');
      p.rect(5, 15, 16, 2, 'w');
      for (let i = 0; i < 5; i++) p.rect(21 + i, 11 + i, 1, 10 - i * 2, 'w');
    }),
  },
  pedoni: {
    name: 'Attraversamento pedonale',
    grid: sign((p) => {
      p.rect(2, 2, 28, 28, '#').rect(3, 3, 26, 26, 'b');
      triangle(p, true, 'w', 'w');
      // walking figure and stripes
      p.rect(15, 11, 3, 3, 'k').rect(15, 14, 2, 6, 'k').rect(13, 15, 2, 1, 'k').rect(17, 15, 2, 1, 'k');
      p.rect(14, 20, 1, 4, 'k').rect(17, 20, 1, 4, 'k').rect(13, 24, 1, 1, 'k').rect(18, 23, 1, 1, 'k');
      for (let x = 8; x < 25; x += 4) p.rect(x, 26, 2, 2, 'k');
    }),
  },
};

export const SIGN_IDS = Object.keys(SIGNS);
