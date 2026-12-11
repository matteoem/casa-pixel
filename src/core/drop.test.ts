import { describe, expect, it } from 'vitest';
import { antsComplete, jarAntRoom, placeDrop, takeDrop } from './drop';
import { backpack } from './magic';
import { newState, type GameState } from './state';

const at = (stage: number, drop: GameState['colony']['drop'] = 'museo'): GameState => ({ ...newState(), colony: { ...newState().colony, stage, drop } });

describe('the Drop (decided 10/12): from the museum to the queen, who makes it a goddess', () => {
  it('the jar ant gives it to her only once the queen is back', () => {
    expect(takeDrop(at(4))).toBeNull();
    expect(takeDrop(at(5))!.colony.drop).toBe('portata');
    expect(takeDrop(at(5, 'portata'))).toBeNull();
  });

  it('carried: in the Zaino; on its altar: gone from the Zaino, the queen\'s gift there instead', () => {
    expect(backpack(at(5, 'portata'), 0).map((i) => i.id)).toContain('goccia');
    const s = placeDrop(at(5, 'portata'))!;
    expect(s.colony.drop).toBe('altare');
    const ids = backpack(s, 0).map((i) => i.id);
    expect(ids).not.toContain('goccia');
    expect(ids).toContain('dono');
    expect(placeDrop(at(5))).toBeNull();
  });

  it('the ants are complete with stage 5 and the Drop on its altar (the contest is extra)', () => {
    expect(antsComplete(at(5, 'portata'))).toBe(false);
    expect(antsComplete(at(5, 'altare'))).toBe(true);
  });

  it('the jar ant leaves the museum with the jar and keeps it in the queen\'s hall', () => {
    expect(jarAntRoom(at(5))).toBe('museo');
    expect(jarAntRoom(at(5, 'portata'))).toBe('coloniaRegina');
    expect(jarAntRoom(at(5, 'altare'))).toBe('coloniaRegina');
  });
});
