import { describe, expect, it } from 'vitest';
import { PLACES, hearTrack, onSale, trackFor } from './placeMusic';
import { newState } from './state';

const owns = (ids: string[]) => (id: string) => ids.includes(id);

describe('the music of the places (4/12)', () => {
  it('with "Musica dei luoghi" every place plays its own, the house plays Home', () => {
    expect(trackFor('lago', PLACES, owns([]))).toBe('lago');
    expect(trackFor('museo', PLACES, owns([]))).toBe('atrio');
    expect(trackFor('museoPesci', PLACES, owns([]))).toBe('museo');
    expect(trackFor('museoInsetti', PLACES, owns([]))).toBe('museo');
    expect(trackFor('salone', PLACES, owns([]))).toBe('home');
    expect(trackFor('grotta', PLACES, owns([]))).toBe('home');
  });

  it('a track she chose plays everywhere, the lake too', () => {
    expect(trackFor('lago', 'spring', owns(['spring']))).toBe('spring');
    expect(trackFor('salone', 'spring', owns(['spring']))).toBe('spring');
  });

  it('a chosen track she does not own (any more) falls back to the places', () => {
    expect(trackFor('lago', 'spring', owns([]))).toBe('lago');
  });

  it('the first time in a place she has heard its track: once, and nothing changes elsewhere', () => {
    const s = newState();
    expect(s.musicHeard).toEqual([]);
    const a = hearTrack(s, 'lago');
    expect(a.musicHeard).toEqual(['lago']);
    expect(hearTrack(a, 'lago')).toBe(a);
    expect(hearTrack(a, 'salone')).toBe(a);
    expect(hearTrack(hearTrack(a, 'museoPesci'), 'museoInsetti').musicHeard).toEqual(['lago', 'museo']);
  });

  it('the shop sells a place track only once she has heard it there; the others as before', () => {
    const s = newState();
    expect(onSale({ id: 'lago', place: true }, s)).toBe(false);
    expect(onSale({ id: 'lago', place: true }, hearTrack(s, 'lago'))).toBe(true);
    expect(onSale({ id: 'spring' }, s)).toBe(true);
  });
});
