/**
 * Sprites cut from the generated sheets (tools/slice_sheet.py) into src/assets/sprites/<group>/:
 *   ingredients/<id>.png   32 px, the cooking ingredients
 *   dishes/<recipe id>.png 40 px, finished dishes
 *   ui/<name>.png          32 px, kitchen tools, delivery, stars, phone app icons (app-<app>)
 *   emotes/<name>.png      20 px, balloons over her head
 *   stages/<name>.png      40 px, dishes halfway through (plated, before the toppings)
 *   pieces/<ingredient>.png 12 px, toppings to drop on a plate
 *   fish/<species>.png     the fish of the recipe lake (content/fish.ts)
 *   insects/<id>.png       the insects of the shores (content/insects.ts), pose A; <id>-2 pose B
 *   field/<id>.png         the insects as she meets them on the lake shores, small (8-14 px: tools/field_insects.py)
 *   museum/<species>.png   the fish in the ants' museum, at their museum size (content/museum.ts), pose A; <id>-2 pose B
 * Generic art (no personal content): it ships in the public build.
 */
const files = import.meta.glob('../assets/sprites/*/*.png', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const URLS: Record<string, string> = {};
for (const [path, url] of Object.entries(files)) {
  const m = /sprites\/([^/]+)\/([^/]+)\.png$/.exec(path);
  if (m && !m[2]?.startsWith('_')) URLS[`${m[1]}/${m[2]}`] = url;
}

export type SpriteGroup = 'ingredients' | 'dishes' | 'ui' | 'emotes' | 'stages' | 'pieces' | 'furniture' | 'fish' | 'insects' | 'museum' | 'field';

export function spriteUrl(group: SpriteGroup, name: string): string {
  return URLS[`${group}/${name}`] ?? '';
}

export function hasSprite(group: SpriteGroup, name: string): boolean {
  return Boolean(URLS[`${group}/${name}`]);
}

/** Phaser texture key (ingredients keep the key the kitchen already uses). */
export function spriteKey(group: SpriteGroup, name: string): string {
  return group === 'ingredients' ? `cook:ing:${name}` : `${group}:${name}`;
}

/** Every sprite with its texture key, for the boot loader. */
export function allSprites(): { key: string; url: string }[] {
  return Object.entries(URLS).map(([k, url]) => {
    const [group, name] = k.split('/') as [SpriteGroup, string];
    return { key: spriteKey(group, name), url };
  });
}
