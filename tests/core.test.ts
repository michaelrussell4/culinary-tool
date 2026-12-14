import { describe, expect, it } from 'vitest';
import { calculateSourdough, convertIngredientAmount, estimateSmokerCook } from '../src/kitchen/calcLogic';
import { aggregateIngredients, formatGroceryPlainText } from '../src/kitchen/groceryLogic';
import type { Meal } from '../src/types';

describe('Grocery Aggregator', () => {
  const sampleMeals: Meal[] = [
    {
      id: 'm1',
      title: 'Meal One',
      cookingMethod: 'Stovetop',
      prepMinutes: 15,
      servings: 4,
      ingredients: [
        { name: 'Yellow onion', qty: 1, unit: 'whole', aisle: 'Produce' },
        { name: 'Unsalted butter', qty: 2, unit: 'tbsp', aisle: 'Dairy' },
        { name: 'Kosher salt', qty: 1, unit: 'tsp', aisle: 'Spices' }
      ]
    },
    {
      id: 'm2',
      title: 'Meal Two',
      cookingMethod: 'Oven',
      prepMinutes: 20,
      servings: 4,
      ingredients: [
        { name: 'yellow onion', qty: 2, unit: 'whole', aisle: 'Produce' },
        { name: 'Unsalted butter', qty: 0.25, unit: 'cup', aisle: 'Dairy' },
        { name: 'Kosher salt', qty: 1, unit: 'tbsp', aisle: 'Spices' }
      ]
    }
  ];

  it('scales by multiplier, deduplicates, converts compatible units, and exports plain text', () => {
    const grouped = aggregateIngredients(sampleMeals, { m1: 1.5, m2: 1 });
    expect(grouped.Produce).toHaveLength(1);
    expect(grouped.Produce[0].qty).toBe(3.5);

    // m1: 2 tbsp * 1.5 = 3 tbsp = 9 tsp; m2: 0.25 cup = 12 tsp -> total 21 tsp = 0.4375 cup
    expect(grouped.Dairy[0].unit).toBe('cup');
    expect(grouped.Dairy[0].qty).toBeCloseTo(21 / 48, 4);

    // m1: 1 tsp * 1.5 = 1.5 tsp; m2: 1 tbsp = 3 tsp -> 4.5 tsp = 1.5 tbsp
    expect(grouped.Spices[0].unit).toBe('tbsp');
    expect(grouped.Spices[0].qty).toBeCloseTo(1.5, 4);

    const crossed = new Set([grouped.Spices[0].key]);
    const text = formatGroceryPlainText(
      grouped,
      [
        { title: 'Meal One', multiplier: 1.5 },
        { title: 'Meal Two', multiplier: 1 }
      ],
      crossed
    );
    expect(text).toContain('[PRODUCE]');
    expect(text).toContain('Yellow onion: 3 1/2 whole');
    expect(text).not.toContain('Kosher salt');
  });
});

describe('Culinary Calculators', () => {
  it('computes sourdough baker weights, hydration, and reverse timeline', () => {
    const res = calculateSourdough({
      loaves: 2,
      doughWeightPerLoafG: 900,
      hydrationPct: 75,
      inoculationPct: 20,
      starterHydrationPct: 100,
      saltPct: 2,
      ambientTempF: 75,
      coldProofHours: 12,
      targetBakeIso: '2026-12-15T08:00'
    });
    expect(res.totalDoughWeightG).toBeCloseTo(1800, -1);
    expect(res.effectiveHydrationPct).toBeCloseTo(75, 1);
    expect(res.timeline).toHaveLength(7);
  });

  it('estimates smoker cook ranges and converts density-aware recipe weights', () => {
    const est = estimateSmokerCook({ cut: 'brisket', weightLbs: 12, pitTempF: 250 });
    expect(est.minHours).toBeGreaterThan(10);
    expect(est.maxHours).toBeGreaterThan(est.minHours);

    const scaled = convertIngredientAmount(2, 'cup', 125, 1.5);
    expect(scaled.scaledQty).toBe(3);
    expect(scaled.grams).toBe(375);
  });
});

