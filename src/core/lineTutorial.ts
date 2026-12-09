import type { LoopFight } from './lineLoop';

/**
 * The first deep cast teaches "Giro di lenza" (decided 9/12): a rare fish, and the fight stops
 * the first time each thing happens, so he can explain it while it is on screen. Pure: which beat
 * a step reaches; scenes/LineScene.ts stops and shows it.
 */
export type TutorialBeat = 'start' | 'loop' | 'tell' | 'whirl' | 'dive';

/**
 * The beat the step from `before` to `after` reaches, if not `shown` yet (null `before`: the
 * fight is just starting). The start comes before anything else.
 */
export function tutorialBeat(before: LoopFight | null, after: LoopFight, shown: readonly string[]): TutorialBeat | null {
  const fresh = (b: TutorialBeat) => !shown.includes(b);
  if (fresh('start')) return 'start';
  if (!before) return null;
  if (fresh('loop') && after.counts.loops > before.counts.loops) return 'loop';
  if (fresh('tell') && after.fish.phase === 'tell' && before.fish.phase !== 'tell') return 'tell';
  // a whirlpool that has just appeared, still a warning
  const warned = (f: LoopFight) => f.hazards.filter((h) => h.kind === 'whirl' && h.warn > 0).length;
  if (fresh('whirl') && warned(after) > warned(before) && after.hazards.length > before.hazards.length) return 'whirl';
  if (fresh('dive') && after.fish.phase === 'bubbles' && before.fish.phase !== 'bubbles') return 'dive';
  return null;
}

/** The tutorial fish never escapes: the hearts go down (that is the lesson) but the last one stays. */
export function keepHooked(f: LoopFight): LoopFight {
  return f.outcome === 'escaped' ? { ...f, hearts: 1, outcome: null } : f;
}
