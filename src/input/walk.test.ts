import { describe, expect, it } from 'vitest';
import { nextMove, REST, TURN_HOLD_MS, type Hold } from './walk';
import type { Dir } from './input';

/** feeds a sequence of (time, direction held) and collects what she does at each read */
function play(facing: Dir, reads: [number, Dir | null][]): string[] {
  let h: Hold = REST;
  const out: string[] = [];
  for (const [t, d] of reads) {
    const r = nextMove(h, d, facing, t);
    h = r.hold;
    if (r.act !== 'none') out.push(`${t}:${r.act}`);
    if (r.act !== 'none' && d) facing = d;
  }
  return out;
}

describe('a tap turns her, holding walks (like the Game Boy RPGs)', () => {
  it('a short tap towards another direction only turns her on the spot', () => {
    expect(play('down', [[0, 'left'], [40, 'left'], [80, 'left'], [100, null], [200, null]])).toEqual(['0:turn']);
  });

  it('holding that direction a moment longer: she turns, then walks', () => {
    expect(play('down', [[0, 'left'], [50, 'left'], [TURN_HOLD_MS, 'left'], [TURN_HOLD_MS + 20, 'left']])).toEqual(['0:turn', `${TURN_HOLD_MS}:step`, `${TURN_HOLD_MS + 20}:step`]);
  });

  it('towards where she already looks: she walks at once', () => {
    expect(play('left', [[0, 'left'], [10, 'left']])).toEqual(['0:step', '10:step']);
  });

  it('changing direction while walking (without letting go): no pause, she walks the new way', () => {
    expect(play('left', [[0, 'left'], [170, 'up'], [340, 'up']])).toEqual(['0:step', '170:step', '340:step']);
  });

  it('after letting go, the next tap towards another direction turns again', () => {
    expect(play('left', [[0, 'left'], [170, null], [300, 'down'], [330, null]])).toEqual(['0:step', '300:turn']);
  });
});
