import { describe, expect, it } from 'vitest';
import type { RoomDef } from '../world/types';
import { addToBackpack, appearance, composeRoom, defaultHome, hasThingsOnTop, homeOf, placeItem, placeWithRiders, placementOf, placementProblem, ridersOf, toBackpackWithRiders, registerTemplate, registerViews, setSpriteCheck, stillWorks, resetRoom, toBackpack, turnsOf, type HomeState } from './home';

// a 7x8 room: back wall rows 0-2, floor rows 3-6 between the side trims, door at the bottom
const room: RoomDef = {
  id: 'camera',
  name: 'Prova',
  width: 7,
  height: 8,
  floor: ['floorWood'],
  windows: [2],
  doors: [{ x: 3, y: 7, to: 'salone', arrive: { x: 3, y: 3, facing: 'down' } }],
  placements: [
    { sprite: 'framedPictures', x: 4, y: 1, layer: 'wall', interact: 'quadretti' },
    { sprite: 'bed', x: 1, y: 3, w: 2, h: 2, interact: 'letto' },
    { sprite: 'nightstand', x: 5, y: 3, interact: 'comodino' },
    { sprite: 'bedsideRug', x: 3, y: 4, w: 2, layer: 'floor' },
    { sprite: 'shower', x: 5, y: 5, fixed: true, interact: 'doccia' },
  ],
};
const rooms = { camera: room };

describe('pieces retired from the starting house', () => {
  const withRetired: RoomDef = { ...room, placements: [...room.placements, { id: 'oldPainting', sprite: 'framedPictures', x: 1, y: 0, layer: 'wall', retired: true }] };
  it('a new house does not have them, and resetting the room does not bring them back', () => {
    const rs = { camera: withRetired };
    expect(defaultHome(rs).placed.map((p) => p.uid)).not.toContain('camera:oldPainting');
    expect(resetRoom(defaultHome(rs), 'camera', rs).placed.map((p) => p.uid)).not.toContain('camera:oldPainting');
  });
  it('one she still has keeps its look and place on the wall (its settings stay in the room)', () => {
    const rs = { camera: withRetired };
    const home: HomeState = { ...defaultHome(rs), placed: [...defaultHome(rs).placed, { uid: 'camera:oldPainting', sprite: 'framedPictures' as const, room: 'camera' as const, x: 1, y: 0 }] };
    const p = composeRoom(withRetired, home, rs).placements.find((x) => x.x === 1 && x.y === 0 && x.sprite === 'framedPictures');
    expect(p?.layer).toBe('wall');
  });
});

describe('the house as she arranged it', () => {
  it('at first everything is where the real floor plan puts it; fixed pieces are not items', () => {
    const home = defaultHome(rooms);
    expect(home.backpack).toEqual([]);
    expect(home.placed.map((p) => p.sprite)).toEqual(['framedPictures', 'bed', 'nightstand', 'bedsideRug']);
    expect(home.placed.every((p) => p.room === 'camera')).toBe(true);
    // the composed room is the original one
    expect(composeRoom(room, home, rooms).placements.map((p) => [p.sprite, p.x, p.y])).toEqual(
      expect.arrayContaining(room.placements.map((p) => [p.sprite, p.x, p.y])),
    );
    expect(composeRoom(room, home, rooms).placements).toHaveLength(room.placements.length);
  });

  it('moving a piece keeps how it looks and what it does', () => {
    const home = defaultHome(rooms);
    const stand = home.placed.find((p) => p.sprite === 'nightstand');
    if (!stand) throw new Error('no nightstand');
    const moved = placeItem(home, stand, 'camera', 5, 4, rooms);
    const p = composeRoom(room, moved, rooms).placements.find((x) => x.sprite === 'nightstand');
    expect([p?.x, p?.y, p?.interact]).toEqual([5, 4, 'comodino']);
  });

  it('into the backpack and out again, in another room too', () => {
    let home: HomeState = defaultHome(rooms);
    const stand = home.placed.find((p) => p.sprite === 'nightstand');
    if (!stand) throw new Error('no nightstand');
    home = toBackpack(home, stand.uid);
    expect(home.placed.some((p) => p.uid === stand.uid)).toBe(false);
    expect(home.backpack.map((b) => b.uid)).toEqual([stand.uid]);
    home = placeItem(home, home.backpack[0] as HomeState['backpack'][number], 'camera', 4, 6, rooms);
    expect(home.backpack).toEqual([]);
    expect(home.placed.find((p) => p.uid === stand.uid)).toMatchObject({ room: 'camera', x: 4, y: 6 });
  });

  it('what arrives in a parcel goes into the backpack', () => {
    const home = addToBackpack(defaultHome(rooms), { uid: 'lamp#1', sprite: 'floorLamp' });
    expect(home.backpack).toEqual([{ uid: 'lamp#1', sprite: 'floorLamp' }]);
  });
});

describe('where a piece can go', () => {
  const home = defaultHome(rooms);
  const stand = home.placed.find((p) => p.sprite === 'nightstand') as HomeState['placed'][number];
  const pics = home.placed.find((p) => p.sprite === 'framedPictures') as HomeState['placed'][number];
  const rug = home.placed.find((p) => p.sprite === 'bedsideRug') as HomeState['placed'][number];

  it('on the floor, not on the walls or outside', () => {
    expect(placementProblem(room, home, stand, 4, 3, rooms)).toBeNull();
    expect(placementProblem(room, home, stand, 0, 4, rooms)).toBe('fuori');
    expect(placementProblem(room, home, stand, 3, 2, rooms)).toBe('fuori');
    expect(placementProblem(room, home, stand, 3, 7, rooms)).toBe('fuori');
  });

  it('not on top of another piece (a rug can go under things, but not on another rug)', () => {
    expect(placementProblem(room, home, stand, 1, 3, rooms)).toBe('occupato');
    expect(placementProblem(room, home, stand, 5, 5, rooms)).toBe('occupato'); // the fixed shower
    expect(placementProblem(room, home, stand, 3, 4, rooms)).toBeNull(); // on the rug
    expect(placementProblem(room, home, rug, 1, 5, rooms)).toBeNull();
  });

  it('lights (overlay) hang over the pictures and the windows, never over the door or other lights', () => {
    registerTemplate('gen:provaLucine', { layer: 'wall', w: 2, overlay: true });
    const lights = { uid: 'l#1', sprite: 'gen:provaLucine' as const };
    const h = addToBackpack(home, lights);
    // over the pictures at 4 and the window at 2
    expect(placementProblem(room, h, lights, 3, 0, rooms)).toBeNull();
    expect(placementProblem(room, h, lights, 2, 0, rooms)).toBeNull();
    // and a picture can go under lights already there
    const h2 = placeItem(h, lights, 'camera', 4, 0, rooms);
    expect(placementProblem(room, h2, pics, 5, 0, rooms)).toBeNull();
    // two lights never on the same stretch
    const more = { uid: 'l#2', sprite: 'gen:provaLucine' as const };
    expect(placementProblem(room, addToBackpack(h2, more), more, 3, 0, rooms)).toBe('occupato');
  });

  it('wall pieces only on a free stretch of the back wall', () => {
    expect(placementProblem(room, home, pics, 5, 0, rooms)).toBeNull();
    expect(placementProblem(room, home, pics, 2, 0, rooms)).toBe('occupato'); // the window
    expect(placementProblem(room, home, pics, 0, 0, rooms)).toBe('fuori');
    expect(placementProblem(room, home, stand, 4, 0, rooms)).toBe('fuori');
  });

  it('never blocks the way: every door and every piece that matters stays reachable', () => {
    // the door is at (3,7): its inner tile (3,6) must stay free
    expect(placementProblem(room, home, stand, 3, 6, rooms)).toBe('blocca');
    // boxing the bed in: (1,5) and (2,5) are its only free sides once (3,3)/(3,4) are taken
    let h = placeItem(home, stand, 'camera', 3, 3, rooms);
    const big = { uid: 'x#1', sprite: 'credenzaPot' as const };
    h = addToBackpack(h, big);
    h = placeItem(h, big, 'camera', 3, 4, rooms);
    const third = { uid: 'x#2', sprite: 'credenzaPot' as const };
    h = addToBackpack(h, third);
    h = placeItem(h, third, 'camera', 1, 5, rooms);
    const fourth = { uid: 'x#3', sprite: 'credenzaPot' as const };
    expect(placementProblem(room, addToBackpack(h, fourth), fourth, 2, 5, rooms)).toBe('blocca');
  });
});

describe('the real house', () => {
  it('as built, every room works: doors connected, bed, stove, fridge, armchair, shower reachable', async () => {
    const { ROOMS } = await import('../world/rooms');
    const home = defaultHome(ROOMS);
    for (const def of Object.values(ROOMS)) if (def) expect(stillWorks(composeRoom(def, home, ROOMS)), def.id).toBe(true);
  });

  it('a new game has no arrangement saved: the default house until she moves something', async () => {
    const { newState } = await import('./state');
    const { ROOMS } = await import('../world/rooms');
    expect(newState().home).toBeNull();
    expect(homeOf(newState().home, ROOMS)).toEqual(defaultHome(ROOMS));
  });
});

describe('rooms added later', () => {
  it('a room that did not exist when she arranged the house comes with its own furniture', () => {
    const before = defaultHome(rooms); // knows only 'camera'
    const kitchen: RoomDef = { ...room, id: 'cucina', placements: [{ sprite: 'fridge', x: 2, y: 3, interact: 'frigo' }] };
    const after = homeOf(before, { camera: room, cucina: kitchen });
    expect(after.placed.filter((p) => p.room === 'cucina').map((p) => p.sprite)).toEqual(['fridge']);
    // and an emptied room stays empty: it is known
    const emptied = { ...before, placed: before.placed.filter((p) => p.room !== 'camera') };
    expect(homeOf(emptied, rooms).placed.filter((p) => p.room === 'camera')).toEqual([]);
  });
});

describe('against the wall, on top of furniture, turning', () => {
  const roomT: RoomDef = {
    ...room,
    placements: [
      { sprite: 'nightstand', x: 5, y: 3, interact: 'comodino', surface: { dy: -20 } },
      { sprite: 'bed', x: 1, y: 3, w: 2, h: 2, interact: 'letto' },
    ],
  };
  const roomsT = { camera: roomT };
  registerTemplate('gen:bookcase', { w: 2, againstWall: true });
  registerTemplate('gen:mokaTray', { layer: 'surface', solid: false });

  it('a bookcase only stands with its back to the back wall', () => {
    const home = addToBackpack(defaultHome(roomsT), { uid: 'b#1', sprite: 'gen:bookcase' });
    const it = { uid: 'b#1', sprite: 'gen:bookcase' as const };
    expect(placementProblem(roomT, home, it, 3, 3, roomsT)).toBeNull();
    expect(placementProblem(roomT, home, it, 3, 5, roomsT)).toBe('muro');
  });

  it('a moka goes on a piece of furniture with a top, never on the floor', () => {
    const home = addToBackpack(defaultHome(roomsT), { uid: 'm#1', sprite: 'gen:mokaTray' });
    const moka = { uid: 'm#1', sprite: 'gen:mokaTray' as const };
    expect(placementProblem(roomT, home, moka, 5, 3, roomsT)).toBeNull(); // on the nightstand
    expect(placementProblem(roomT, home, moka, 4, 5, roomsT)).toBe('sopra'); // the floor
    expect(placementProblem(roomT, home, moka, 1, 3, roomsT)).toBe('sopra'); // the bed has no top
    const on = placeItem(home, moka, 'camera', 5, 3);
    const second = { uid: 'm#2', sprite: 'gen:mokaTray' as const };
    expect(placementProblem(roomT, addToBackpack(on, second), second, 5, 3, roomsT)).toBe('occupato');
    // drawn on the top: the room gives it the host's height
    const p = composeRoom(roomT, on, roomsT).placements.find((x) => x.sprite === 'gen:mokaTray');
    expect(p?.dy).toBe(-20);
  });

  it('a piece with things on top cannot be moved until they are taken off', () => {
    const home = addToBackpack(defaultHome(roomsT), { uid: 'm#1', sprite: 'gen:mokaTray' });
    const on = placeItem(home, { uid: 'm#1', sprite: 'gen:mokaTray' }, 'camera', 5, 3);
    const stand = on.placed.find((p) => p.sprite === 'nightstand') as HomeState['placed'][number];
    expect(hasThingsOnTop(roomT, on, stand.uid, roomsT)).toBe(true);
    expect(hasThingsOnTop(roomT, home, stand.uid, roomsT)).toBe(false);
  });

  it('turning: four views when the piece has them, otherwise just mirrored', () => {
    registerViews('gen:cozyArmchair', { back: 'gen:cozyArmchair@back', side: 'gen:cozyArmchair@side' });
    expect(turnsOf('gen:cozyArmchair')).toBe(4);
    expect(appearance({ uid: 'a', sprite: 'gen:cozyArmchair', turn: 1 })).toEqual({ sprite: 'gen:cozyArmchair@side', flip: false });
    expect(appearance({ uid: 'a', sprite: 'gen:cozyArmchair', turn: 2 })).toEqual({ sprite: 'gen:cozyArmchair@back', flip: false });
    expect(appearance({ uid: 'a', sprite: 'gen:cozyArmchair', turn: 3 })).toEqual({ sprite: 'gen:cozyArmchair@side', flip: true });
    expect(turnsOf('gen:sled')).toBe(2);
    expect(appearance({ uid: 's', sprite: 'gen:sled', turn: 1 })).toEqual({ sprite: 'gen:sled', flip: true });
    const placed = placeItem(defaultHome(roomsT), { uid: 's#1', sprite: 'gen:sled', turn: 1 }, 'camera', 3, 5);
    expect(composeRoom(roomT, placed, roomsT).placements.find((p) => p.sprite === 'gen:sled')?.flip).toBe(true);
  });
});

describe('the arrangement remembers its rooms', () => {
  it('moving or stashing a piece keeps the list of known rooms (an emptied room stays empty)', () => {
    const home = defaultHome(rooms);
    const stand = home.placed.find((p) => p.sprite === 'nightstand') as HomeState['placed'][number];
    expect(placeItem(home, stand, 'camera', 5, 4).known).toEqual(['camera']);
    expect(toBackpack(home, stand.uid).known).toEqual(['camera']);
  });
});

describe('pieces redrawn in a later version', () => {
  it('a saved house picks up the new drawing of a default piece, keeping where it is and its colour', () => {
    const old = defaultHome(rooms);
    const stand = old.placed.find((p) => p.sprite === 'nightstand') as HomeState['placed'][number];
    const saved = { ...old, placed: old.placed.map((p) => (p.uid === stand.uid ? { ...p, x: 4, y: 6, tint: 'blu' } : p)) };
    const redrawn: RoomDef = { ...room, placements: room.placements.map((p) => (p.sprite === 'nightstand' ? { ...p, sprite: 'gen:sideTable' as const, turn: 1 } : p)) };
    const now = homeOf(saved, { camera: redrawn }).placed.find((p) => p.uid === stand.uid);
    expect(now).toMatchObject({ sprite: 'gen:sideTable', x: 4, y: 6, tint: 'blu' });
  });
});

describe('a saved house survives changes to the room definitions', () => {
  it('adding a fixed piece in the middle of a room does not scramble the furniture she already has', () => {
    const before: RoomDef = { ...room, placements: [
      { id: 'quadri', sprite: 'framedPictures', x: 4, y: 1, layer: 'wall', interact: 'quadretti' },
      { id: 'letto', sprite: 'bed', x: 1, y: 3, w: 2, h: 2, interact: 'letto' },
      { id: 'comodino', sprite: 'nightstand', x: 5, y: 3, interact: 'comodino' },
    ] };
    const saved = defaultHome({ camera: before });
    // a later version adds a built-in piece before the others
    const after: RoomDef = { ...before, placements: [before.placements[0] as RoomDef['placements'][number], { sprite: 'shower', x: 5, y: 5, fixed: true }, ...before.placements.slice(1)] };
    const home = homeOf(saved, { camera: after });
    const composed = composeRoom(after, home, { camera: after }).placements.filter((p) => !p.fixed);
    expect(composed.map((p) => [p.sprite, p.x, p.y, p.w ?? 1, p.h ?? 1])).toEqual([
      ['framedPictures', 4, 1, 1, 1],
      ['bed', 1, 3, 2, 2],
      ['nightstand', 5, 3, 1, 1],
    ]);
  });
});

describe('old saves and putting a room back', () => {
  const kitchen: RoomDef = { ...room, id: 'cucina', placements: [
    { id: 'mensola', sprite: 'gen:kitchenShelf', x: 2, y: 1, layer: 'wall' },
    { id: 'bancone', sprite: 'gen:kitchenCounter', x: 1, y: 3, fixed: true, addedLater: true, solid: false },
    { sprite: 'sideStove', x: 1, y: 4, fixed: true },
    { id: 'tavolino', sprite: 'gen:kitchenTable', x: 4, y: 4, w: 2, h: 2 },
    { id: 'sedia', sprite: 'gen:diningChair', x: 3, y: 5 },
  ] };
  const kr = { cucina: kitchen };

  it('a save from before stable ids (cucina#3 = the 4th piece back then) finds the right pieces', () => {
    // back then the counter did not exist: 0 shelf, 1 stove, 2 table, 3 chair
    const legacy: HomeState = { placed: [
      { uid: 'cucina#0', sprite: 'kitchenShelf', room: 'cucina', x: 2, y: 1 },
      { uid: 'cucina#2', sprite: 'kitchenTable', room: 'cucina', x: 4, y: 4 },
      { uid: 'cucina#3', sprite: 'chairLeft', room: 'cucina', x: 3, y: 5 },
    ], backpack: [], known: ['cucina'] };
    const home = homeOf(legacy, kr);
    expect(home.placed.map((p) => [p.uid, p.sprite])).toEqual([
      ['cucina:mensola', 'gen:kitchenShelf'],
      ['cucina:tavolino', 'gen:kitchenTable'],
      ['cucina:sedia', 'gen:diningChair'],
    ]);
    const table = composeRoom(kitchen, home, kr).placements.find((p) => p.sprite === 'gen:kitchenTable');
    expect([table?.w, table?.h]).toEqual([2, 2]);
  });

  it('"put the room back": her pieces where they started, what she bought into the backpack', () => {
    let home = defaultHome(kr);
    const chair = home.placed.find((p) => p.sprite === 'gen:diningChair') as HomeState['placed'][number];
    home = placeItem(home, chair, 'cucina', 2, 6);
    home = placeItem(addToBackpack(home, { uid: 'gen:bonsai#1', sprite: 'gen:bonsai' }), { uid: 'gen:bonsai#1', sprite: 'gen:bonsai' }, 'cucina', 3, 3);
    const back = resetRoom(home, 'cucina', kr);
    expect(back.placed.find((p) => p.uid === chair.uid)).toMatchObject({ x: 3, y: 5 });
    expect(back.placed.some((p) => p.uid === 'gen:bonsai#1')).toBe(false);
    expect(back.backpack.map((b) => b.uid)).toContain('gen:bonsai#1');
  });
});

describe('a piece whose drawing no longer exists (repair, never crash)', () => {
  it('is kept aside, not drawn, and comes back to the backpack when the drawing exists again', () => {
    const saved: HomeState = {
      ...defaultHome(rooms),
      placed: [...defaultHome(rooms).placed, { uid: 'gen:sparito#1', sprite: 'gen:sparito', room: 'camera', x: 3, y: 5 }],
      backpack: [{ uid: 'gen:sparito#2', sprite: 'gen:sparito' }],
    };
    setSpriteCheck((s) => s !== 'gen:sparito');
    try {
      const home = homeOf(saved, rooms);
      expect(home.placed.some((p) => p.sprite === 'gen:sparito')).toBe(false);
      expect(home.backpack).toEqual([]);
      expect(home.asleep?.map((p) => p.uid)).toEqual(['gen:sparito#1', 'gen:sparito#2']);
      expect(composeRoom(room, home, rooms).placements.some((p) => p.sprite === 'gen:sparito')).toBe(false);
      // the drawing is back (a later version): the pieces return, in the backpack
      setSpriteCheck(() => true);
      const back = homeOf(home, rooms);
      expect(back.asleep ?? []).toEqual([]);
      expect(back.backpack.map((b) => b.uid)).toEqual(['gen:sparito#1', 'gen:sparito#2']);
    } finally {
      setSpriteCheck(() => true);
    }
  });
});

describe('a turned piece: what Arreda shows is where it goes', () => {
  registerViews('gen:provaDivano', { back: 'gen:provaDivano@back', side: 'gen:provaDivano@side', shape: { front: { w: 3, h: 1 }, side: { w: 2, h: 3, dx: -5 } } });
  const sofa = { uid: 'gen:provaDivano#1', sprite: 'gen:provaDivano' as const };
  it('the footprint follows the view', () => {
    expect(placementOf({ ...sofa, turn: 0 }, 2, 3, rooms)).toMatchObject({ w: 3, h: 1 });
    expect(placementOf({ ...sofa, turn: 1 }, 2, 3, rooms)).toMatchObject({ w: 2, h: 3, dx: -5 });
  });
  it('the mirrored side keeps its back against the other wall', () => {
    // side view drawn 32px wide: flush left (dx -5) facing right, so flush right (dx +5) mirrored
    expect(placementOf({ ...sofa, turn: 3 }, 2, 3, rooms, (s) => (s === 'gen:provaDivano@side' ? 32 : 0))).toMatchObject({ flip: true, dx: 5 });
  });
});

describe('moving a piece with things on top', () => {
  // a 2x1 table with a surface; a moka on each of its tiles
  const roomM: RoomDef = { ...room, placements: [] };
  const roomsM = { camera: roomM };
  registerTemplate('gen:provaTavolo', { w: 2, surface: { dy: -10 } });
  registerTemplate('gen:mokaTray', { layer: 'surface', solid: false });
  const table = { uid: 't#1', sprite: 'gen:provaTavolo' as const };
  const moka1 = { uid: 'm#1', sprite: 'gen:mokaTray' as const };
  const moka2 = { uid: 'm#2', sprite: 'gen:mokaTray' as const };
  const start = (): HomeState => {
    let h: HomeState = { placed: [], backpack: [], known: ['camera'] };
    h = placeItem(h, table, 'camera', 1, 3);
    h = placeItem(h, moka1, 'camera', 1, 3);
    return placeItem(h, moka2, 'camera', 2, 3);
  };

  it('the things on top move with it, in the same spots', () => {
    expect(ridersOf(start(), 't#1', roomsM).map((r) => r.uid)).toEqual(['m#1', 'm#2']);
    const h = placeWithRiders(start(), table, 'camera', 3, 5, roomsM);
    const at = (uid: string) => h.placed.find((p) => p.uid === uid);
    expect(at('t#1')).toMatchObject({ x: 3, y: 5 });
    expect(at('m#1')).toMatchObject({ x: 3, y: 5 });
    expect(at('m#2')).toMatchObject({ x: 4, y: 5 });
  });

  it('while it is in her hands, the things on top do not get in the way', () => {
    expect(placementProblem(roomM, start(), table, 2, 3, roomsM)).toBeNull();
  });

  it('what no longer fits on the top goes in the backpack', () => {
    registerTemplate('gen:provaSgabello', { surface: { dy: -10 } });
    // in her hands the table becomes one tile wide (as when a piece turns and gets narrower)
    const h = placeWithRiders(start(), { uid: 't#1', sprite: 'gen:provaSgabello' }, 'camera', 4, 5, roomsM);
    expect(h.placed.filter((p) => p.uid.startsWith('m#'))).toHaveLength(1);
    expect(h.backpack.map((b) => b.uid)).toHaveLength(1);
  });

  it('into the backpack, it takes the things on top with it', () => {
    const h = toBackpackWithRiders(start(), 't#1', roomsM);
    expect(h.placed).toEqual([]);
    expect(h.backpack.map((b) => b.uid)).toEqual(['t#1', 'm#1', 'm#2']);
  });

  it('a rug carries nothing: what stands on it stays', () => {
    registerTemplate('gen:provaTappeto', { w: 2, h: 2, layer: 'floor' });
    let h: HomeState = { placed: [], backpack: [], known: ['camera'] };
    h = placeItem(h, { uid: 'r#1', sprite: 'gen:provaTappeto' }, 'camera', 1, 4);
    h = placeItem(h, { uid: 'c#1', sprite: 'nightstand' }, 'camera', 1, 4);
    expect(ridersOf(h, 'r#1', roomsM)).toEqual([]);
  });
});
