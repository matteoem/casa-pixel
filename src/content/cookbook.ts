import type { Recipe } from '../core/cooking';

/**
 * The recipe book: data only, so new recipes are added here without touching the game code.
 * Generic dishes (fine in the public repo); personal comments on a dish go in the encrypted
 * bundle as lines 'piatto.<title>'. `unlock` is the cooking level that opens the recipe.
 *
 * Steps: pick (ingredients into the bowl) · cut (swipe on the dashed lines) · stir (circles) ·
 * pour (hold until the mark) · heat (keep the flame in the green).
 */
/** `packaged`: jars, bottles, cans… used in the steps but not drawn on the finished plate. */
export const INGREDIENTS: Readonly<Record<string, { readonly name: string; readonly packaged?: true }>> = {
  pasta: { name: 'Pasta', packaged: true },
  noodles: { name: 'Noodles' },
  peanutButter: { name: 'Burro di arachidi', packaged: true },
  soySauce: { name: 'Salsa di soia', packaged: true },
  springOnion: { name: 'Cipollotto' },
  broccoli: { name: 'Broccoli' },
  potato: { name: 'Patata' },
  water: { name: 'Acqua', packaged: true },
  broth: { name: 'Brodo', packaged: true },
  tomato: { name: 'Pomodorini' },
  tuna: { name: 'Tonno', packaged: true },
  oil: { name: 'Olio', packaged: true },
  couscous: { name: 'Couscous', packaged: true },
  garlic: { name: 'Aglio' },
  rice: { name: 'Riso', packaged: true },
  carrot: { name: 'Carota' },
  zucchini: { name: 'Zucchina' },
  vegBurger: { name: 'Hamburgerini vegetali' },
  steak: { name: 'Fettina' },
  lettuce: { name: 'Insalata' },
};

export const RECIPE_BOOK: readonly Recipe[] = [
  {
    // only base ingredients (pasta, oil, water): always possible, even with an empty fridge
    id: 'pasta-bianco',
    title: 'Pasta in bianco',
    unlock: 1,
    color: '#f1d58a',
    ingredients: ['pasta', 'water', 'oil'],
    steps: [
      { kind: 'pick' },
      { kind: 'pour', ingredient: 'water', target: 0.7 },
      { kind: 'heat', seconds: 5 },
      { kind: 'pour', ingredient: 'oil', target: 0.25 },
    ],
  },
  {
    id: 'peanut-noodles',
    title: 'Peanut butter noodles',
    unlock: 1,
    color: '#c98a4b',
    ingredients: ['noodles', 'peanutButter', 'soySauce', 'springOnion'],
    steps: [
      { kind: 'pick' },
      { kind: 'cut', ingredient: 'springOnion', cuts: 4 },
      { kind: 'heat', seconds: 5 },
      { kind: 'pour', ingredient: 'soySauce', target: 0.45 },
      { kind: 'stir', turns: 3 },
    ],
  },
  {
    id: 'zuppa-broccoli',
    title: 'Zuppa di broccoli',
    unlock: 1,
    color: '#7fa957',
    ingredients: ['broccoli', 'potato', 'water'],
    steps: [
      { kind: 'pick' },
      { kind: 'cut', ingredient: 'broccoli', cuts: 3 },
      { kind: 'pour', ingredient: 'water', target: 0.8 },
      { kind: 'heat', seconds: 5 },
      { kind: 'stir', turns: 2 },
    ],
  },
  {
    id: 'insalata-tonno',
    title: 'Insalata di pomodorini e tonno',
    unlock: 1,
    color: '#d0553f',
    ingredients: ['lettuce', 'tomato', 'tuna', 'oil'],
    steps: [
      { kind: 'pick' },
      { kind: 'cut', ingredient: 'tomato', cuts: 3 },
      { kind: 'pour', ingredient: 'oil', target: 0.3 },
      { kind: 'stir', turns: 2 },
    ],
  },
  {
    id: 'couscous',
    title: 'Couscous con pomodorini e tonno',
    unlock: 1,
    color: '#e2b86a',
    ingredients: ['couscous', 'tomato', 'tuna', 'water'],
    steps: [
      { kind: 'pick' },
      { kind: 'pour', ingredient: 'water', target: 0.55 },
      { kind: 'stir', turns: 3 },
      { kind: 'cut', ingredient: 'tomato', cuts: 3 },
    ],
  },
  {
    id: 'broccoli-padella',
    title: 'Broccoli in padella',
    unlock: 2,
    color: '#5e8f45',
    ingredients: ['broccoli', 'garlic', 'oil'],
    steps: [
      { kind: 'pick' },
      { kind: 'cut', ingredient: 'broccoli', cuts: 4 },
      { kind: 'pour', ingredient: 'oil', target: 0.35 },
      { kind: 'heat', seconds: 6 },
      { kind: 'stir', turns: 2 },
    ],
  },
  {
    id: 'zuppa-riso',
    title: 'Zuppa di riso',
    unlock: 3,
    color: '#e8d2a0',
    ingredients: ['rice', 'carrot', 'broth'],
    steps: [
      { kind: 'pick' },
      { kind: 'cut', ingredient: 'carrot', cuts: 4 },
      { kind: 'pour', ingredient: 'broth', target: 0.75 },
      { kind: 'heat', seconds: 6 },
      { kind: 'stir', turns: 3 },
    ],
  },
  {
    id: 'hamburgerini',
    title: 'Hamburgerini vegetali con verdura',
    unlock: 4,
    color: '#a36a3c',
    ingredients: ['vegBurger', 'zucchini', 'oil'],
    steps: [
      { kind: 'pick' },
      { kind: 'cut', ingredient: 'zucchini', cuts: 5 },
      { kind: 'pour', ingredient: 'oil', target: 0.3 },
      { kind: 'heat', seconds: 7 },
    ],
  },
  {
    id: 'fettina',
    title: 'Fettina di carne con verdura',
    unlock: 5,
    color: '#8c4a30',
    ingredients: ['steak', 'carrot', 'zucchini', 'oil'],
    steps: [
      { kind: 'pick' },
      { kind: 'cut', ingredient: 'carrot', cuts: 4 },
      { kind: 'pour', ingredient: 'oil', target: 0.3 },
      { kind: 'heat', seconds: 7 },
      { kind: 'cut', ingredient: 'zucchini', cuts: 3 },
    ],
  },
];
