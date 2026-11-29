/** Audio preferences, per device (they are not game progress). */
export interface AudioSettings {
  /** id of the track playing (must be owned; 'home' is free) */
  track: string;
  /** 0..1 */
  music: number;
  sfx: number;
}

const KEY = 'casa:audio';
const DEFAULTS: AudioSettings = { track: 'home', music: 0.5, sfx: 0.7 };

export function audioSettings(): AudioSettings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<AudioSettings>) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveAudioSettings(patch: Partial<AudioSettings>): AudioSettings {
  const next = { ...audioSettings(), ...patch };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // not persisted
  }
  return next;
}
