/**
 * The time of day, as a look: daylight, a warm evening after 18:00, deep blue night later on
 * (the house gives it the game day's phase). Indoors the dark veil is left out: see roomLighting.
 * Pure: give it a Date, get the look.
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

/** The rooms out in the open: only there the evening and the night get dark. */
const OUTDOORS: ReadonlySet<string> = new Set(['cortile', 'esterno', 'lago', 'abissi', 'isola', 'prato']);

/**
 * The look of a room: indoors it is never dark (she often plays in the evening: a dark screen spoils
 * it), but the lamps still come on and the windows show the night; the garden follows the hour, and
 * the lamps she puts there light it.
 */
export function roomLighting(base: Lighting, room: string): Lighting {
  return OUTDOORS.has(room) ? base : { ...base, tint: 0xffffff, tintAlpha: 0 };
}
