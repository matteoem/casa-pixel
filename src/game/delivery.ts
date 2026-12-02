import { sfx } from '../audio/sfx';
import { ALL_RECIPES, INGREDIENTS } from '../content/cookbook';
import { cookLevelFor, type Recipe } from '../core/cooking';
import { addQuizAnswers } from '../core/calendar';
import { buildMixed } from '../core/exam';
import { applyDelivery, deliveryBasket, type Basket, KIT_FULL_AT } from '../core/pantry';
import { recordAnswers, statsView } from '../core/stats';
import { loadBank } from '../quiz/bank';
import { services } from '../services';
import { think } from '../ui/overlays';
import { runQuiz } from '../ui/quizRunner';
import { emit } from './signals';
import { gameNow, now, store } from './store';
import { creditQuest } from '../core/quests';

/**
 * Patentino Delivery: groceries delivered at home for whoever is tired after work. You don't
 * pay in euro, you pay with 10 quiz questions (6 on the chapters to review). The recipe kit
 * always arrives; every 2 right answers add an extra; all right unlocks the next recipe.
 */
export const DELIVERY_NAME = 'Patentino Delivery';
export const QUIZ_PER_ORDER = 10;
/** of which on the chapters she should review (if any) */
const FROM_REVIEW = 6;

export const ingredientNames = (ids: readonly string[]): string => {
  const counts = new Map<string, number>();
  for (const i of ids) counts.set(i, (counts.get(i) ?? 0) + 1);
  return [...counts].map(([i, n]) => `${INGREDIENTS[i]?.name ?? i}${n > 1 ? ` ×${n}` : ''}`).join(', ');
};

export interface Order {
  readonly basket: Basket;
  readonly correct: number;
  readonly reward: { readonly xp: number; readonly coins: number } | null;
}

/** Pays an order with the quiz; null if she left the quiz. */
export async function payOrder(recipe: Recipe): Promise<Order | null> {
  const { hud, modals } = services();
  const bank = await loadBank().catch(() => null);
  if (!bank) {
    await think(hud, modals, ['L\'app non si carica…', 'La prima volta serve internet: poi funziona anche offline.']);
    return null;
  }
  const review = statsView(store.state, now(), bank.chapters).review.map((t) => t.chapter);
  const questions = buildMixed(bank, review, Math.random, QUIZ_PER_ORDER, FROM_REVIEW);
  let order: Order | null = null;
  const grade = await runQuiz(hud, modals, {
    mode: 'practice',
    title: `${DELIVERY_NAME} · pagamento`,
    subtitle: `Ordine: ${recipe.title}. Paghi con ${QUIZ_PER_ORDER} quiz: con ${KIT_FULL_AT} giuste arriva tutta la spesa, con meno solo una parte.`,
    questions,
    onFinish: (g) => {
      const correct = questions.length - g.errors;
      const basket = deliveryBasket(recipe, correct, questions.length, ALL_RECIPES, cookLevelFor(store.state.cookXp), Math.random, store.state.bonusRecipes);
      const r = applyDelivery(recordAnswers(store.state, g.byChapter, now()), basket, correct, now());
      store.set(addQuizAnswers(r.state, questions.length));
      order = { basket, correct, reward: r.reward };
      return r.reward ? `+${r.reward.xp} XP, +${r.reward.coins} monetine` : 'Premi in XP solo per le prime spese del giorno: gli ingredienti arrivano lo stesso, se pagati.';
    },
  });
  if (!grade || !order) return null;
  sfx.doorbell();
  services().toast('Ding dong! Il rider ha lasciato le buste alla porta');
  // a shopping done counts for the day's "Fare la spesa"
  const credited = creditQuest(store.state, 'spesa', gameNow());
  if (credited) store.set(credited);
  emit('delivered');
  return order;
}
