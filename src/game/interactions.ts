import { goFishing } from './fishing';
import { atBoat, boatInteraction } from './boat';
import { logEvent } from './log';
import { TROPHIES } from '../core/trophies';
import { content, line } from '../content/bundle';
import { vacuumHolder } from './vacuum';
import { FLAVOR } from '../content/flavor';
import { BAIT_AFTER_MUSEUM } from '../content/antLore';
import { ALL_RECIPES, INGREDIENTS } from '../content/cookbook';
import { applyCooking, cookLevelFor, stepsToPlay, unlockedRecipes } from '../core/cooking';
import { mealDue, PHASE_LABEL, quickMeal, sleep, type Meal } from '../core/calendar';
import { sfx } from '../audio/sfx';
import { emit } from './signals';
import { EVENT_REWARD, eventDue, markEvent } from '../core/events';
import { CHORE_REWARD } from '../core/economy';
import { applyChore, applyScheda, MAX_ERRORS, schedeToday } from '../core/state';
import { creditQuest, questNow, questStatus } from '../core/quests';
import { services } from '../services';
import { choose, fade, pickNumber, think } from '../ui/overlays';
import { cook } from './kitchen';
import { addToPantry, missingFor, pantryView, schedaGroceries } from '../core/pantry';
import { openPantry } from '../ui/pantryMenu';
import { chooseRecipe } from '../ui/recipeMenu';
import { itemName, openParcel } from '../core/catalog';
import { furnitureDataUrl } from '../art/textures';
import { unbox } from '../ui/unbox';
import { openTree } from '../ui/treeScreen';
import { releasePending } from '../core/visits';
import { guestName } from './visits';
import { isUnlocked } from '../core/unlocks';
import { DELIVERY_NAME, ingredientNames } from './delivery';
import { tipOnce, TIPS } from './tips';
import { announceLevelUp, runExamFlow } from './quizFlows';
import { gameNow, now, store } from './store';
import { chatAbout } from './chat';
import { canSprinkle, MAGIC_COST, sprinkle } from '../core/magic';
import { spriteUrl } from '../art/sprites';

/**
 * What happens when she presses A on something. Gameplay objects (armchair, stove, fridge,
 * shower, bed, the vacuum) run little flows; everything else shows its flavour lines.
 * Returns a promise that resolves when the flow is over (the scene waits, controls blocked).
 *
 * Time: the house lives on the game's own clock (gameNow: day N, mattina / pomeriggio / sera,
 * moved on by meals and sleep); the official scheda and the limited rewards use the real date.
 */
const say = (lines: readonly string[]) =>
  new Promise<void>((resolve) => services().dialog.show(lines, resolve));

/** The objects of the house where a chore is done (interaction id -> quest id, quests.ts). */
const CHORE_OF: Record<string, string> = {
  doccia: 'doccia',
  letto: 'letto',
  pianta: 'annaffiare',
  armadio: 'armadio',
  tavolino: 'apparecchiare',
  stendino: 'stendere',
  lavandino: 'piatti',
  water: 'bagno',
  lavandinoBagno: 'bagno',
};

/** Recipes she can cook: cooking level + the ones unlocked early by perfect deliveries. */
export function openRecipes() {
  return unlockedRecipes(ALL_RECIPES, cookLevelFor(store.state.cookXp), store.state.bonusRecipes);
}

/** Objects (interaction ids) that still have something to do today: they sparkle in the house. */
export function pendingQuestObjects(): Set<string> {
  const todo = new Set(questStatus(store.state, gameNow(), now()).filter((q) => !q.done).map((q) => q.id));
  // every object of a chore still to do sparkles (all the plants, both the toilet and the basin)
  const pending = new Set<string>(todo.has('scheda') ? ['poltrona'] : []);
  for (const [obj, chore] of Object.entries(CHORE_OF)) if (todo.has(chore)) pending.add(obj);
  // meal time: the stove sparkles; in the evening, the bed (sleep moves on to the next day)
  if (mealDue(store.state.calendar)) pending.add('fornelli');
  else pending.add('letto');
  // the house to clean: the nook with the vacuum sparkles (until she takes it)
  const cleaning = questStatus(store.state, gameNow(), now()).find((q) => q.id === 'pulire');
  if (cleaning && !cleaning.done && !vacuumHolder()?.holding()) pending.add('ripostiglio');
  return pending;
}

/**
 * Personal lines with variants: 'divano', 'divano#2', 'divano#3'… one is picked at random each
 * time. Falls back to the generic lines.
 */
export function variantLines(key: string, fallback: readonly string[] = [], vars: Record<string, string | number> = {}): string[] {
  const lines = content().lines ?? {};
  const keys = Object.keys(lines).filter((k) => k === key || k.startsWith(`${key}#`));
  const pick = keys[Math.floor(Math.random() * keys.length)];
  return line(pick ?? key, fallback, vars);
}

export async function interact(id: string): Promise<void> {
  logEvent('interact', id);
  if (id === 'poltrona') return registerScheda();
  if (id.startsWith('poster:')) {
    const it = content().shop?.find((x) => x.id === id.slice(7));
    // what it says: a friend's photo its little story and who gave it, his present a present, the rest bought
    // (his: she thinks of him by name, a sealed line; the others: their name)
    const from = it?.friend === 'lui' ? (line('poster.regaloLui', ['Un regalo ❤️'])[0] ?? '') : it?.friend ? `Un regalo di ${guestName(it.friend)}.` : '';
    const lines = it?.friend ? [it.caption ?? it.title, from] : it?.gift ? [it.caption ?? it.title, 'Un regalo ❤️'] : [it?.title ?? '', 'Comprato con le monetine.'];
    if (it) await think(services().hud, services().modals, lines, it.big);
    return;
  }
  if (id === 'ripostiglio') return storageNook();
  if (id === 'lucine') {
    // all the Christmas lights of the house: twinkling, steady or off
    const { hud, modals } = services();
    const modes = ['blink', 'fixed', 'off'] as const;
    const pick = await choose(hud, modals, 'Le lucine', ['Intermittenti ✨', 'Fisse', 'Spente']);
    const mode = pick === null ? null : modes[pick];
    if (mode && mode !== store.state.lightsMode) {
      store.set({ ...store.state, lightsMode: mode });
      logEvent('lights', mode);
      sfx.confirm();
    }
    return;
  }
  if (id === 'lago') return goFishing();
  if (id === 'barcaLago') return atBoat();
  // the canal's reeds, the hive and the bucket when they hold a part of the boat (game/boat.ts)
  const forBoat = boatInteraction(id);
  if (forBoat) return forBoat;
  if (id === 'alberoAddobbo') {
    // the tree to decorate: its own screen
    const { hud, modals } = services();
    return openTree(hud, modals);
  }
  if (id.startsWith('piedistallo:') || id.startsWith('piedistalloOro:')) {
    // the Hall of Fame: what stands here, or how to win it (the golden wing: the hard ones)
    const gold = id.startsWith('piedistalloOro:');
    const t = TROPHIES.filter((x) => !x.hard === !gold)[Number(id.split(':')[1])];
    if (!t) return;
    if (store.state.trophies.includes(t.id)) await say([`${t.name}.`, ...variantLines(`trofeo.${t.id}`, ['Vinto!'])]);
    else await say(['Un piedistallo vuoto.', t.how]);
    return;
  }
  if (id === 'fornelli') return cookAtStove();
  if (id === 'frigo') return openFridge();
  if (id === 'pacco') return openParcels();
  if (id === 'letto' && store.state.calendar.phase === 'sera') return goToBed();
  const chore = CHORE_OF[id];
  if (chore) return doChore(id, chore);
  if (id === 'scorrevole') sfx.screech();
  // the ant bait, once the ants of the museum have told her about «the Trap»
  if (id === 'formiche' && store.state.tipsSeen.includes('museo')) return say(BAIT_AFTER_MUSEUM);
  const lines = variantLines(id, FLAVOR[id] ?? []);
  if (lines.length) await say(lines);
}

/** The nook behind the wardrobe: the vacuum lives here. */
async function storageNook(): Promise<void> {
  const { hud, modals } = services();
  const holder = vacuumHolder();
  if (holder?.holding()) {
    const pick = await choose(hud, modals, "Rimetto a posto l'aspirapolvere?", ['Sì, per ora basta', 'No, continuo']);
    if (pick === 0) holder.putAway();
    return;
  }
  const cleaning = questStatus(store.state, gameNow(), now()).find((q) => q.id === 'pulire');
  if (!holder || !cleaning || cleaning.done) {
    await say([...(FLAVOR.ripostiglio ?? []), 'Per oggi la casa è pulita.']);
    return;
  }
  await say(["Lo spazietto dietro l'armadio.", "Infilo il braccio… ecco l'aspirapolvere!", 'Dove c’è polvere, ci passo sopra.']);
  holder.take();
}

/** The last dusty room is clean: the party, and the vacuum goes back in its nook. */
export async function houseCleaned(): Promise<void> {
  sfx.levelUp();
  await say([...variantLines('chore.pulire', ['Casa pulita!', 'Finalmente si respira.']), `+${CHORE_REWARD.xp} XP, +${CHORE_REWARD.coins} monetine`, "L'aspirapolvere torna nel ripostiglio."]);
}

async function registerScheda(): Promise<void> {
  const { hud, modals } = services();
  const t = now();
  const already = schedeToday(store.state, t);
  await say(variantLines('poltrona', ['La poltrona più comoda del mondo.']));
  // everything she can do here is always listed: what is still locked says how it opens
  const canPractice = isUnlocked(store.state, 'allenamento');
  const canExam = isUnlocked(store.state, 'scheda-gioco');
  const done = Math.min(store.state.deliveriesTotal, 3);
  const quiz = canPractice ? 'Faccio qualche quiz' : '🔒 Faccio qualche quiz';
  const exam = canExam ? 'Faccio una scheda qui' : `🔒 Faccio una scheda qui (${done}/3)`;
  const options = ["Registro la scheda fatta sull'app", quiz, exam, 'Niente, mi riposo'];
  const pick = await choose(hud, modals, 'Cosa faccio?', options);
  if (pick === 1) {
    if (!canPractice) return say(['I quiz liberi si sbloccano dopo la prima spesa su Patentino Delivery.', 'La spesa si ordina dal telefono.']);
    return services().phone.openApp('cartelli');
  }
  if (pick === 2) {
    if (!canExam) return say([`La scheda qui si sblocca dopo 3 spese su Patentino Delivery (${done}/3).`]);
    return runExamFlow();
  }
  if (pick !== 0) return;
  if (already > 0) await say([`Oggi ne hai già registrate ${already}: un'altra ancora? Bravissima.`]);
  const errors = await pickNumber(hud, modals, {
    title: 'Quanti errori nella scheda dell\'app?',
    hint: '◀ ▶ ±1 · ▲ ▼ ±5 · A conferma · B annulla',
    min: 0,
    max: MAX_ERRORS,
    value: 5,
  });
  if (errors === null) return;
  const result = applyScheda(store.state, errors, t);
  store.set(result.state);
  // what she earned with the guests and in the chats before the scheda: now to the hearts
  const freed = releasePending(store.state, t);
  if (freed.released.length) {
    store.set(freed.state);
    for (const r of freed.released) services().toast(`Scheda fatta! ${guestName(r.who)} +${r.points} ♥`);
    logEvent('visit', `released ${freed.released.map((r) => `${r.who}+${r.points}`).join(',')}`);
  }
  const { reward } = result;
  const lines = [
    ...(reward.passed ? line('scheda.passed', ['Promossa!']) : line('scheda.done', ['Fatta anche oggi.', 'Un passo in più verso la patente.'])),
    `+${reward.xp} XP, +${reward.coins} monetine${reward.firstOfDay ? ' (bonus prima scheda del giorno!)' : ''}`,
  ];
  await say(lines);
  chatAbout('scheda', { errori: errors });
  if (result.levelUp) {
    const hasPhoto = (content().gallery ?? []).some((p) => p.level === result.levelUp);
    await say(line('levelup', hasPhoto ? ['Livello {n}!', 'Sul telefono, nella Galleria, c\'è una foto nuova.'] : ['Livello {n}!'], { n: result.levelUp }));
    chatAbout('livello', { n: result.levelUp });
  }
  // the groceries come with the first scheda of the day only (more would fill the fridge for free)
  if (isUnlocked(store.state, 'delivery') && reward.firstOfDay) {
    const bag = schedaGroceries(ALL_RECIPES, cookLevelFor(store.state.cookXp), store.state.pantry, store.state.bonusRecipes);
    if (bag.length) {
      store.set({ ...store.state, pantry: addToPantry(store.state.pantry, bag) });
      sfx.door();
      await say(['Ding dong!', `${DELIVERY_NAME} ti regala la spesa per la scheda fatta: ${ingredientNames(bag)}.`, 'È nel frigo: basta per un paio di ricette.']);
    }
  }
  emit('scheda');
}

const CHORE_TEXT: Record<string, { fade: string; done: string[] }> = {
  doccia: { fade: 'splash, splash…', done: ['Ah, che bello. Rinata.'] },
  letto: { fade: 'sprimaccia, tira, liscia…', done: ['Letto fatto. Sembra un albergo.'] },
  annaffiare: { fade: 'glu, glu, glu…', done: ['Ecco, le piante sono contente.'] },
  armadio: { fade: 'piega, appende, sistema…', done: ["L'armadio è in ordine. Per ora."] },
  apparecchiare: { fade: 'tovaglia, piatti, posate…', done: ['Tavola apparecchiata.'] },
  stendere: { fade: "una molletta, un'altra…", done: ['Panni stesi. Col sole asciugano in un attimo.'] },
  piatti: { fade: 'sciacqua, strofina, sciacqua…', done: ['Piatti lavati e messi a scolare.'] },
  bagno: { fade: 'spruzza, strofina, lucida…', done: ['Il bagno brilla.'] },
};

/** An afternoon chore tried in the morning: she knows it is for later. */
const LATER: Record<string, string> = {
  stendere: 'I panni li stendo nel pomeriggio.',
  piatti: 'I piatti li lavo dopo pranzo.',
  bagno: 'Il bagno lo pulisco nel pomeriggio.',
};

async function doChore(objectId: string, chore: string): Promise<void> {
  const g = gameNow();
  const flavor = variantLines(objectId, FLAVOR[objectId] ?? []);
  const when = questNow(store.state, chore, g);
  if (when === 'no') {
    await say(flavor.length ? flavor : ['Per oggi non serve.']);
    return;
  }
  if (when === 'later') {
    await say([...flavor, LATER[chore] ?? 'Lo faccio nel pomeriggio.']);
    return;
  }
  if (questStatus(store.state, g, now()).find((q) => q.id === chore)?.done) {
    await say([...flavor, 'Già fatto oggi!']);
    return;
  }
  const text = CHORE_TEXT[chore];
  if (!text) return;
  if (chore === 'doccia' || chore === 'annaffiare') sfx.splash();
  else sfx.whoosh();
  await fade(services().hud, text.fade);
  const next = creditQuest(store.state, chore, g);
  if (next) store.set(next);
  // doing it, she says only the chore's line (an object's own line can say the opposite:
  // "the dishes are already washed")
  await say([...variantLines(`chore.${chore}`, text.done), `+${CHORE_REWARD.xp} XP, +${CHORE_REWARD.coins} monetine`]);
  await nudge();
}

/** Gentle push, Duolingo style, in the evening when the real scheda of today is still missing. */
async function nudge(): Promise<void> {
  if (store.state.calendar.phase === 'sera' && schedeToday(store.state, now()) === 0) {
    await say(line('nudge', ['Brava! Manca solo la scheda della patente… la poltrona mi aspetta.']));
  }
}

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

/** Recipes and their new ingredients, announced when they open up. */
async function announceRecipes(titles: readonly string[], ingredientIds: readonly string[]): Promise<void> {
  if (!titles.length) return;
  const names = [...new Set(ingredientIds)].map((i) => INGREDIENTS[i]?.name ?? i);
  await say([
    `Nuova ricetta nel ricettario: ${titles.join(', ')}!`,
    ...(names.length && isUnlocked(store.state, 'delivery') ? [`Nuovi ingredienti su ${DELIVERY_NAME}: ${names.join(', ')}.`] : []),
  ]);
  chatAbout('ricetta', { ricetta: titles.join(', ') });
}

/** After a meal the day moves on: a new phase, a new light, a little thought. */
async function phaseChanged(): Promise<void> {
  const c = store.state.calendar;
  // after lunch the afternoon's quests appear in the reminders: say so
  const fresh = c.phase === 'pomeriggio' && questStatus(store.state, gameNow(), now()).some((q) => q.phase === 'pomeriggio' && !q.done);
  services().toast(`Giorno ${c.day} · ${PHASE_LABEL[c.phase]}${fresh ? ' · nuove cose da fare' : ''}`);
  if (store.state.tutorialDone) await greet(); // during the tutorial its own lines guide her
}

/**
 * The stove: the meal of the phase (lunch in the morning, dinner in the afternoon) is cooked
 * here and moves the day on. In the evening she can still cook for fun.
 */
async function cookAtStove(): Promise<void> {
  const { hud, modals } = services();
  const meal = mealDue(store.state.calendar);
  if (!meal && store.state.tutorialDone) {
    const pick = await choose(hud, modals, 'La cena è fatta. Cucino qualcosa per sfizio?', ['Sì, dai', 'No']);
    if (pick !== 0) return;
  }
  const pantry = store.state.pantry;
  // what can be cooked now first; the others say what is missing
  const book = openRecipes().sort((a, b) => missingFor(a, pantry).length - missingFor(b, pantry).length);
  const ask = meal === 'pranzo' ? 'Cosa preparo per pranzo?' : meal === 'cena' ? 'Cosa cucino per cena?' : 'Cosa cucino?';
  const pick = await chooseRecipe(hud, modals, {
    title: ask,
    choices: book.map((r) => ({ recipe: r, missing: ingredientNames(missingFor(r, pantry)), best: store.state.cookBook[r.id]?.best ?? 0 })),
    quick: Boolean(meal && store.state.tutorialDone),
  });
  if (pick === null) return;
  if (pick === 'quick') return meal ? quickCook(meal) : undefined;
  const recipe = pick;
  const missing = missingFor(recipe, pantry);
  if (missing.length) {
    await say([
      `Per ${recipe.title} nel frigo manca: ${ingredientNames(missing)}.`,
      isUnlocked(store.state, 'delivery') ? `Si ordina su ${DELIVERY_NAME}, dal telefono.` : 'Magari un\'altra volta.',
    ]);
    return;
  }

  // MAGIC_COST pinches of magic dust (from the insects of the lake): she can make it a magic dish
  let magic = false;
  if (canSprinkle(store.state)) {
    const dust = store.state.magic.dust;
    const pick = await choose(hud, modals, `Ho ${dust} pizzichi di polvere magica. Ne spargo ${MAGIC_COST} su questo piatto? ✨`, ['Sì, piatto magico ✨', 'No, normale']);
    if (pick === null) return;
    magic = pick === 0;
  }

  await tipOnce('cucina', TIPS.cucina);
  // a dish she already makes well: no need to pick the ingredients off the shelf again
  const played = await cook({ ...recipe, steps: stepsToPlay(recipe, store.state.cookBook[recipe.id], store.state.pantry) });
  if (!played) return;
  const xpBefore = store.state.xp;
  const openBefore = new Set(openRecipes().map((r) => r.id));
  // the day's "Cucinare un piatto da 2 stelle": an afternoon quest, so the lunch dish does not count
  const forQuest = questNow(store.state, 'cucina', gameNow()) === 'yes';
  const r = applyCooking(store.state, { recipeId: recipe.id, stepStars: played, uses: recipe }, meal, now());
  store.set(r.state);
  if (forQuest && r.dish >= 2) store.set(applyChore(store.state, 'cucina', gameNow()).state);
  const portrait = content().portraits?.['lei-contenta'];
  const verdict = r.dish === 3 ? 'Perfetto!' : r.dish === 2 ? 'Buono!' : 'Mangiabile. Dai, la prossima viene meglio.';
  const lines = [
    `${recipe.title}: ${stars(r.dish)}`,
    ...variantLines(`piatto.${recipe.title}`, [verdict]),
    ...(r.reward ? [`+${r.reward.xp} XP, +${r.reward.coins} monetine`] : []),
    // cupboard basics again and again: a nudge towards the quizzes (Patentino Delivery)
    ...(r.state.plainStreak >= 2 ? ['Di nuovo pasta in bianco…', 'Dovrei proprio fare la spesa.'] : []),
  ];
  await think(hud, modals, lines, portrait);
  if (magic) await sprinkleOn(recipe.id, recipe.title);
  if (r.cookLevelUp) {
    const fresh = openRecipes().filter((x) => !openBefore.has(x.id));
    await announceRecipes(
      fresh.map((x) => x.title),
      fresh.flatMap((x) => missingFor(x, {})),
    );
  }
  await announceLevelUp(xpBefore);
  emit('cooked');
  if (r.reward) await phaseChanged();
  await nudge();
}

/** The magic dust sprinkled on the dish just made: one portion, one trip to the ants' museum. */
async function sprinkleOn(recipeId: string, title: string): Promise<void> {
  const next = sprinkle(store.state);
  if (!next) return;
  const { hud, modals } = services();
  sfx.whoosh();
  await fade(hud, '✨ un pizzico… due… tre ✨', 1300);
  store.set(next);
  logEvent('magic', 'dish');
  sfx.purchase();
  await unbox(hud, modals, {
    name: `${title}: piatto magico!`,
    image: spriteUrl('dishes', recipeId),
    note: `Una porzione magica · ne hai ${next.magic.portions} nello Zaino`,
    aura: 'epica',
    nobox: true,
  });
}

/** The fridge in the corridor: what is in stock (base ingredients are always in the pantry). */
async function openFridge(): Promise<void> {
  const { hud, modals } = services();
  const delivery = isUnlocked(store.state, 'delivery');
  // his line about the fridge (one of the variants) as a note on top of the inventory
  const note = variantLines('frigo', FLAVOR.frigo ?? []).slice(1).join(' ');
  await openPantry(hud, modals, {
    view: pantryView(store.state.pantry, ALL_RECIPES, cookLevelFor(store.state.cookXp), store.state.bonusRecipes),
    note,
    hint: delivery ? `La spesa si ordina su ${DELIVERY_NAME}, dal telefono.` : 'Si cucina ai fornelli, in cucina.',
  });
}

/** "Cucino veloce": the meal of the phase without the minigame, for tired evenings. */
async function quickCook(meal: Meal): Promise<void> {
  sfx.whoosh();
  await fade(services().hud, meal === 'cena' ? 'sfrigola… ♨' : 'taglia, mescola, chiudi…');
  const r = quickMeal(store.state, meal);
  store.set(r.state);
  if (r.reward) await say([...variantLines(`chore.${meal}`, meal === 'cena' ? ['Cena fatta. Ora sì che si ragiona.'] : ['Pranzo fatto!']), `+${r.reward.xp} XP, +${r.reward.coins} monetine`]);
  if (r.reward) await phaseChanged();
  await nudge();
}

/** The bed in the evening: sleep, and the next game day starts (at most 2 a real day). */
async function goToBed(): Promise<void> {
  const { hud, modals } = services();
  const pick = await choose(hud, modals, 'Vado a dormire?', ['Sì, buonanotte', 'Non ancora']);
  if (pick !== 0) return;
  const r = sleep(store.state, now());
  if (r.ok === 'tired') {
    await think(hud, modals, line('sonno.basta', ['Per oggi basta, sono distrutta.', 'Ci vediamo domani ❤️']), content().portraits?.['lui-normale']);
    return;
  }
  if (r.ok !== 'ok') return;
  await fade(hud, 'zzz…', 1600);
  store.set(r.state);
  await phaseChanged();
}

/** Runs today's rare event if it is due (once per game day, after the real scheda of today). */
export async function maybeEvent(): Promise<void> {
  if (!store.state.tutorialDone) return; // nothing extra while the tutorial guides her
  const g = gameNow();
  const ev = eventDue(store.state, g, now());
  if (!ev) return;
  const { hud, modals, toast } = services();
  const portrait = content().portraits?.['lei-contenta'];
  const r = EVENT_REWARD[ev];
  const rewardLine = `+${r.xp} XP, +${r.coins} monetine`;
  store.set(markEvent(store.state, ev, g));
  if (ev === 'amica') {
    toast('Toc toc!');
    await say([...line('event.amica', ['Toc toc! È un\'amica.', 'Due chiacchiere, un tè, e la serata è già più leggera.']), rewardLine]);
  } else if (ev === 'aperitivo') {
    await think(hud, modals, line('event.aperitivo', ['Ah già… stasera c\'è l\'aperitivo con i colleghi.', 'Non mi va per niente. Passo già abbastanza tempo con loro.']), portrait);
    await fade(hud, 'chiacchiere, sorrisi di circostanza…', 1600);
    await say([...line('event.aperitivo.dopo', ['Sopravvissuta all\'aperitivo.', 'Ora divano, e che nessuno mi parli di lavoro.']), rewardLine]);
  } else {
    await say(line('event.spesa', ['Il frigo piange.', 'Vado a fare la spesa a piedi: due passi fanno bene.']));
    await fade(hud, 'a piedi fino al supermercato… e ritorno con le buste', 1600);
    await say(['Spesa fatta! Le braccia un po\' meno.', rewardLine]);
  }
}

/** A thought at the start of each phase of each game day (once): "what a long day…". */
export async function greet(): Promise<void> {
  const { hud, modals } = services();
  const s = store.state;
  const { day, phase } = s.calendar;
  const key = `${day}:${phase}`;
  if (s.lastGreetingDay === key) return;
  store.set({ ...s, lastGreetingDay: key });
  const portrait = content().portraits?.['lei-contenta'];
  const vars = { n: day };
  if (phase === 'sera') {
    const lines = [...line('greeting.evening', FLAVOR.benvenuta ?? [], vars)];
    if (schedeToday(s, now()) === 0) lines.push(...line('greeting.noScheda', ['E la scheda della patente… non l\'ho ancora fatta.']));
    lines.push('Quando ho finito, a letto: domani è un altro giorno.');
    await think(hud, modals, lines, portrait);
  } else if (phase === 'mattina') {
    await think(hud, modals, line('greeting.morning', ['Buongiorno… cinque minuti e mi alzo.', 'Prima o poi bisogna pensare al pranzo.'], vars), portrait);
  } else {
    await think(hud, modals, line('greeting.day', ['Pomeriggio tranquillo.', 'Qualche quiz, magari una telefonata… e poi la cena.'], vars), portrait);
  }
}

/** The parcels at the door: each one opened with its little show, the piece goes in the backpack. */
async function openParcels(): Promise<void> {
  const { hud, modals } = services();
  for (let r = openParcel(store.state); r; r = openParcel(store.state)) {
    store.set(r.state);
    await unbox(hud, modals, { name: itemName(r.item.sprite), image: furnitureDataUrl(r.item.sprite, r.item.tint) });
  }
}
