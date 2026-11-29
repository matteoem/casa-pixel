/** Internal resolution: 17x11 tiles of 16px. Scaled up with crisp pixels. */
export const TILE_SIZE = 16;
export const SCREEN_TILES_W = 17;
export const SCREEN_TILES_H = 11;
export const GAME_WIDTH = SCREEN_TILES_W * TILE_SIZE; // 272
export const GAME_HEIGHT = SCREEN_TILES_H * TILE_SIZE; // 176
/** The back wall is this many tiles tall; the floor starts right below it. */
export const WALL_ROWS = 3;
