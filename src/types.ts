export type CookingMethod = 'Smoker' | 'Instant Pot' | 'Oven' | 'Stovetop';

export type Aisle = 'Produce' | 'Meat' | 'Dairy' | 'Pantry' | 'Spices';

export const AISLE_ORDER: Aisle[] = ['Produce', 'Meat', 'Dairy', 'Pantry', 'Spices'];
export const COOKING_METHODS: CookingMethod[] = ['Smoker', 'Instant Pot', 'Oven', 'Stovetop'];

export interface Ingredient {
  name: string;
  qty: number;
  unit: string;
  aisle: Aisle;
}

export interface Meal {
  id: string;
  title: string;
  cookingMethod: CookingMethod;
  prepMinutes: number;
  servings: number;
  ingredients: Ingredient[];
  isCustom?: boolean;
  source?: string;
}

export interface WorldRecipe {
  id: string;
  regionId: string;
  country: string;
  title: string;
  category: 'Entree' | 'Side';
  cookingMethod: CookingMethod;
  prepMinutes: number;
  servings: number;
  description: string;
  ingredients: Ingredient[];
  steps: string[];
}

export interface AggregatedIngredient {
  key: string;
  name: string;
  qty: number;
  unit: string;
  aisle: Aisle;
  sources: string[];
}

export type ThemeMode = 'light' | 'dark';

export type MainSection = 'kitchen' | 'utilities';
export type KitchenSubTab = 'planner' | 'world' | 'calculators';
export type UtilitySubTab = 'diff' | 'regex' | 'cleaner' | 'finance' | 'qr';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function showToast(message: string): void {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);
  window.setTimeout(() => {
    toast.classList.add('toast-out');
    window.setTimeout(() => toast.remove(), 220);
  }, 2400);
}
