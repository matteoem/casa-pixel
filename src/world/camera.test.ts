import { describe, expect, it } from 'vitest';
import { cameraFor, roomOrigin } from './camera';

const SCREEN = { w: 272, h: 176 };

describe('the camera', () => {
  it('a room as small as the screen (or smaller) stays still and centred, as in the house', () => {
    expect(cameraFor({ w: 272, h: 176 }, SCREEN, { x: 10, y: 10 })).toEqual({ x: 0, y: 0 });
    expect(cameraFor({ w: 208, h: 144 }, SCREEN, { x: 200, y: 140 })).toEqual({ x: 0, y: 0 });
    // the room is centred inside the screen, on whole tiles
    expect(roomOrigin({ w: 13, h: 9 }, { w: 17, h: 11 })).toEqual({ x: 2, y: 1 });
    expect(roomOrigin({ w: 17, h: 11 }, { w: 17, h: 11 })).toEqual({ x: 0, y: 0 });
  });

  it('a big room: she stays in the middle of the screen', () => {
    expect(cameraFor({ w: 1088, h: 528 }, SCREEN, { x: 500, y: 300 })).toEqual({ x: 500 - 136, y: 300 - 88 });
  });

  it('never past the edges: no black beyond the room', () => {
    expect(cameraFor({ w: 1088, h: 528 }, SCREEN, { x: 5, y: 5 })).toEqual({ x: 0, y: 0 });
    expect(cameraFor({ w: 1088, h: 528 }, SCREEN, { x: 1080, y: 520 })).toEqual({ x: 1088 - 272, y: 528 - 176 });
  });

  it('a room big on one side only follows her on that side', () => {
    expect(cameraFor({ w: 1088, h: 176 }, SCREEN, { x: 600, y: 170 })).toEqual({ x: 600 - 136, y: 0 });
    // a big room is not centred on its big side
    expect(roomOrigin({ w: 68, h: 9 }, { w: 17, h: 11 })).toEqual({ x: 0, y: 1 });
  });

  it('whole pixels only (pixel art)', () => {
    const c = cameraFor({ w: 1088, h: 528 }, SCREEN, { x: 400.6, y: 300.3 });
    expect(Number.isInteger(c.x) && Number.isInteger(c.y)).toBe(true);
  });
});
