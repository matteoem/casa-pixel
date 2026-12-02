import { describe, expect, it } from 'vitest';
import { ROOMS } from '../world/rooms';
import './catalog';
import { composeRoom, homeOf, stillWorks } from './home';
import { migrate } from './saves';
import { SPOILS_AFTER, RECIPE_BOOK } from '../content/cookbook';
import { gameNowOf } from './calendar';
import { toCollect } from './collect';
import { spoil, wakeAfterAbsence } from './daily';
import { questStatus } from './quests';
import { recordAnswers } from './stats';
import { monthView, nextPrize } from './streakCalendar';
import { checkTrophies } from './trophies';

/**
 * Real saves (private, in reference/saves/*.json, never in the public repo): every version of the
 * game must open them without losing anything. Skipped when the folder is not there.
 * To add one: export the save from the phone (or copy it from the backup repo) into that folder.
 */
const SAVES = import.meta.glob('../../reference/saves/*.json', { eager: true, import: 'default' }) as Record<string, Record<string, unknown>>;
const files = Object.keys(SAVES);

describe.skipIf(!files.length)('real saves still open with this version', () => {
  for (const f of files) {
    it(f, () => {
      const raw = SAVES[f] as Record<string, unknown>;
      const s = migrate(raw);
      // progress is never lost
      expect(s.xp).toBe(raw.xp);
      expect(s.coins).toBe(raw.coins);
      expect(s.schede.length).toBe((raw.schede as unknown[] | undefined)?.length ?? 0);
      expect(s.cookXp).toBe(raw.cookXp ?? 0);
      // the house: no piece disappears, and every room still works (reachable doors, essentials)
      const home = homeOf(s.home, ROOMS);
      const before = s.home ? s.home.placed.length + s.home.backpack.length + (s.home.asleep?.length ?? 0) : 0;
      expect(home.placed.length + home.backpack.length + (home.asleep?.length ?? 0)).toBeGreaterThanOrEqual(before);
      for (const def of Object.values(ROOMS)) {
        if (!def) continue;
        expect(stillWorks(composeRoom(def, home, ROOMS)), `${f}: ${def.id}`).toBe(true);
      }
      // what she meets on coming in with this version runs on her save without breaking
      const t = new Date(2026, 11, 3, 18);
      const woke = wakeAfterAbsence(s, t);
      expect(() => {
        spoil(woke, t, SPOILS_AFTER);
        toCollect(woke, t);
        monthView(woke, 2026, 11, t);
        nextPrize(woke, t);
        checkTrophies(woke, t, RECIPE_BOOK.map((r) => r.id));
        questStatus(woke, gameNowOf(woke.calendar), t);
        recordAnswers(woke, { '1': { answered: 1, wrong: 0 } }, t);
      }).not.toThrow();
    });
  }
});
