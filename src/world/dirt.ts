import type { DirtSpot } from '../core/dirt';

/**
 * Where dirt can show up on cleaning days (4 of these each time). Free floor tiles, never on a
 * door: dirt is not solid, so it can never block a path.
 */
export const DIRT_SPOTS: readonly DirtSpot[] = [
  { id: 'salone-tavolo', room: 'salone', x: 6, y: 9, kind: 'stain' },
  { id: 'salone-camino', room: 'salone', x: 12, y: 8, kind: 'stain' },
  { id: 'salone-sacchetto', room: 'salone', x: 3, y: 9, kind: 'bag' },
  { id: 'cucina-fornelli', room: 'cucina', x: 4, y: 8, kind: 'stain' },
  { id: 'cucina-tavolino', room: 'cucina', x: 7, y: 5, kind: 'stain' },
  { id: 'cucina-sacchetto', room: 'cucina', x: 9, y: 8, kind: 'bag' },
  { id: 'camera-letto', room: 'camera', x: 6, y: 6, kind: 'stain' },
  { id: 'camera-sacchetto', room: 'camera', x: 1, y: 7, kind: 'bag' },
  { id: 'corridoio-frigo', room: 'corridoio', x: 5, y: 5, kind: 'stain' },
  { id: 'corridoio-sacchetto', room: 'corridoio', x: 9, y: 3, kind: 'bag' },
  { id: 'bagno-doccia', room: 'bagno', x: 4, y: 4, kind: 'stain' },
  { id: 'bagno-angolo', room: 'bagno', x: 2, y: 6, kind: 'stain' },
  { id: 'bagno-sacchetto', room: 'bagno', x: 6, y: 4, kind: 'bag' },
];
