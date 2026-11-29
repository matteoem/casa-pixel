/**
 * The house follows the real clock: daylight during the day, a warm evening after 18:00
 * (when she usually plays), deep blue night later on. Pure: give it a Date, get the look.
 */
export type Phase = 'morning' | 'day' | 'evening' | 'night';

export interface Lighting {
  readonly phase: Phase;
  /** Colour multiplied over the whole room, and how strongly. */
  readonly tint: number;
  readonly tintAlpha: number;
  /** Lamps glow (and their light pools show). */
  readonly lampsOn: boolean;
  /** Windows show the night sky instead of daylight. */
  readonly windowsNight: boolean;
}

const LOOKS: Record<Phase, Omit<Lighting, 'phase'>> = {
  morning: { tint: 0xd8e4ff, tintAlpha: 0.12, lampsOn: false, windowsNight: false },
  day: { tint: 0xffffff, tintAlpha: 0, lampsOn: false, windowsNight: false },
  evening: { tint: 0x6e5a8c, tintAlpha: 0.42, lampsOn: true, windowsNight: true },
  night: { tint: 0x2e3170, tintAlpha: 0.55, lampsOn: true, windowsNight: true },
};

export function phaseAt(date: Date): Phase {
  const h = date.getHours();
  if (h >= 21 || h < 6) return 'night';
  if (h >= 18) return 'evening';
  if (h < 10) return 'morning';
  return 'day';
}

export function lightingAt(date: Date): Lighting {
  const phase = phaseAt(date);
  return { phase, ...LOOKS[phase] };
}
