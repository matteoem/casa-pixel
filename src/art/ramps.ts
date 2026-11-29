import type { ColorMap } from './palette';

/**
 * "Casa" palette: colour ramps per material, dark -> light, warm and Stardew-ish.
 * One global character map so every detailed sprite speaks the same language:
 *
 *   #            outline (very dark warm brown)
 *   q w e r t y  wood          (dark -> light)
 *   a s d f g    cotto floor   (dark -> light)
 *   z x c v b    white plaster (dark -> white)
 *   1 2 3 4 5    green velvet
 *   6 7 8 9 0    wine / red fabric
 *   h j k l      brass / gold
 *   H J K L      skin
 *   Q W E R      dark hair
 *   Z X C V B    metal / grey
 *   A S D F G    leaves
 *   u i o p I    blue (night sky, ceramics)
 *   O P T        warm light (glow), T brightest
 *   m M          terracotta pot, light terracotta
 *   n N          cream fabric (doilies, lampshades)
 *   %            void outside the house
 */
export const RAMP: ColorMap = {
  '#': '#2a1719',
  q: '#4a2621',
  w: '#6e3a27',
  e: '#94532f',
  r: '#b8703c',
  t: '#d8924f',
  y: '#efbb77',
  a: '#8c4a30',
  s: '#b0603b',
  d: '#c97a4b',
  f: '#dd9563',
  g: '#ecb488',
  z: '#9c8f86',
  x: '#c4b8a8',
  c: '#e2d8c6',
  v: '#f4eddf',
  b: '#fffaf0',
  '1': '#1d3530',
  '2': '#2b4f43',
  '3': '#3b6b55',
  '4': '#538a69',
  '5': '#78ab80',
  '6': '#3d1520',
  '7': '#64202c',
  '8': '#8d2e35',
  '9': '#b4473f',
  '0': '#d6705c',
  h: '#7a4a14',
  j: '#b47b23',
  k: '#e3ae3d',
  l: '#fde07a',
  H: '#a5654b',
  J: '#cc8a67',
  K: '#e8ae89',
  L: '#f6cfad',
  Q: '#1b1016',
  W: '#2f1c24',
  E: '#4a2c33',
  R: '#6b4140',
  Z: '#363a4d',
  X: '#596179',
  C: '#8890a8',
  V: '#bcc3d6',
  B: '#eef1f7',
  A: '#183526',
  S: '#2a5732',
  D: '#44833c',
  F: '#6fae4c',
  G: '#a8d566',
  u: '#141631',
  i: '#232c58',
  o: '#36508a',
  p: '#5b83bf',
  I: '#9bc0ea',
  O: '#ffd27a',
  P: '#ffe9ad',
  T: '#fffbe6',
  m: '#a4532f',
  M: '#d07c4a',
  n: '#d9ccb4',
  N: '#fbf3e1',
  '%': '#0c0a0f',
};

/** Order of each ramp (dark -> light), for helpers that shade by index. */
export const WOOD = ['q', 'w', 'e', 'r', 't', 'y'] as const;
export const VELVET = ['1', '2', '3', '4', '5'] as const;
export const WINE = ['6', '7', '8', '9', '0'] as const;
export const LEAF = ['A', 'S', 'D', 'F', 'G'] as const;
