/**
 * Endesga 32 (https://lospec.com/palette-list/endesga-32), named for readability.
 * Every pixel in the game comes from this table.
 */
export const C = {
  rust: '#be4a2f',
  orange: '#d77643',
  sand: '#ead4aa',
  tan: '#e4a672',
  wood: '#b86f50',
  woodDark: '#733e39',
  plum: '#3e2731',
  wine: '#a22633',
  red: '#e43b44',
  orangeBright: '#f77622',
  gold: '#feae34',
  yellow: '#fee761',
  green: '#63c74d',
  greenDark: '#3e8948',
  greenDeep: '#265c42',
  teal: '#193c3e',
  blue: '#124e89',
  sky: '#0099db',
  cyan: '#2ce8f5',
  white: '#ffffff',
  silver: '#c0cbdc',
  gray: '#8b9bb4',
  slate: '#5a6988',
  navy: '#3a4466',
  ink: '#262b44',
  black: '#181425',
  magenta: '#ff0044',
  purple: '#68386c',
  pink: '#b55088',
  salmon: '#f6757a',
  skin: '#e8b796',
  skinShade: '#c28569',
} as const;

export type Color = (typeof C)[keyof typeof C];

/** Maps one character of a sprite grid to a colour (#rrggbb). '.' is always transparent. */
export type ColorMap = Readonly<Record<string, string>>;
