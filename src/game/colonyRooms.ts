/**
 * Inside the colony, as she plays it (decided 9-10/12): the people of the rooms, the Decana's
 * storeroom (rebuilding, barter, building the nine pieces), the queen (her judgement of the guest
 * room and her shop), the Drop carried from the museum to its altar, the portal. The core decides
 * (core/colony.ts, contest.ts, queenShop.ts, drop.ts, colonyPortal.ts); this asks and talks. All
 * the lines are drafts (content/colonyRooms.ts).
 */
import { furnitureDataUrl } from '../art/textures';
import { hasSprite, spriteUrl } from '../art/sprites';
import type { PieceSprite } from '../art/furniture';
import { sfx } from '../audio/sfx';
import { CRAFTS, type CraftTheme } from '../content/crafting';
import { MATERIAL_WORDS } from '../content/colony';
import { whereText, DOOR_FIRST, GARDENER_LINES, GUARD_LINES, JAR_LINES, NURSE_LINES, PORTAL_LINES, QUEEN_LINES, STORE_LINES } from '../content/colonyRooms';
import { barter, BARTER_DUST, BARTER_MATS, MATERIALS, nextStage, type Material } from '../core/colony';
import { buyColonyPortal, COLONY_PORTAL, PORTAL_TRIP_DUST, portalForSale, portalTrip } from '../core/colonyPortal';
import { contestOver, craft, judge, TIERS } from '../core/contest';
import { placeDrop, takeDrop } from '../core/drop';
import { buyFromQueen, queenOffer } from '../core/queenShop';
import { homeOf } from '../core/home';
import { markTipSeen } from '../core/state';
import { services } from '../services';
import { colonyStall, type StallHave } from '../ui/colonyStall';
import { contestPanel } from '../ui/contestPanel';
import { giftUrl } from '../ui/phone';
import { choose, think } from '../ui/overlays';
import { unbox } from '../ui/unbox';
import { ROOMS } from '../world/rooms';
import { matsText, talkToElder } from './colony';
import { logEvent } from './log';
import { now, store } from './store';

const me = (lines: readonly string[]) => {
  const { hud, modals } = services();
  return think(hud, modals, lines);
};
/** an ant talks: her portrait if drawn (ui/portrait-<name>), her little figure until then */
const ant = (sprite: string, lines: readonly string[], portrait?: string) => {
  const { hud, modals } = services();
  const face = portrait && hasSprite('ui', portrait) ? spriteUrl('ui', portrait) : furnitureDataUrl(sprite as PieceSprite);
  return think(hud, modals, lines, face);
};
const ask = (title: string, options: readonly string[]) => {
  const { hud, modals } = services();
  return choose(hud, modals, title, options);
};
const queen = (lines: readonly string[]) => ant('gen:antQueen', lines, 'portrait-ant-regina');
const jarAnt = (lines: readonly string[]) => ant('gen:antJar', lines, 'portrait-ant-barattolo');
const elder = (lines: readonly string[]) => ant('gen:antElder', lines, 'portrait-ant-decana');

/** What a piece costs, said: "2 rametti e 1 seme, 2 pizzichi" (and the coins first, when there are). */
function costText(c: { readonly mats: Readonly<Partial<Record<Material, number>>>; readonly dust: number; readonly coins?: number }): string {
  return [...(c.coins ? [`${c.coins} monetine`] : []), matsText(c.mats), `${c.dust} pizzichi`].join(', ');
}

/** The ants of the rooms that only talk, and the pieces she built. Null for any other interaction (her own lines: FLAVOR). */
export function colonyTalk(id: string): Promise<void> | null {
  const lines: Record<string, () => Promise<void>> = {
    'formicaColonia:guardia': () => ant('gen:antGuard', GUARD_LINES, 'portrait-ant-guardia'),
    'formicaColonia:giardiniera': () => ant('gen:antGardener', GARDENER_LINES, 'portrait-ant-giardiniera'),
    'formicaColonia:balia': () => ant('gen:antNurse', NURSE_LINES, 'portrait-ant-balia'),
  };
  const built = id.startsWith('mobileColonia:') ? CRAFTS.find((c) => c.id === id.slice('mobileColonia:'.length)) : null;
  if (built) lines[id] = () => me([`${built.name}.`, 'L’ho costruito con la Decana, coi materiali del Prato Alto.']);
  if (id === 'tronoRegina') lines[id] = () => me(['Il trono della regina, in miniatura.', 'Il premio della regina: la mia sala degli ospiti era degna di lei.']);
  const f = lines[id];
  if (!f) return null;
  logEvent('colony', `talk ${id}`);
  return f();
}

/** Her thought the first time the door of the colony is open. */
export async function doorWelcomeIfDue(): Promise<void> {
  const r = markTipSeen(store.state, 'coloniaDentro');
  if (!r.first) return;
  store.set(r.state);
  await me(DOOR_FIRST);
}

/**
 * The Decana in the storeroom (stage 2 on): rebuilding while stages are left, the barter, and
 * from stage 5 the nine pieces of the guest room.
 */
export async function storeroomElder(): Promise<void> {
  const s = store.state;
  const o = STORE_LINES.options;
  const opts = [...(nextStage(s, now()) ? [o.build] : []), o.barter, ...(s.colony.stage >= 5 ? [o.craft] : []), o.bye];
  const pick = await ask(STORE_LINES.menu, opts);
  const what = pick === null ? o.bye : opts[pick];
  if (what === o.build) return talkToElder();
  if (what === o.barter) return barterHere();
  if (what === o.craft) return craftHere();
}

async function barterHere(): Promise<void> {
  const s = store.state;
  const owned = MATERIALS.reduce((n, m) => n + (s.colony.mats[m] ?? 0), 0);
  const ways = STORE_LINES.barterPay(BARTER_MATS, BARTER_DUST);
  const can = [owned >= BARTER_MATS, s.magic.dust >= BARTER_DUST];
  if (!can.some(Boolean)) return elder(STORE_LINES.barterNone);
  const way = await ask(STORE_LINES.barterHow, ways.filter((_, i) => can[i]));
  if (way === null) return;
  const byDust = !can[0] || way === 1;
  const pay: Partial<Record<Material, number>> = {};
  if (!byDust) {
    for (let k = 1; k <= BARTER_MATS; k++) {
      const left = MATERIALS.filter((m) => (s.colony.mats[m] ?? 0) - (pay[m] ?? 0) > 0);
      const p = await ask(STORE_LINES.barterPick(k, BARTER_MATS), left.map((m) => `${MATERIAL_WORDS[m][0]} (${(s.colony.mats[m] ?? 0) - (pay[m] ?? 0)})`));
      if (p === null) return;
      const m = left[p]!;
      pay[m] = (pay[m] ?? 0) + 1;
    }
  }
  const w = await ask(STORE_LINES.barterWant, MATERIALS.map((m) => MATERIAL_WORDS[m][0]));
  if (w === null) return;
  const want = MATERIALS[w]!;
  const next = barter(store.state, byDust ? 'dust' : pay, want);
  if (!next) return elder(STORE_LINES.barterNone);
  store.set(next);
  logEvent('colony', `barter ${byDust ? 'dust' : 'mats'} ${want}`);
  sfx.confirm();
  services().toast(`+1 ${MATERIAL_WORDS[want][0]} · nello Zaino (${next.colony.mats[want] ?? 0})`);
  await elder(STORE_LINES.barterDone);
}

/** What she has, for the counter. */
const haveNow = (): StallHave => ({ coins: store.state.coins, mats: store.state.colony.mats, dust: store.state.magic.dust });
const face = (portrait: string, sprite: string) => (hasSprite('ui', portrait) ? spriteUrl('ui', portrait) : furnitureDataUrl(sprite as PieceSprite));

/** The nine pieces on the Decana's shelves, one shelf per theme; A builds (after a question), until B. */
async function craftHere(): Promise<void> {
  if (CRAFTS.every((c) => store.state.colony.crafted.includes(c.id))) return elder(STORE_LINES.craftAllDone);
  const { hud, modals } = services();
  const themes = Object.entries(STORE_LINES.themes) as [CraftTheme, string][];
  const order = themes.flatMap(([t]) => CRAFTS.filter((c) => c.theme === t));
  let start = 0;
  for (;;) {
    const built = (id: string) => store.state.colony.crafted.includes(id);
    const pick = await colonyStall(hud, modals, {
      sign: STORE_LINES.craftSign,
      face: face('portrait-ant-decana', 'gen:antElder'),
      have: haveNow(),
      hint: '✚ scegli · A costruisci · B esci',
      start,
      shelves: themes.map(([t, title]) => ({
        title,
        pieces: CRAFTS.filter((c) => c.theme === t).map((c) => ({
          image: furnitureDataUrl(c.sprite as PieceSprite),
          name: c.name,
          note: built(c.id) ? STORE_LINES.craftBuilt : `${whereText(c)} · ${STORE_LINES.craftCounts}`,
          cost: built(c.id) ? null : c,
          ...(built(c.id) ? { done: 'Fatto' } : {}),
        })),
      })),
    });
    if (pick === null) return;
    start = pick;
    const c = order[pick]!;
    if (built(c.id)) {
      await elder(STORE_LINES.craftAgain);
      continue;
    }
    if (!craft(store.state, c.id)) {
      sfx.cancel();
      await me([`${STORE_LINES.craftLack} ${costText(c)}.`]);
      continue;
    }
    // a question first: the materials took days to gather, never spent by an A too many
    if ((await ask(STORE_LINES.craftAsk(c.name), STORE_LINES.craftAskChoice)) !== 0) continue;
    const next = craft(store.state, c.id);
    if (!next) continue;
    store.set(next);
    logEvent('colony', `craft ${c.id}`);
    sfx.purchase();
    await unbox(hud, modals, { name: c.name, image: furnitureDataUrl(c.sprite as PieceSprite), nobox: true });
    await elder(STORE_LINES.craftDone);
    if (CRAFTS.every((x) => built(x.id))) return elder(STORE_LINES.craftAllDone);
  }
}

/** The queen on her throne: the first time her thanks; then the judgement of the guest room or her shop. */
export async function talkToQueen(): Promise<void> {
  logEvent('colony', 'queen');
  const met = markTipSeen(store.state, 'regina');
  if (met.first) {
    store.set(met.state);
    await queen(QUEEN_LINES.first);
  }
  const o = QUEEN_LINES.options;
  // the contest over, she judges no more (core/contest.ts contestOver)
  const opts = [...(contestOver(store.state) ? [] : [o.judge]), o.rules, o.shop, o.bye];
  const pick = await ask(QUEEN_LINES.menu, opts);
  const what = pick === null ? o.bye : opts[pick];
  if (what === o.judge) return judgeRoom();
  if (what === o.rules) return contestRules();
  if (what === o.shop) return queenShop();
}

/** The contest explained: the tiers, their prizes, what counts (asking costs nothing). */
function contestRules(): Promise<void> {
  const { hud, modals } = services();
  const tier = store.state.colony.tier;
  const coin = hasSprite('ui', 'stallCoin') ? spriteUrl('ui', 'stallCoin') : furnitureDataUrl('gen:queenThroneMini' as PieceSprite);
  const icons = [coin, giftUrl('small'), coin, furnitureDataUrl('gen:queenThroneMini' as PieceSprite)];
  logEvent('colony', 'rules');
  return contestPanel(
    hud,
    modals,
    QUEEN_LINES.rulesTitle,
    TIERS.map((t, i) => ({ name: t.name, prize: QUEEN_LINES.prizes[i] ?? '', icon: icons[i]!, reached: i < tier, next: i === tier })),
    QUEEN_LINES.rules,
    contestOver(store.state) ? QUEEN_LINES.rulesDone : null,
  );
}

async function judgeRoom(): Promise<void> {
  if (!judge(store.state, now())) return queen(QUEEN_LINES.judgedToday);
  // once a day: asked first, with No selected, so a quick A doesn't spend the day's judgement
  if ((await ask(QUEEN_LINES.judgeAsk, QUEEN_LINES.judgeAskChoice)) !== 1) return;
  const r = judge(store.state, now());
  if (!r) return queen(QUEEN_LINES.judgedToday);
  store.set(r.state);
  logEvent('colony', `judged ${r.tier}`);
  if (r.tier === 0) {
    const empty = !homeOf(store.state.home, ROOMS).placed.some((p) => p.room === 'coloniaOspiti');
    return queen(empty ? QUEEN_LINES.empty : QUEEN_LINES.below);
  }
  await queen([QUEEN_LINES.tier[r.tier - 1] ?? '']);
  if (!r.newTier) return;
  await queen([QUEEN_LINES.newTier]);
  sfx.purchase();
  const { hud, modals } = services();
  // the prizes core/contest.ts gave: coins (1st and 3rd), a free pick (2nd), the throne (4th)
  if (r.tier >= 2 && r.state.colony.freePick) await queen([QUEEN_LINES.freePick]);
  if (r.tier >= 4) {
    await unbox(hud, modals, { name: TIERS[3].name, image: furnitureDataUrl('gen:queenThroneMini' as PieceSprite), aura: 'leggendaria', nobox: true });
    await queen([QUEEN_LINES.throne]);
  }
  // the top tier closes the contest: said once, here (the menu has no judging after it)
  if (contestOver(r.state)) await queen(QUEEN_LINES.contestDone);
}

/**
 * The queen's shop on the counter: this week's pieces (or her gift to pick), and the portal for
 * the colony on its own shelf until she has it; A buys (after a question), until B.
 */
async function queenShop(): Promise<void> {
  const { hud, modals } = services();
  let bought = false;
  for (;;) {
    const free = store.state.colony.freePick;
    const offer = queenOffer(store.state, now());
    const portal = portalForSale(store.state);
    if (!offer.length && !portal) return bought ? undefined : queen(QUEEN_LINES.shopEmpty);
    const pick = await colonyStall(hud, modals, {
      sign: QUEEN_LINES.shopSign,
      face: face('portrait-ant-regina', 'gen:antQueen'),
      have: haveNow(),
      hint: `✚ scegli · A ${free ? 'prendi' : 'compra'} · B esci`,
      shelves: [
        ...(offer.length ? [{ title: free ? QUEEN_LINES.shopFreeShelf : QUEEN_LINES.shopTitle, pieces: offer.map((w) => ({ image: furnitureDataUrl(w.sprite as PieceSprite), name: w.name, note: `${whereText(w.template)} · ${QUEEN_LINES.shopForHome}${free ? ` · ${QUEEN_LINES.shopFreeNote}` : ''}`, cost: free ? null : w })) }] : []),
        ...(portal ? [{ title: QUEEN_LINES.shopOnce, pieces: [{ image: furnitureDataUrl(COLONY_PORTAL.sprite), name: COLONY_PORTAL.name, note: QUEEN_LINES.portalNote, cost: { coins: COLONY_PORTAL.price, mats: COLONY_PORTAL.mats, dust: 0 } }] }] : []),
      ],
    });
    if (pick === null) return;
    // the portal is the last piece on the counter (its shelf comes after the week's)
    if (pick >= offer.length) {
      if (!buyColonyPortal(store.state)) {
        sfx.cancel();
        await me([`${QUEEN_LINES.shopLack} ${costText({ coins: COLONY_PORTAL.price, mats: COLONY_PORTAL.mats, dust: 0 })}.`]);
        continue;
      }
      if ((await ask(QUEEN_LINES.portalAsk, QUEEN_LINES.shopAskChoice)) !== 0) continue;
      const next = buyColonyPortal(store.state);
      if (!next) continue;
      store.set(next);
      bought = true;
      logEvent('colony', 'portal bought');
      sfx.purchase();
      await unbox(hud, modals, { name: COLONY_PORTAL.name, image: furnitureDataUrl(COLONY_PORTAL.sprite), note: 'Nello Zaino: si posa con Arreda, in una stanza di casa.', nobox: true });
      await queen(QUEEN_LINES.shopThanks);
      continue;
    }
    const w = offer[pick]!;
    if (!buyFromQueen(store.state, w.id, now(), free)) {
      sfx.cancel();
      await me([`${QUEEN_LINES.shopLack} ${costText(w)}.`]);
      continue;
    }
    if ((await ask(QUEEN_LINES.shopAsk(w.name, free), QUEEN_LINES.shopAskChoice)) !== 0) continue;
    const next = buyFromQueen(store.state, w.id, now(), free);
    if (!next) continue;
    store.set(next);
    bought = true;
    logEvent('colony', `shop ${w.id}${free ? ' free' : ''}`);
    sfx.purchase();
    await unbox(hud, modals, { name: w.name, image: furnitureDataUrl(w.sprite as PieceSprite), nobox: true });
    await queen(QUEEN_LINES.shopThanks);
  }
}

/**
 * The jar ant. In the museum (until she carries the Drop away): her usual lines, and from stage 5
 * the question. In the queen's hall: set the Drop on its altar (the gift), then the custodian.
 * False when she has nothing new to say in the museum (the caller says the old lines).
 */
export async function talkToJarAnt(where: 'museo' | 'regina'): Promise<boolean> {
  const s = store.state;
  if (where === 'museo') {
    if (!takeDrop(s)) return false;
    await jarAnt(JAR_LINES.ask);
    const yes = await ask('', JAR_LINES.askChoice);
    if (yes !== 0) return true;
    const next = takeDrop(store.state);
    if (!next) return true;
    store.set(next);
    logEvent('colony', 'drop taken');
    const { hud, modals } = services();
    await unbox(hud, modals, { name: 'Il barattolo della Goccia', image: hasSprite('ui', 'item-goccia') ? spriteUrl('ui', 'item-goccia') : furnitureDataUrl('gen:antJar' as PieceSprite), note: 'Nello Zaino', nobox: true });
    await jarAnt(JAR_LINES.given);
    return true;
  }
  const placed = placeDrop(s);
  if (!placed) {
    await jarAnt(JAR_LINES.custodian);
    return true;
  }
  await jarAnt(JAR_LINES.place);
  store.set(placed);
  logEvent('colony', 'drop altar');
  sfx.sparkle();
  await me(JAR_LINES.placed);
  await queen(QUEEN_LINES.gift);
  const { hud, modals } = services();
  await unbox(hud, modals, { name: QUEEN_LINES.giftName, image: hasSprite('ui', 'item-dono') ? spriteUrl('ui', 'item-dono') : furnitureDataUrl('gen:tAntStory' as PieceSprite), note: 'Nello Zaino', aura: 'leggendaria', nobox: true });
  return true;
}

/** A on a colony portal (at home or the twin on the Island): true when she goes through (a pinch paid). */
export async function throughPortal(): Promise<{ go: boolean; firstTime: boolean }> {
  if (store.state.magic.dust < PORTAL_TRIP_DUST) {
    await me(PORTAL_LINES.noDust);
    return { go: false, firstTime: false };
  }
  const pick = await ask(PORTAL_LINES.ask, PORTAL_LINES.askChoice);
  if (pick !== 0) return { go: false, firstTime: false };
  const r = portalTrip(store.state);
  if (!r) return { go: false, firstTime: false };
  store.set(r.state);
  logEvent('colony', `portal${r.firstTime ? ' first' : ''}`);
  return { go: true, firstTime: r.firstTime };
}

/** Her line on the Island the first time, beside the twin. */
export function twinSeen(): Promise<void> {
  return me(PORTAL_LINES.twin);
}
