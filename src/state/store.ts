import { AISLE_ORDER, COOKING_METHODS, type Aisle, type CookingMethod, type Meal, type ThemeMode, type WorldRecipe } from '../types';

const MEALS_STORAGE_KEY = 'culinary_meals_v1';
const PLAN_STORAGE_KEY = 'culinary_plan_v1';
const CHECKED_STORAGE_KEY = 'culinary_checked_v1';
const THEME_STORAGE_KEY = 'culinary_theme';

type Listener = () => void;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeAisle(value: unknown): Aisle {
  if (typeof value === 'string' && (AISLE_ORDER as string[]).includes(value)) {
    return value as Aisle;
  }
  return 'Pantry';
}

function sanitizeMethod(value: unknown): CookingMethod {
  if (typeof value === 'string' && (COOKING_METHODS as string[]).includes(value)) {
    return value as CookingMethod;
  }
  return 'Stovetop';
}

export function validateMealsPayload(raw: unknown): Meal[] {
  if (!Array.isArray(raw)) {
    throw new Error('Meals JSON must be an array of meal objects.');
  }

  return raw.map((item, idx) => {
    if (!isRecord(item)) {
      throw new Error(`Meal at index ${idx} must be an object.`);
    }
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (!title) {
      throw new Error(`Meal at index ${idx} is missing a valid title.`);
    }
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim()
        : `meal-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${idx}`;
    const prepMinutes = Number(item.prepMinutes) > 0 ? Math.round(Number(item.prepMinutes)) : 20;
    const servings = Number(item.servings) > 0 ? Number(item.servings) : 4;
    const rawIngredients = Array.isArray(item.ingredients) ? item.ingredients : [];

    const ingredients = rawIngredients
      .filter(isRecord)
      .map((ing) => ({
        name: typeof ing.name === 'string' ? ing.name.trim() : '',
        qty: Number(ing.qty) > 0 ? Number(ing.qty) : 1,
        unit: typeof ing.unit === 'string' ? ing.unit.trim() : 'whole',
        aisle: sanitizeAisle(ing.aisle)
      }))
      .filter((ing) => ing.name.length > 0);

    return {
      id,
      title,
      cookingMethod: sanitizeMethod(item.cookingMethod),
      prepMinutes,
      servings,
      ingredients,
      isCustom: Boolean(item.isCustom),
      source: typeof item.source === 'string' ? item.source : undefined
    };
  });
}

class AppStore {
  private baseMeals: Meal[] = [];
  private meals: Meal[] = [];
  private selectionMap: Record<string, number> = {};
  private crossedOff = new Set<string>();
  private theme: ThemeMode = 'light';
  private initialized = false;
  private listeners = new Set<Listener>();

  async init(): Promise<void> {
    if (this.initialized) return;

    this.loadTheme();

    try {
      const base = import.meta.env.BASE_URL || './';
      const res = await fetch(`${base}data/meals.json`);
      if (res.ok) {
        const parsed = await res.json();
        this.baseMeals = validateMealsPayload(parsed);
      }
    } catch {
      this.baseMeals = [];
    }

    const storedMealsRaw = this.readStorage(MEALS_STORAGE_KEY);
    if (storedMealsRaw) {
      try {
        const storedMeals = validateMealsPayload(JSON.parse(storedMealsRaw));
        this.meals = storedMeals;
      } catch {
        this.meals = [...this.baseMeals];
      }
    } else {
      this.meals = [...this.baseMeals];
    }

    const storedPlanRaw = this.readStorage(PLAN_STORAGE_KEY);
    if (storedPlanRaw) {
      try {
        const parsed = JSON.parse(storedPlanRaw);
        if (isRecord(parsed)) {
          for (const [k, v] of Object.entries(parsed)) {
            const mult = Number(v);
            if (Number.isFinite(mult) && mult > 0) {
              this.selectionMap[k] = mult;
            }
          }
        }
      } catch {
        this.selectionMap = {};
      }
    }

    const storedCheckedRaw = this.readStorage(CHECKED_STORAGE_KEY);
    if (storedCheckedRaw) {
      try {
        const arr = JSON.parse(storedCheckedRaw);
        if (Array.isArray(arr)) {
          this.crossedOff = new Set(arr.filter((x): x is string => typeof x === 'string'));
        }
      } catch {
        this.crossedOff = new Set();
      }
    }

    this.initialized = true;
    this.notify();
  }

  private readStorage(key: string): string | null {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private writeStorage(key: string, value: string): void {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota / private mode failures
    }
  }

  private removeStorage(key: string): void {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // Ignore
    }
  }

  private persistMeals(): void {
    this.writeStorage(MEALS_STORAGE_KEY, JSON.stringify(this.meals));
  }

  private persistPlan(): void {
    this.writeStorage(PLAN_STORAGE_KEY, JSON.stringify(this.selectionMap));
  }

  private persistChecked(): void {
    this.writeStorage(CHECKED_STORAGE_KEY, JSON.stringify(Array.from(this.crossedOff)));
  }

  private loadTheme(): void {
    const saved = this.readStorage(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') {
      this.theme = saved;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      this.theme = 'dark';
    }
    this.applyTheme();
  }

  private applyTheme(): void {
    document.documentElement.setAttribute('data-theme', this.theme);
  }

  getTheme(): ThemeMode {
    return this.theme;
  }

  toggleTheme(): ThemeMode {
    this.theme = this.theme === 'light' ? 'dark' : 'light';
    this.writeStorage(THEME_STORAGE_KEY, this.theme);
    this.applyTheme();
    this.notify();
    return this.theme;
  }

  getMeals(): Meal[] {
    return this.meals;
  }

  getBaseMealIds(): Set<string> {
    return new Set(this.baseMeals.map((m) => m.id));
  }

  hasCustomMealsOverride(): boolean {
    return this.readStorage(MEALS_STORAGE_KEY) !== null;
  }

  getSelectionMap(): Record<string, number> {
    return { ...this.selectionMap };
  }

  getCrossedOff(): Set<string> {
    return new Set(this.crossedOff);
  }

  saveMeal(meal: Meal): void {
    const idx = this.meals.findIndex((m) => m.id === meal.id);
    if (idx >= 0) {
      this.meals[idx] = { ...meal, isCustom: true };
    } else {
      this.meals.unshift({ ...meal, isCustom: true });
    }
    this.persistMeals();
    this.notify();
  }

  deleteMeal(id: string): void {
    this.meals = this.meals.filter((m) => m.id !== id);
    if (id in this.selectionMap) {
      delete this.selectionMap[id];
      this.persistPlan();
    }
    this.persistMeals();
    this.notify();
  }

  resetMeals(): void {
    this.meals = [...this.baseMeals];
    this.removeStorage(MEALS_STORAGE_KEY);
    // Keep only selections for meals that still exist
    const validIds = new Set(this.meals.map((m) => m.id));
    for (const id of Object.keys(this.selectionMap)) {
      if (!validIds.has(id)) {
        delete this.selectionMap[id];
      }
    }
    this.persistPlan();
    this.notify();
  }

  importMealsJson(jsonText: string, mode: 'replace' | 'merge' = 'merge'): number {
    const imported = validateMealsPayload(JSON.parse(jsonText));
    if (mode === 'replace') {
      this.meals = imported;
    } else {
      const map = new Map(this.meals.map((m) => [m.id, m]));
      for (const meal of imported) {
        map.set(meal.id, { ...meal, isCustom: true });
      }
      this.meals = Array.from(map.values());
    }
    this.persistMeals();
    this.notify();
    return imported.length;
  }

  exportMealsJson(): string {
    return JSON.stringify(this.meals, null, 2);
  }

  toggleMealSelection(id: string): void {
    if (id in this.selectionMap) {
      delete this.selectionMap[id];
    } else {
      this.selectionMap[id] = 1;
    }
    this.persistPlan();
    this.notify();
  }

  setMealMultiplier(id: string, mult: number): void {
    const clamped = Math.max(0.25, Math.min(8, Math.round(mult * 4) / 4));
    this.selectionMap[id] = clamped;
    this.persistPlan();
    this.notify();
  }

  clearPlan(): void {
    this.selectionMap = {};
    this.persistPlan();
    this.notify();
  }

  addWorldRecipeToPlan(recipe: WorldRecipe): void {
    const mealId = recipe.id;
    const existing = this.meals.find((m) => m.id === mealId);
    if (!existing) {
      this.meals.unshift({
        id: mealId,
        title: `${recipe.title} (${recipe.country})`,
        cookingMethod: recipe.cookingMethod,
        prepMinutes: recipe.prepMinutes,
        servings: recipe.servings,
        ingredients: recipe.ingredients.map((i) => ({ ...i })),
        isCustom: true,
        source: 'World Explorer'
      });
      this.persistMeals();
    }
    if (!(mealId in this.selectionMap)) {
      this.selectionMap[mealId] = 1;
      this.persistPlan();
    }
    this.notify();
  }

  isMealInPlan(id: string): boolean {
    return id in this.selectionMap;
  }

  toggleCrossedOff(key: string): void {
    if (this.crossedOff.has(key)) {
      this.crossedOff.delete(key);
    } else {
      this.crossedOff.add(key);
    }
    this.persistChecked();
    this.notify();
  }

  clearCrossedOff(): void {
    this.crossedOff.clear();
    this.persistChecked();
    this.notify();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const store = new AppStore();
