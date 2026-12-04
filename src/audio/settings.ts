/** Audio preferences, per device (they are not game progress). */
export interface AudioSettings {
  /** her choice: 'luoghi' (every place its own, core/placeMusic.ts) or the id of a track she owns */
  track: string;
  /** the one-time move to 'luoghi' when the places got their music (4/12) is done */
  places?: boolean;
  /** 0..1 */
  music: number;
  sfx: number;
}

const KEY = 'casa:audio';
const DEFAULTS: AudioSettings = { track: 'luoghi', music: 0.5, sfx: 0.7 };

export function audioSettings(): AudioSettings {
  let saved: Partial<AudioSettings>;
  try {
    saved = JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<AudioSettings>;
  } catch {
    return { ...DEFAULTS };
  }
  // once: a track chosen before the places had their music would cover the new lake and museum
  // music forever; she goes back to "Musica dei luoghi" (and can choose again)
  if (!saved.places) return saveAudioSettings({ ...saved, track: 'luoghi', places: true });
  return { ...DEFAULTS, ...saved };
}

export function saveAudioSettings(patch: Partial<AudioSettings>): AudioSettings {
  let saved: Partial<AudioSettings> = {};
  try {
    saved = JSON.parse(window.localStorage.getItem(KEY) ?? '{}') as Partial<AudioSettings>;
  } catch {
    // unreadable: start from the defaults
  }
  // every save is of this version: the one-time move above is behind it
  const next = { ...DEFAULTS, ...saved, ...patch, places: true };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // not persisted
  }
  return next;
}
