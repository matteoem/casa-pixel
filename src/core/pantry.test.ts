import { describe, expect, it } from 'vitest';
import type { Recipe } from './cooking';
import { applyDelivery, BASE_INGREDIENTS, consumeFor, deliveryBasket, DELIVERY_REWARDED_PER_DAY, missingFor, pantryView, schedaGroceries } from './pantry';
import { newState } from './state';

const recipe = (id: string, ingredients: string[], unlock = 1): Recipe => ({ id, title: id, unlock, color: '#000', ingredients, steps: [{ kind: 'pick' }] });
const noodles = recipe('noodles', ['noodles', 'soySauce', 'oil', 'water']);
const soup = recipe('soup', ['broccoli', 'potato', 'water']);
const fancy = recipe('fancy', ['steak', 'carrot'], 5);
const book = [noodles, soup, fancy];
const seq = (...v: number[]) => {
  let i = 0;
  return () => v[i++ % v.length] as number;
};

describe('pantry', () => {
  it('base ingredients (water, oil, pasta…) are always there', () => {
    expect(BASE_INGREDIENTS).toContain('water');
    expect(BASE_INGREDIENTS).toContain('oil');
    expect(missingFor(noodles, {})).toEqual(['noodles', 'soySauce']);
    expect(missingFor(noodles, { noodles: 1, soySauce: 2 })).toEqual([]);
  });

  it('cooking uses one of each fresh ingredient, never the base ones', () => {
    expect(consumeFor(noodles, { noodles: 2, soySauce: 1, broccoli: 1 })).toEqual({ noodles: 1, broccoli: 1 });
  });
});

describe('Patentino Delivery', () => {
  it('the kit is paid with right answers: whole from 7 out of 10, in part below, nothing at 0', () => {
    const three = recipe('three', ['a', 'b', 'c']);
    expect(deliveryBasket(three, 7, 10, book, 1, seq(0.1)).kit).toEqual(['a', 'b', 'c']);
    expect(deliveryBasket(three, 7, 10, book, 1, seq(0.1)).missing).toEqual([]);
    const part = deliveryBasket(three, 5, 10, book, 1, seq(0.1));
    expect(part.kit).toEqual(['a', 'b']);
    expect(part.missing).toEqual(['c']);
    expect(deliveryBasket(three, 0, 10, book, 1, seq(0.1)).kit).toEqual([]);
    expect(deliveryBasket(three, 0, 10, book, 1, seq(0.1)).missing).toEqual(['a', 'b', 'c']);
  });

  it('one single extra, and only for a perfect order (which also unlocks the next recipe)', () => {
    expect(deliveryBasket(noodles, 9, 10, book, 1, seq(0.3)).extras).toEqual([]);
    const perfect = deliveryBasket(noodles, 10, 10, book, 1, seq(0.3));
    expect(perfect.extras).toHaveLength(1);
    expect(['noodles', 'soySauce', 'broccoli', 'potato']).toContain(perfect.extras[0]);
    expect(perfect.bonusRecipe).toBe('fancy');
    expect(deliveryBasket(noodles, 9, 10, book, 1, seq(0.3)).bonusRecipe).toBeNull();
    // a recipe already unlocked early is not offered again
    expect(deliveryBasket(noodles, 10, 10, book, 1, seq(0.3), ['fancy']).bonusRecipe).toBeNull();
  });

  it('a delivery fills the fridge; XP and coins only for the first deliveries of the day', () => {
    const t = new Date(2026, 10, 30, 20);
    let s = newState();
    const rewards: (object | null)[] = [];
    for (let i = 0; i < DELIVERY_REWARDED_PER_DAY + 1; i++) {
      const r = applyDelivery(s, { kit: ['noodles'], extras: ['broccoli'], bonusRecipe: null }, 4, t);
      s = r.state;
      rewards.push(r.reward);
    }
    expect(s.pantry).toEqual({ noodles: DELIVERY_REWARDED_PER_DAY + 1, broccoli: DELIVERY_REWARDED_PER_DAY + 1 });
    expect(rewards.slice(0, DELIVERY_REWARDED_PER_DAY).every((r) => r !== null)).toBe(true);
    expect(rewards[DELIVERY_REWARDED_PER_DAY]).toBeNull();
    expect(s.deliveriesTotal).toBe(DELIVERY_REWARDED_PER_DAY + 1);
    const tomorrow = applyDelivery(s, { kit: [], extras: [], bonusRecipe: null }, 0, new Date(2026, 11, 1, 20));
    expect(tomorrow.reward).not.toBeNull();
  });

  it('the official scheda brings the kit of 2 recipes she cannot cook yet, not the whole fridge', () => {
    const big = [noodles, soup, recipe('salad', ['lettuce', 'tomato']), recipe('rice', ['rice', 'zucchini']), fancy];
    const bag = schedaGroceries(big, 1, { noodles: 1 }, [], seq(0.1, 0.1));
    // 2 recipes among those missing something (noodles still lacks soy sauce, so it counts)
    const kits = [['soySauce'], ['broccoli', 'potato'], ['lettuce', 'tomato'], ['rice', 'zucchini']];
    expect(kits.filter((k) => k.every((i) => bag.includes(i))).length).toBe(2);
    expect(bag.length).toBeLessThanOrEqual(4);
    expect(bag).not.toContain('steak'); // locked recipe
    // nothing missing: nothing to bring
    expect(schedaGroceries([noodles], 1, { noodles: 1, soySauce: 1 })).toEqual([]);
  });
});

describe('pantry menu', () => {
  it('what is in the fridge, what the unlocked recipes miss, what is still to discover', () => {
    const v = pantryView({ noodles: 2, broccoli: 1 }, book, 1);
    expect(v.have).toEqual([{ id: 'noodles', count: 2 }, { id: 'broccoli', count: 1 }]);
    expect(v.missing).toEqual(['soySauce', 'potato']);
    expect(v.locked).toEqual(['steak', 'carrot']);
    expect(v.base).toEqual(BASE_INGREDIENTS);
  });

  it('a recipe unlocked early opens its ingredients too', () => {
    expect(pantryView({}, book, 1, ['fancy']).locked).toEqual([]);
    expect(pantryView({}, book, 1, ['fancy']).missing).toContain('steak');
  });

  it('a rare ingredient she already has is not "to discover"', () => {
    const v = pantryView({ steak: 1 }, book, 1);
    expect(v.have).toEqual([{ id: 'steak', count: 1 }]);
    expect(v.locked).toEqual(['carrot']);
  });
});
