import { describe, expect, it } from 'vitest';
import { lightingAt, roomLighting } from './lighting';

const at = (h: number, m = 0) => new Date(2026, 10, 30, h, m);

describe('lightingAt', () => {
  it('evening from 18:00: lamps on, dark windows, warm tint', () => {
    const l = lightingAt(at(18));
    expect(l.phase).toBe('evening');
    expect(l.lampsOn).toBe(true);
    expect(l.windowsNight).toBe(true);
    expect(l.tintAlpha).toBeGreaterThan(0);
  });

  it('night from 21:00 until dawn is darker than the evening', () => {
    expect(lightingAt(at(21)).phase).toBe('night');
    expect(lightingAt(at(2, 30)).phase).toBe('night');
    expect(lightingAt(at(5, 59)).phase).toBe('night');
    expect(lightingAt(at(23)).tintAlpha).toBeGreaterThan(lightingAt(at(19)).tintAlpha);
  });

  it('morning before work: daylight in the windows, lamps off', () => {
    const l = lightingAt(at(7, 30));
    expect(l.phase).toBe('morning');
    expect(l.lampsOn).toBe(false);
    expect(l.windowsNight).toBe(false);
  });

  it('daytime has no tint at all', () => {
    const l = lightingAt(at(12));
    expect(l.phase).toBe('day');
    expect(l.tintAlpha).toBe(0);
    expect(l.lampsOn).toBe(false);
  });

  it('phase boundaries', () => {
    expect(lightingAt(at(17, 59)).phase).toBe('day');
    expect(lightingAt(at(20, 59)).phase).toBe('evening');
    expect(lightingAt(at(6)).phase).toBe('morning');
    expect(lightingAt(at(9, 59)).phase).toBe('morning');
    expect(lightingAt(at(10)).phase).toBe('day');
  });
});

describe('indoors it is never dark', () => {
  it('in the house the evening has no dark veil, but the lamps are on and the windows show the night', () => {
    const l = roomLighting(lightingAt(at(22)), 'salone');
    expect(l.tintAlpha).toBe(0);
    expect(l.lampsOn).toBe(true);
    expect(l.windowsNight).toBe(true);
    expect(roomLighting(lightingAt(at(22)), 'grotta').tintAlpha).toBe(0);
  });

  it('only the garden gets dark: her lamps out there light it', () => {
    const l = roomLighting(lightingAt(at(22)), 'cortile');
    expect(l.tintAlpha).toBeGreaterThan(0);
    expect(l.lampsOn).toBe(true);
  });
});
