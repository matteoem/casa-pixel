import { content, line } from '../content/bundle';
import { cleanDirt, pendingDirt } from '../core/dirt';
import { DIRT_SPOTS } from '../world/dirt';
import { FLAVOR } from '../content/flavor';
import { RECIPE_BOOK } from '../content/cookbook';
import { applyCooking, cookLevelFor, unlockedRecipes, type Recipe } from '../core/cooking';
import { sfx } from '../audio/sfx';
import { emit } from './signals';
import { EVENT_REWARD, eventDue, markEvent } from '../core/events';
import { applyChore, applyScheda, MAX_ERRORS, questStatus, schedeToday, todaysQuests } from '../core/state';
import { partOfDay } from '../core/time';
import { services } from '../services';
import { choose, fade, pickNumber, think } from '../ui/overlays';
import { cook } from './kitchen';
import { addToPantry, missingFor, pantryView, schedaGroceries } from '../core/pantry';
import { openPantry } from '../ui/pantryMenu';
import { isUnlocked } from '../core/unlocks';
import { DELIVERY_NAME, ingredientNames } from './delivery';
import { tipOnce, TIPS } from './tips';
import { announceLevelUp, runExamFlow } from './quizFlows';
import { now, store } from './store';

/**
 * What happens when she presses A on something. Gameplay objects (armchair, stove, fridge,
 * shower, bed, storage nook) run little flows; everything else shows its flavour lines.
 * Returns a promise that resolves when the flow is over (the scene waits, controls blocked).
 */
const say = (lines: readonly string[]) =>
  new Promise<void>((resolve) => services().dialog.show(lines, resolve));

const CHORE_OF: Record<string, string> = {
  doccia: 'doccia',
  letto: 'letto',
};

/** Objects (interaction ids) that still have a quest to do today: they sparkle in the house. */
export function pendingQuestObjects(t: Date = now()): Set<string> {
  // lunch for tomorrow and dinner are both cooked at the stove
  const objectOf: Record<string, string> = { scheda: 'poltrona', cena: 'fornelli', pranzo: 'fornelli' };
  for (const [obj, chore] of Object.entries(CHORE_OF)) objectOf[chore] = obj;
  const pending = new Set(
    questStatus(store.state, t)
      .filter((q) => !q.done)
      .map((q) => objectOf[q.id])
      .filter((o): o is string => Boolean(o)),
  );
  // cleaning day: every stain and bag still around sparkles
  for (const d of pendingDirt(store.state, t, DIRT_SPOTS)) pending.add(`dirt:${d.id}`);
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
  if (id === 'poltrona') return registerScheda();
  if (id.startsWith('poster:')) {
    const it = content().shop?.find((x) => x.id === id.slice(7));
    if (it) await think(services().hud, services().modals, [it.title, 'Comprato con le monetine.'], it.big);
    return;
  }
  if (id.startsWith('dirt:')) return cleanSpot(id.slice(5));
  if (id === 'fornelli') return cookAtStove();
  if (id === 'frigo') return openFridge();
  const chore = CHORE_OF[id];
  if (chore) return doChore(id, chore);
  if (id === 'scorrevole') sfx.screech();
  const lines = variantLines(id, FLAVOR[id] ?? []);
  if (lines.length) await say(lines);
}

async function cleanSpot(spotId: string): Promise<void> {
  const { hud } = services();
  const t = now();
  const spot = DIRT_SPOTS.find((d) => d.id === spotId);
  if (!spot) return;
  if (spot.kind === 'bag') sfx.whoosh();
  else sfx.scrub();
  await fade(hud, spot.kind === 'bag' ? 'giù le scale, nel bidone…' : 'strofina, strofina…', 900);
  const r = cleanDirt(store.state, spotId, t, DIRT_SPOTS);
  store.set(r.state);
  if (r.finished) {
    sfx.levelUp();
    await say([...variantLines('chore.pulire', ['Casa pulita!', 'Finalmente si respira.']), '+8 XP, +3 monetine']);
  } else {
    await say([spot.kind === 'bag' ? 'Sacchetto buttato.' : 'Via la macchia.', r.left === 1 ? 'Ne manca una sola.' : `Ne mancano ${r.left}.`]);
  }
}

async function registerScheda(): Promise<void> {
  const { hud, modals } = services();
  const t = now();
  const already = schedeToday(store.state, t);
  await say(variantLines('poltrona', ['La poltrona più comoda del mondo.']));
  const canExam = isUnlocked(store.state, 'scheda-gioco');
  const options = ['Registro la scheda fatta sull\'app', ...(canExam ? ['Faccio una scheda qui'] : []), 'Niente, mi riposo'];
  const pick = await choose(hud, modals, 'Cosa faccio?', options);
  if (pick !== null && options[pick] === 'Faccio una scheda qui') return runExamFlow();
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
  const { reward } = result;
  const lines = [
    ...(reward.passed ? line('scheda.passed', ['Promossa!']) : line('scheda.done', ['Fatta anche oggi.', 'Un passo in più verso la patente.'])),
    `+${reward.xp} XP, +${reward.coins} monetine${reward.firstOfDay ? ' (bonus prima scheda del giorno!)' : ''}`,
  ];
  await say(lines);
  if (result.levelUp) {
    sfx.levelUp();
    services().toast(`Livello ${result.levelUp}!`);
    const hasPhoto = (content().gallery ?? []).some((p) => p.level === result.levelUp);
    await say(line('levelup', hasPhoto ? ['Livello {n}!', 'Sul telefono, nella Galleria, c\'è una foto nuova.'] : ['Livello {n}!'], { n: result.levelUp }));
  }
  if (isUnlocked(store.state, 'delivery')) {
    const bag = schedaGroceries(RECIPE_BOOK, cookLevelFor(store.state.cookXp), store.state.pantry);
    if (bag.length) {
      store.set({ ...store.state, pantry: addToPantry(store.state.pantry, bag) });
      sfx.door();
      await say(['Ding dong!', `${DELIVERY_NAME} ti regala la spesa per la scheda fatta: ${ingredientNames(bag)}.`, 'È tutto nel frigo.']);
    }
  }
  emit('scheda');
}

const CHORE_TEXT: Record<string, { ask: string; fade: string; done: string[] }> = {
  doccia: { ask: '', fade: 'splash, splash…', done: ['Ah, che bello. Rinata.'] },
  letto: { ask: '', fade: 'sprimaccia, tira, liscia…', done: ['Letto fatto. Sembra un albergo.'] },
};

async function doChore(objectId: string, chore: string): Promise<void> {
  const t = now();
  const flavor = variantLines(objectId, FLAVOR[objectId] ?? []);
  if (!todaysQuests(t).some((q) => q.id === chore)) {
    await say([...flavor, 'Per oggi non serve.']);
    return;
  }
  if (questStatus(store.state, t).find((q) => q.id === chore)?.done) {
    await say([...flavor, 'Già fatto oggi!']);
    return;
  }
  const text = CHORE_TEXT[chore];
  if (!text) return;
  if (chore === 'doccia') sfx.splash();
  else sfx.whoosh();
  await fade(services().hud, text.fade);
  const r = applyChore(store.state, chore, t);
  store.set(r.state);
  await say([...variantLines(`chore.${chore}`, text.done), '+8 XP, +3 monetine']);
  await nudge(t);
}

/** Gentle push, Duolingo style, once the evening chores are piling up and no scheda yet. */
async function nudge(t: Date): Promise<void> {
  if (partOfDay(t) === 'sera' && schedeToday(store.state, t) === 0) {
    await say(line('nudge', ['Brava! Manca solo la scheda della patente… la poltrona mi aspetta.']));
  }
}

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

/**
 * The stove: dinner and tomorrow's lunch are both cooking. She picks what (if both are due),
 * then a recipe from her book, then plays the cooking minigame (or cooks quickly, as before).
 * With nothing due she can still cook for fun: the recipe book and the cooking level grow.
 */
async function cookAtStove(): Promise<void> {
  const { hud, modals } = services();
  const t = now();
  const due = (['cena', 'pranzo'] as const).filter((c) => questStatus(store.state, t).some((q) => q.id === c && !q.done));
  let chore: 'cena' | 'pranzo' | null = due[0] ?? null;
  if (due.length === 2) {
    const pick = await choose(hud, modals, 'Cosa preparo?', ['La cena', 'Il pranzo per domani']);
    if (pick === null) return;
    chore = pick === 0 ? 'cena' : 'pranzo';
  } else if (!chore && store.state.tutorialDone) {
    const pick = await choose(hud, modals, 'Oggi niente da cucinare per forza. Cucino qualcosa per sfizio?', ['Sì, dai', 'No']);
    if (pick !== 0) return;
  }
  const level = cookLevelFor(store.state.cookXp);
  const pantry = store.state.pantry;
  // what can be cooked now first; the others say what is missing
  const book = unlockedRecipes(RECIPE_BOOK, level).sort((a, b) => missingFor(a, pantry).length - missingFor(b, pantry).length);
  const label = (r: Recipe) => {
    const missing = missingFor(r, pantry);
    if (missing.length) return `${r.title} (manca: ${ingredientNames(missing)})`;
    const best = store.state.cookBook[r.id]?.best;
    return best ? `${r.title} ${stars(best)}` : r.title;
  };
  const quick = chore && store.state.tutorialDone;
  const options = [...book.map(label), ...(quick ? ['Cucino veloce (senza minigioco)'] : [])];
  const ask = chore === 'pranzo' ? 'Cosa mi preparo per domani?' : chore === 'cena' ? 'Cosa cucino stasera?' : 'Cosa cucino?';
  const pick = await choose(hud, modals, ask, options);
  if (pick === null) return;
  const recipe = book[pick];
  if (!recipe) return quickCook(chore, t);
  const missing = missingFor(recipe, pantry);
  if (missing.length) {
    await say([
      `Per ${recipe.title} nel frigo manca: ${ingredientNames(missing)}.`,
      isUnlocked(store.state, 'delivery') ? `Si ordina su ${DELIVERY_NAME}, dal telefono.` : 'Magari un\'altra volta.',
    ]);
    return;
  }

  await tipOnce('cucina', TIPS.cucina);
  const played = await cook(recipe);
  if (!played) return;
  const xpBefore = store.state.xp;
  const r = applyCooking(store.state, { recipeId: recipe.id, stepStars: played, uses: recipe }, chore, now());
  store.set(r.state);
  const portrait = content().portraits?.['lei-contenta'];
  const verdict = r.dish === 3 ? 'Perfetto!' : r.dish === 2 ? 'Buono!' : 'Mangiabile. Dai, la prossima viene meglio.';
  const lines = [
    `${recipe.title}: ${stars(r.dish)}`,
    ...variantLines(`piatto.${recipe.title}`, [verdict]),
    ...(r.reward ? [`+${r.reward.xp} XP, +${r.reward.coins} monetine`] : []),
  ];
  await think(hud, modals, lines, portrait);
  if (r.cookLevelUp) {
    sfx.levelUp();
    services().toast(`Cucina: livello ${r.cookLevelUp}!`);
    const fresh = RECIPE_BOOK.filter((x) => x.unlock === r.cookLevelUp).map((x) => x.title);
    await say([`Livello di cucina ${r.cookLevelUp}!`, ...(fresh.length ? [`Nuova ricetta nel ricettario: ${fresh.join(', ')}.`] : [])]);
  }
  await announceLevelUp(xpBefore);
  emit('cooked');
  if (chore) await nudge(now());
}

/** The fridge in the corridor: what is in stock (base ingredients are always in the pantry). */
async function openFridge(): Promise<void> {
  const { hud, modals } = services();
  const delivery = isUnlocked(store.state, 'delivery');
  // his line about the fridge (one of the variants) as a note on top of the inventory
  const note = variantLines('frigo', FLAVOR.frigo ?? []).slice(1).join(' ');
  await openPantry(hud, modals, {
    view: pantryView(store.state.pantry, RECIPE_BOOK, cookLevelFor(store.state.cookXp)),
    note,
    hint: delivery ? `La spesa si ordina su ${DELIVERY_NAME}, dal telefono.` : 'Si cucina ai fornelli, in cucina.',
  });
}

/** The old way: a fade and done (for tired evenings). Counts the chore, no cooking stars. */
async function quickCook(chore: 'cena' | 'pranzo' | null, t: Date): Promise<void> {
  if (!chore) return;
  sfx.whoosh();
  await fade(services().hud, chore === 'cena' ? 'sfrigola… ♨' : 'taglia, mescola, chiudi…');
  const r = applyChore(store.state, chore, t);
  store.set(r.state);
  await say([...variantLines(`chore.${chore}`, chore === 'cena' ? ['Fatto. Ora sì che si ragiona.'] : ['Pranzo di domani: pronto!']), '+8 XP, +3 monetine']);
  await nudge(t);
}

/** Runs today's rare event if it is due (after the scheda of the day). */
export async function maybeEvent(): Promise<void> {
  if (!store.state.tutorialDone) return; // nothing extra while the tutorial guides her
  const t = now();
  const ev = eventDue(store.state, t);
  if (!ev) return;
  const { hud, modals, toast } = services();
  const portrait = content().portraits?.['lei-contenta'];
  const r = EVENT_REWARD[ev];
  const rewardLine = `+${r.xp} XP, +${r.coins} monetine`;
  store.set(markEvent(store.state, ev, t));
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

/** First evening visit of the day: "what a long day…" with her portrait. */
export async function greet(): Promise<void> {
  const { hud, modals } = services();
  const t = now();
  const day = t.toDateString();
  const part = partOfDay(t);
  const portrait = content().portraits?.['lei-contenta'];
  const s = store.state;
  const key = `${part}:${day}`;
  if (s.lastGreetingDay === key) return;
  store.set({ ...s, lastGreetingDay: key });
  if (part === 'sera') {
    const lines = [...line('greeting.evening', FLAVOR.benvenuta ?? [])];
    if (schedeToday(s, t) === 0) lines.push(...line('greeting.noScheda', ['E la scheda della patente… non l\'ho ancora fatta.']));
    await think(hud, modals, lines, portrait);
  } else if (part === 'mattina') {
    await think(hud, modals, line('greeting.morning', ['Buongiorno… cinque minuti e mi alzo.', 'Forse una scheda veloce prima di uscire?']), portrait);
  } else {
    await think(hud, modals, line('greeting.day', ['Eccomi a casa.']), portrait);
  }
}
