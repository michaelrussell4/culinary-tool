import { describe, expect, it } from 'vitest';
import { calculateSourdough, convertIngredientAmount, estimateSmokerCook } from '../src/kitchen/calcLogic';
import { aggregateIngredients, formatGroceryPlainText } from '../src/kitchen/groceryLogic';
import type { Meal } from '../src/types';
import { cleanText, computeTextStats } from '../src/utilities/cleanerLogic';
import { computeSideBySideDiff } from '../src/utilities/diffEngine';
import { calculateCompoundInterest, calculateLoanComparison } from '../src/utilities/financeLogic';
import { applyReplaceRules, runRegexTest } from '../src/utilities/regexLogic';
import { generatePassphrase, getWordlistSize } from '../src/utilities/wordlist';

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

describe('Local Utilities Logic', () => {
  it('computes side-by-side line and inline word diff', () => {
    const diff = computeSideBySideDiff('hello world\nline two', 'hello vitest\nline two\nline three');
    expect(diff.unchangedCount).toBe(1);
    expect(diff.rows[0].type).toBe('modify');
    expect(diff.rows[0].rightSegments?.some((s) => s.type === 'add' && s.text === 'vitest')).toBe(true);
    expect(diff.rows[2].type).toBe('add');
  });

  it('runs regex tests and sequential batch replacements', () => {
    const testRes = runRegexTest('item-(\\d+)', 'g', 'item-12 and item-34');
    expect(testRes.error).toBeNull();
    expect(testRes.matches).toHaveLength(2);
    expect(testRes.matches[0].groups[0]).toBe('12');

    const batch = applyReplaceRules('foo=1\nbar=2', [
      { id: '1', enabled: true, find: '(\\w+)=(\\d+)', replace: '$1:$2', useRegex: true, flags: 'g' },
      { id: '2', enabled: true, find: 'foo', replace: 'alpha', useRegex: false, flags: 'g' }
    ]);
    expect(batch.errors).toHaveLength(0);
    expect(batch.output).toBe('alpha:1\nbar:2');
  });

  it('cleans smart quotes, dashes, line breaks, and computes stats', () => {
    const cleaned = cleanText('“Hello”—world…\nnext   line', {
      stripSmartQuotes: true,
      normalizeDashesAndEllipsis: true,
      normalizeWhitespace: true,
      lineBreakMode: 'unwrap-paragraphs',
      stripHtmlTags: false,
      trimLines: true
    });
    expect(cleaned).toBe('"Hello"--world... next line');
    const stats = computeTextStats(cleaned);
    expect(stats.words).toBe(3);
    expect(stats.paragraphs).toBe(1);
  });

  it('calculates loan extra-payment savings and compound interest', () => {
    const loan = calculateLoanComparison({
      principal: 200000,
      annualRatePct: 6,
      termYears: 30,
      extraMonthly: 250
    });
    expect(loan.monthlyBasePayment).toBeCloseTo(1199.1, 1);
    expect(loan.monthsSaved).toBeGreaterThan(90);
    expect(loan.interestSaved).toBeGreaterThan(50000);

    const comp = calculateCompoundInterest({
      initialPrincipal: 10000,
      monthlyContribution: 500,
      annualReturnPct: 7,
      years: 10,
      compoundingPerYear: 12
    });
    expect(comp.yearlyRows).toHaveLength(10);
    expect(comp.endingBalance).toBeGreaterThan(comp.totalContributions);
  });

  it('generates Diceware passphrases from 1024-word list with entropy', () => {
    expect(getWordlistSize()).toBe(1024);
    const res = generatePassphrase({
      wordCount: 6,
      separator: '-',
      capitalize: true,
      includeNumber: false
    });
    const parts = res.passphrase.split('-');
    expect(parts).toHaveLength(6);
    expect(res.entropyBits).toBe(60);
  });
});
