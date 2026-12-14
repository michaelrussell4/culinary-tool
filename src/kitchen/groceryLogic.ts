import { AISLE_ORDER, type AggregatedIngredient, type Aisle, type Meal } from '../types';

const UNIT_ALIASES: Record<string, string> = {
  teaspoon: 'tsp',
  teaspoons: 'tsp',
  tsp: 'tsp',
  tablespoon: 'tbsp',
  tablespoons: 'tbsp',
  tbsp: 'tbsp',
  cup: 'cup',
  cups: 'cup',
  ounce: 'oz',
  ounces: 'oz',
  oz: 'oz',
  pound: 'lb',
  pounds: 'lb',
  lb: 'lb',
  lbs: 'lb',
  gram: 'g',
  grams: 'g',
  g: 'g',
  kilogram: 'kg',
  kilograms: 'kg',
  kg: 'kg',
  milliliter: 'ml',
  milliliters: 'ml',
  ml: 'ml',
  liter: 'l',
  liters: 'l',
  l: 'l',
  clove: 'clove',
  cloves: 'clove',
  whole: 'whole',
  bunch: 'bunch',
  bunches: 'bunch',
  count: 'count',
  can: 'can',
  cans: 'can'
};

type UnitFamily = 'vol_us' | 'mass_us' | 'mass_metric' | 'vol_metric' | 'other';

interface CanonicalUnit {
  family: UnitFamily;
  baseUnit: string;
  factorToBase: number;
}

const UNIT_FAMILY_MAP: Record<string, CanonicalUnit> = {
  tsp: { family: 'vol_us', baseUnit: 'tsp', factorToBase: 1 },
  tbsp: { family: 'vol_us', baseUnit: 'tsp', factorToBase: 3 },
  cup: { family: 'vol_us', baseUnit: 'tsp', factorToBase: 48 },
  oz: { family: 'mass_us', baseUnit: 'oz', factorToBase: 1 },
  lb: { family: 'mass_us', baseUnit: 'oz', factorToBase: 16 },
  g: { family: 'mass_metric', baseUnit: 'g', factorToBase: 1 },
  kg: { family: 'mass_metric', baseUnit: 'g', factorToBase: 1000 },
  ml: { family: 'vol_metric', baseUnit: 'ml', factorToBase: 1 },
  l: { family: 'vol_metric', baseUnit: 'ml', factorToBase: 1000 }
};

export function normalizeUnit(unit: string): string {
  const cleaned = unit.trim().toLowerCase();
  return UNIT_ALIASES[cleaned] ?? cleaned;
}

export function normalizeIngredientName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function toBaseQuantity(qty: number, unit: string): { family: UnitFamily; baseQty: number; baseUnit: string } {
  const norm = normalizeUnit(unit);
  const spec = UNIT_FAMILY_MAP[norm];
  if (!spec) {
    return { family: 'other', baseQty: qty, baseUnit: norm };
  }
  return {
    family: spec.family,
    baseQty: qty * spec.factorToBase,
    baseUnit: spec.baseUnit
  };
}

function fromBaseQuantity(family: UnitFamily, baseQty: number, baseUnit: string): { qty: number; unit: string } {
  if (family === 'vol_us') {
    if (baseQty >= 12) {
      // 12 tsp = 0.25 cup
      return { qty: baseQty / 48, unit: 'cup' };
    }
    if (baseQty >= 3) {
      return { qty: baseQty / 3, unit: 'tbsp' };
    }
    return { qty: baseQty, unit: 'tsp' };
  }
  if (family === 'mass_us') {
    if (baseQty >= 16) {
      return { qty: baseQty / 16, unit: 'lb' };
    }
    return { qty: baseQty, unit: 'oz' };
  }
  if (family === 'mass_metric') {
    if (baseQty >= 1000) {
      return { qty: baseQty / 1000, unit: 'kg' };
    }
    return { qty: baseQty, unit: 'g' };
  }
  if (family === 'vol_metric') {
    if (baseQty >= 1000) {
      return { qty: baseQty / 1000, unit: 'l' };
    }
    return { qty: baseQty, unit: 'ml' };
  }
  return { qty: baseQty, unit: baseUnit };
}

export function formatQty(qty: number): string {
  const rounded = Math.round(qty * 100) / 100;
  const whole = Math.floor(rounded);
  const frac = rounded - whole;
  const fractions: Array<[number, string]> = [
    [0.25, '1/4'],
    [0.33, '1/3'],
    [0.5, '1/2'],
    [0.67, '2/3'],
    [0.75, '3/4']
  ];
  for (const [val, label] of fractions) {
    if (Math.abs(frac - val) < 0.03) {
      return whole > 0 ? `${whole} ${label}` : label;
    }
  }
  if (Number.isInteger(rounded)) return String(rounded);
  return String(Number(rounded.toFixed(2)));
}

export function aggregateIngredients(
  meals: Meal[],
  selectionMap: Record<string, number>
): Record<Aisle, AggregatedIngredient[]> {
  interface Bucket {
    name: string;
    aisle: Aisle;
    family: UnitFamily;
    baseUnit: string;
    baseQty: number;
    sources: Set<string>;
  }

  const buckets = new Map<string, Bucket>();

  for (const meal of meals) {
    const mult = selectionMap[meal.id];
    if (!mult || mult <= 0) continue;

    for (const ing of meal.ingredients) {
      const normName = normalizeIngredientName(ing.name);
      const converted = toBaseQuantity(ing.qty * mult, ing.unit);
      const key =
        converted.family === 'other'
          ? `${ing.aisle}::${normName}::${converted.baseUnit}`
          : `${ing.aisle}::${normName}::${converted.family}`;

      const existing = buckets.get(key);
      if (existing) {
        existing.baseQty += converted.baseQty;
        existing.sources.add(meal.title);
      } else {
        buckets.set(key, {
          name: ing.name.trim(),
          aisle: ing.aisle,
          family: converted.family,
          baseUnit: converted.baseUnit,
          baseQty: converted.baseQty,
          sources: new Set([meal.title])
        });
      }
    }
  }

  const grouped: Record<Aisle, AggregatedIngredient[]> = {
    Produce: [],
    Meat: [],
    Dairy: [],
    Pantry: [],
    Spices: []
  };

  for (const [key, bucket] of buckets.entries()) {
    const display = fromBaseQuantity(bucket.family, bucket.baseQty, bucket.baseUnit);
    grouped[bucket.aisle].push({
      key,
      name: bucket.name,
      qty: display.qty,
      unit: display.unit,
      aisle: bucket.aisle,
      sources: Array.from(bucket.sources)
    });
  }

  for (const aisle of AISLE_ORDER) {
    grouped[aisle].sort((a, b) => a.name.localeCompare(b.name));
  }

  return grouped;
}

export function formatGroceryPlainText(
  grouped: Record<Aisle, AggregatedIngredient[]>,
  selectedMeals: Array<{ title: string; multiplier: number }>,
  crossedOff: Set<string>
): string {
  const lines: string[] = [];
  if (selectedMeals.length > 0) {
    lines.push('WEEKLY GROCERY LIST');
    lines.push(
      'Meals: ' +
        selectedMeals
          .map((m) => (m.multiplier === 1 ? m.title : `${m.title} (${m.multiplier}x)`))
          .join(', ')
    );
    lines.push('');
  }

  for (const aisle of AISLE_ORDER) {
    const items = grouped[aisle].filter((item) => !crossedOff.has(item.key));
    if (items.length === 0) continue;
    lines.push(`[${aisle.toUpperCase()}]`);
    for (const item of items) {
      const unitStr = item.unit ? ` ${item.unit}` : '';
      lines.push(`- [ ] ${item.name}: ${formatQty(item.qty)}${unitStr}`);
    }
    lines.push('');
  }

  return lines.join('\n').trim();
}
