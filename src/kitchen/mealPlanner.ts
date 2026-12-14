import { store } from '../state/store';
import { AISLE_ORDER, COOKING_METHODS, escapeHtml, showToast, type Aisle, type CookingMethod, type Ingredient, type Meal } from '../types';
import { aggregateIngredients, formatGroceryPlainText, formatQty } from './groceryLogic';

export function renderMealPlanner(root: HTMLElement): () => void {
  let activeMethod: CookingMethod | 'All' = 'All';
  let searchQuery = '';
  let hideCrossed = false;
  let editingMeal: Meal | null = null;
  let modalOpen = false;
  let draftIngredients: Ingredient[] = [];

  const draw = () => {
    const meals = store.getMeals();
    const selectionMap = store.getSelectionMap();
    const crossedOff = store.getCrossedOff();

    const filteredMeals = meals.filter((m) => {
      if (activeMethod !== 'All' && m.cookingMethod !== activeMethod) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const hitTitle = m.title.toLowerCase().includes(q);
        const hitIng = m.ingredients.some((i) => i.name.toLowerCase().includes(q));
        if (!hitTitle && !hitIng) return false;
      }
      return true;
    });

    const selectedMeals = meals
      .filter((m) => selectionMap[m.id] > 0)
      .map((m) => ({ title: m.title, multiplier: selectionMap[m.id] }));

    const grouped = aggregateIngredients(meals, selectionMap);
    const totalIngredients = AISLE_ORDER.reduce((sum, a) => sum + grouped[a].length, 0);
    const remainingCount = AISLE_ORDER.reduce(
      (sum, a) => sum + grouped[a].filter((item) => !crossedOff.has(item.key)).length,
      0
    );

    root.innerHTML = `
      <div class="section-header no-print">
        <div>
          <h2>Meal-to-Grocery Aggregator</h2>
          <p class="muted" style="margin:0.2rem 0 0;">Check off weekly dinners, scale servings, and generate an aisle-grouped shopping list.</p>
        </div>
        <div class="toolbar">
          <button class="btn btn-primary" id="btn-add-meal">+ Add Meal</button>
          <button class="btn" id="btn-import-json">Import JSON</button>
          <button class="btn" id="btn-export-json">Export JSON</button>
          ${
            store.hasCustomMealsOverride()
              ? `<button class="btn btn-danger" id="btn-reset-meals">Reset Defaults</button>`
              : ''
          }
          <input type="file" id="meal-json-file" accept=".json,application/json" style="display:none;" />
        </div>
      </div>

      <div class="planner-layout">
        <section class="planner-meals-col card no-print">
          <div class="card-header">
            <h3 class="card-title">Family Meals (${filteredMeals.length})</h3>
            ${
              selectedMeals.length > 0
                ? `<button class="btn btn-sm btn-ghost" id="btn-clear-plan">Uncheck all (${selectedMeals.length})</button>`
                : ''
            }
          </div>

          <div class="toolbar" style="margin-bottom:0.7rem;">
            <input
              type="search"
              class="input"
              id="meal-search"
              placeholder="Search meals or ingredients..."
              value="${escapeHtml(searchQuery)}"
              style="flex:1; min-width:180px;"
            />
          </div>

          <div class="pill-group" id="method-filters">
            ${(['All', ...COOKING_METHODS] as const)
              .map(
                (m) =>
                  `<button class="pill-btn ${activeMethod === m ? 'active' : ''}" data-method="${m}">${m}</button>`
              )
              .join('')}
          </div>

          <div class="meal-list">
            ${
              filteredMeals.length === 0
                ? `<p class="muted" style="padding:1rem 0;">No meals match your filter.</p>`
                : filteredMeals
                    .map((meal) => {
                      const mult = selectionMap[meal.id];
                      const isSelected = mult > 0;
                      return `
                        <article class="meal-card ${isSelected ? 'selected' : ''}" data-meal-id="${escapeHtml(meal.id)}">
                          <div class="meal-card-top">
                            <label class="meal-check-label">
                              <input type="checkbox" class="meal-checkbox" data-id="${escapeHtml(meal.id)}" ${
                                isSelected ? 'checked' : ''
                              } />
                              <div>
                                <div class="meal-title">${escapeHtml(meal.title)}</div>
                                <div class="meal-meta">
                                  <span class="badge badge-accent">${escapeHtml(meal.cookingMethod)}</span>
                                  <span class="badge">${meal.prepMinutes}m prep</span>
                                  <span class="badge">${
                                    isSelected
                                      ? `${formatQty(meal.servings * mult)} servings (${mult}x)`
                                      : `${meal.servings} servings`
                                  }</span>
                                  ${meal.isCustom ? `<span class="badge badge-success">Custom</span>` : ''}
                                </div>
                              </div>
                            </label>
                            <div class="toolbar">
                              <button class="btn btn-sm btn-ghost btn-edit-meal" data-id="${escapeHtml(meal.id)}" title="Edit meal">Edit</button>
                              <button class="btn btn-sm btn-ghost btn-delete-meal" data-id="${escapeHtml(meal.id)}" title="Delete meal">Del</button>
                            </div>
                          </div>

                          ${
                            isSelected
                              ? `
                            <div class="meal-controls">
                              <span class="small muted">Batch multiplier:</span>
                              <div class="stepper">
                                <button type="button" class="mult-dec" data-id="${escapeHtml(meal.id)}" aria-label="Decrease multiplier">-</button>
                                <span>${mult}x</span>
                                <button type="button" class="mult-inc" data-id="${escapeHtml(meal.id)}" aria-label="Increase multiplier">+</button>
                              </div>
                              <button type="button" class="btn btn-sm btn-ghost mult-preset" data-id="${escapeHtml(meal.id)}" data-mult="0.5">0.5x</button>
                              <button type="button" class="btn btn-sm btn-ghost mult-preset" data-id="${escapeHtml(meal.id)}" data-mult="1">1x</button>
                              <button type="button" class="btn btn-sm btn-ghost mult-preset" data-id="${escapeHtml(meal.id)}" data-mult="1.5">1.5x</button>
                              <button type="button" class="btn btn-sm btn-ghost mult-preset" data-id="${escapeHtml(meal.id)}" data-mult="2">2x</button>
                            </div>
                          `
                              : ''
                          }
                        </article>
                      `;
                    })
                    .join('')
            }
          </div>
        </section>

        <section class="grocery-panel card">
          <div class="print-only-header">
            <h1 style="margin:0 0 0.25rem; font-size:1.4rem;">Weekly Grocery List</h1>
            <div class="small">
              Meals: ${selectedMeals.map((m) => escapeHtml(m.multiplier === 1 ? m.title : `${m.title} (${m.multiplier}x)`)).join(', ') || 'None'}
            </div>
          </div>

          <div class="card-header no-print">
            <div>
              <h3 class="card-title">Grocery List</h3>
              <span class="small muted">${selectedMeals.length} meal(s) · ${remainingCount}/${totalIngredients} items to buy</span>
            </div>
            <div class="toolbar">
              <button class="btn btn-sm" id="btn-copy-list" ${totalIngredients === 0 ? 'disabled' : ''}>Copy Plain Text</button>
              <button class="btn btn-sm btn-primary" id="btn-print-list" ${totalIngredients === 0 ? 'disabled' : ''}>Print List</button>
            </div>
          </div>

          ${
            totalIngredients > 0
              ? `
            <div class="toolbar no-print" style="margin-bottom:0.85rem; justify-content:space-between;">
              <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
                <input type="checkbox" id="toggle-hide-crossed" ${hideCrossed ? 'checked' : ''} />
                Hide pantry staples on hand
              </label>
              ${
                crossedOff.size > 0
                  ? `<button class="btn btn-sm btn-ghost" id="btn-clear-crossed">Restore crossed (${crossedOff.size})</button>`
                  : ''
              }
            </div>
          `
              : ''
          }

          ${
            totalIngredients === 0
              ? `<p class="muted">Select one or more meals on the left (or add a dish from the World Recipe Explorer) to build your grocery list.</p>`
              : `
            <div class="grocery-columns">
              ${AISLE_ORDER.map((aisle) => {
                const items = grouped[aisle].filter((item) => !hideCrossed || !crossedOff.has(item.key));
                if (items.length === 0) return '';
                return `
                  <div class="aisle-group">
                    <h4 class="aisle-heading">${aisle}</h4>
                    <ul class="grocery-items">
                      ${items
                        .map((item) => {
                          const isCrossed = crossedOff.has(item.key);
                          return `
                            <li class="grocery-item ${isCrossed ? 'crossed' : ''}" data-item-key="${escapeHtml(item.key)}" title="Click to toggle pantry staple on hand">
                              <span class="grocery-item-left">
                                <span>${isCrossed ? '☑' : '☐'}</span>
                                <span>${escapeHtml(item.name)}</span>
                              </span>
                              <span class="grocery-qty">${escapeHtml(formatQty(item.qty))}${item.unit ? ' ' + escapeHtml(item.unit) : ''}</span>
                            </li>
                          `;
                        })
                        .join('')}
                    </ul>
                  </div>
                `;
              }).join('')}
            </div>
          `
          }
        </section>
      </div>

      ${modalOpen ? renderMealModal(editingMeal, draftIngredients) : ''}
    `;

    bindEvents();
  };

  const bindEvents = () => {
    const searchEl = root.querySelector<HTMLInputElement>('#meal-search');
    if (searchEl) {
      searchEl.addEventListener('input', () => {
        searchQuery = searchEl.value;
        const pos = searchEl.selectionStart ?? searchQuery.length;
        draw();
        const next = root.querySelector<HTMLInputElement>('#meal-search');
        if (next) {
          next.focus();
          next.setSelectionRange(pos, pos);
        }
      });
    }

    root.querySelectorAll<HTMLButtonElement>('#method-filters .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeMethod = (btn.dataset.method as CookingMethod | 'All') || 'All';
        draw();
      });
    });

    root.querySelectorAll<HTMLInputElement>('.meal-checkbox').forEach((cb) => {
      cb.addEventListener('change', () => {
        if (cb.dataset.id) store.toggleMealSelection(cb.dataset.id);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.mult-dec').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id!;
        const current = store.getSelectionMap()[id] ?? 1;
        store.setMealMultiplier(id, current - 0.25);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.mult-inc').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id!;
        const current = store.getSelectionMap()[id] ?? 1;
        store.setMealMultiplier(id, current + 0.25);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.mult-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        store.setMealMultiplier(btn.dataset.id!, Number(btn.dataset.mult));
      });
    });

    root.querySelector('#btn-clear-plan')?.addEventListener('click', () => store.clearPlan());

    root.querySelectorAll<HTMLLIElement>('.grocery-item').forEach((li) => {
      li.addEventListener('click', () => {
        if (li.dataset.itemKey) store.toggleCrossedOff(li.dataset.itemKey);
      });
    });

    root.querySelector('#toggle-hide-crossed')?.addEventListener('change', (e) => {
      hideCrossed = (e.target as HTMLInputElement).checked;
      draw();
    });

    root.querySelector('#btn-clear-crossed')?.addEventListener('click', () => store.clearCrossedOff());

    root.querySelector('#btn-copy-list')?.addEventListener('click', async () => {
      const meals = store.getMeals();
      const selectionMap = store.getSelectionMap();
      const crossedOff = store.getCrossedOff();
      const grouped = aggregateIngredients(meals, selectionMap);
      const selectedMeals = meals
        .filter((m) => selectionMap[m.id] > 0)
        .map((m) => ({ title: m.title, multiplier: selectionMap[m.id] }));
      const text = formatGroceryPlainText(grouped, selectedMeals, crossedOff);
      if (!text) {
        showToast('Nothing left to copy (all items crossed off).');
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
        showToast('Grocery list copied to clipboard.');
      } catch {
        showToast('Clipboard blocked — use Print List instead.');
      }
    });

    root.querySelector('#btn-print-list')?.addEventListener('click', () => {
      window.print();
    });

    root.querySelector('#btn-export-json')?.addEventListener('click', () => {
      const blob = new Blob([store.exportMealsJson()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'meals-export.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported meals JSON.');
    });

    const fileInput = root.querySelector<HTMLInputElement>('#meal-json-file');
    root.querySelector('#btn-import-json')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const count = store.importMealsJson(text, 'merge');
        showToast(`Imported ${count} meal(s) into localStorage.`);
      } catch (err) {
        showToast(`Import failed: ${err instanceof Error ? err.message : 'Invalid JSON'}`);
      }
    });

    root.querySelector('#btn-reset-meals')?.addEventListener('click', () => {
      store.resetMeals();
      showToast('Restored default meals.');
    });

    root.querySelector('#btn-add-meal')?.addEventListener('click', () => {
      editingMeal = null;
      draftIngredients = [{ name: '', qty: 1, unit: 'cup', aisle: 'Pantry' }];
      modalOpen = true;
      draw();
    });

    root.querySelectorAll<HTMLButtonElement>('.btn-edit-meal').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = store.getMeals().find((m) => m.id === btn.dataset.id);
        if (!found) return;
        editingMeal = found;
        draftIngredients = found.ingredients.map((i) => ({ ...i }));
        modalOpen = true;
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.btn-delete-meal').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.id) {
          store.deleteMeal(btn.dataset.id);
          showToast('Meal removed.');
        }
      });
    });

    if (modalOpen) {
      root.querySelector('#btn-close-modal')?.addEventListener('click', () => {
        modalOpen = false;
        draw();
      });

      root.querySelector('#btn-add-ing-row')?.addEventListener('click', () => {
        syncDraftFromModal();
        draftIngredients.push({ name: '', qty: 1, unit: 'tbsp', aisle: 'Pantry' });
        draw();
      });

      root.querySelectorAll<HTMLButtonElement>('.btn-remove-ing').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncDraftFromModal();
          const idx = Number(btn.dataset.idx);
          draftIngredients.splice(idx, 1);
          if (draftIngredients.length === 0) {
            draftIngredients.push({ name: '', qty: 1, unit: 'whole', aisle: 'Produce' });
          }
          draw();
        });
      });

      root.querySelector<HTMLFormElement>('#meal-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        syncDraftFromModal();
        const title = (root.querySelector<HTMLInputElement>('#meal-title-in')?.value || '').trim();
        const method = (root.querySelector<HTMLSelectElement>('#meal-method-in')?.value || 'Stovetop') as CookingMethod;
        const prepMinutes = Number(root.querySelector<HTMLInputElement>('#meal-prep-in')?.value) || 20;
        const servings = Number(root.querySelector<HTMLInputElement>('#meal-servings-in')?.value) || 4;
        const cleanedIngs = draftIngredients.filter((i) => i.name.trim().length > 0);
        if (!title || cleanedIngs.length === 0) {
          showToast('Please provide a meal title and at least one ingredient.');
          return;
        }
        const id = editingMeal?.id ?? `custom-${Date.now()}`;
        store.saveMeal({
          id,
          title,
          cookingMethod: method,
          prepMinutes,
          servings,
          ingredients: cleanedIngs,
          isCustom: true
        });
        modalOpen = false;
        showToast(editingMeal ? 'Meal updated.' : 'Meal added.');
      });
    }
  };

  const syncDraftFromModal = () => {
    const rows = root.querySelectorAll<HTMLDivElement>('.ing-row');
    draftIngredients = Array.from(rows).map((row) => ({
      name: row.querySelector<HTMLInputElement>('.ing-name')?.value.trim() || '',
      qty: Number(row.querySelector<HTMLInputElement>('.ing-qty')?.value) || 1,
      unit: row.querySelector<HTMLInputElement>('.ing-unit')?.value.trim() || 'whole',
      aisle: (row.querySelector<HTMLSelectElement>('.ing-aisle')?.value || 'Pantry') as Aisle
    }));
  };

  draw();
  return store.subscribe(draw);
}

function renderMealModal(editing: Meal | null, ingredients: Ingredient[]): string {
  return `
    <div class="modal-backdrop">
      <div class="modal" role="dialog" aria-modal="true">
        <div class="card-header">
          <h3 class="card-title">${editing ? 'Edit Meal' : 'Add New Meal'}</h3>
          <button type="button" class="btn btn-sm btn-ghost" id="btn-close-modal">Close</button>
        </div>
        <form id="meal-form">
          <div class="form-grid" style="margin-bottom:0.9rem;">
            <div class="field" style="grid-column:1 / -1;">
              <label for="meal-title-in">Meal Title</label>
              <input id="meal-title-in" class="input" required value="${escapeHtml(editing?.title ?? '')}" placeholder="e.g., Smoked Tri-Tip with Chimichurri" />
            </div>
            <div class="field">
              <label for="meal-method-in">Cooking Method</label>
              <select id="meal-method-in" class="select">
                ${COOKING_METHODS.map(
                  (m) => `<option value="${m}" ${editing?.cookingMethod === m ? 'selected' : ''}>${m}</option>`
                ).join('')}
              </select>
            </div>
            <div class="field">
              <label for="meal-prep-in">Prep (min)</label>
              <input id="meal-prep-in" class="input" type="number" min="1" value="${editing?.prepMinutes ?? 20}" />
            </div>
            <div class="field">
              <label for="meal-servings-in">Servings</label>
              <input id="meal-servings-in" class="input" type="number" min="1" step="0.5" value="${editing?.servings ?? 4}" />
            </div>
          </div>

          <div class="card-header" style="margin-bottom:0.45rem;">
            <strong class="small">Ingredients</strong>
            <button type="button" class="btn btn-sm" id="btn-add-ing-row">+ Ingredient</button>
          </div>

          <div id="ing-rows-wrap">
            ${ingredients
              .map(
                (ing, idx) => `
              <div class="ing-row">
                <input class="input ing-name" placeholder="Ingredient name" value="${escapeHtml(ing.name)}" />
                <input class="input ing-qty" type="number" min="0.05" step="any" value="${ing.qty}" />
                <input class="input ing-unit" placeholder="unit" value="${escapeHtml(ing.unit)}" />
                <select class="select ing-aisle">
                  ${AISLE_ORDER.map(
                    (a) => `<option value="${a}" ${ing.aisle === a ? 'selected' : ''}>${a}</option>`
                  ).join('')}
                </select>
                <button type="button" class="btn btn-sm btn-danger btn-remove-ing" data-idx="${idx}">×</button>
              </div>
            `
              )
              .join('')}
          </div>

          <div class="toolbar" style="justify-content:flex-end; margin-top:1rem;">
            <button type="submit" class="btn btn-primary">Save Meal</button>
          </div>
        </form>
      </div>
    </div>
  `;
}
