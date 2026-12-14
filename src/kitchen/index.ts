import type { KitchenSubTab } from '../types';
import { renderCalculators } from './calculators';
import { renderMealPlanner } from './mealPlanner';
import { renderWorldExplorer } from './worldExplorer';

export function renderKitchenSection(
  subnavEl: HTMLElement,
  contentEl: HTMLElement,
  activeTab: KitchenSubTab,
  onNavigateTab: (tab: KitchenSubTab) => void
): () => void {
  const tabs: Array<{ id: KitchenSubTab; label: string }> = [
    { id: 'planner', label: 'Meal-to-Grocery' },
    { id: 'world', label: 'World Recipes' },
    { id: 'calculators', label: 'Calculators & Reference' }
  ];

  subnavEl.innerHTML = tabs
    .map(
      (t) =>
        `<button class="subnav-btn ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`
    )
    .join('');

  subnavEl.querySelectorAll<HTMLButtonElement>('.subnav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      onNavigateTab(btn.dataset.tab as KitchenSubTab);
    });
  });

  if (activeTab === 'planner') {
    return renderMealPlanner(contentEl);
  }
  if (activeTab === 'world') {
    return renderWorldExplorer(contentEl, () => onNavigateTab('planner'));
  }
  renderCalculators(contentEl);
  return () => {};
}
