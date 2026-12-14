import { store } from '../state/store';
import { escapeHtml, showToast, type WorldRecipe } from '../types';
import { WORLD_REGIONS, renderWorldMapSvg } from './worldMapSvg';

export function renderWorldExplorer(root: HTMLElement, onGoToPlanner: () => void): () => void {
  let recipes: WorldRecipe[] = [];
  let loaded = false;
  let activeRegion = 'north-america';
  let categoryFilter: 'All' | 'Entree' | 'Side' = 'All';

  const loadRecipes = async () => {
    try {
      const base = import.meta.env.BASE_URL || './';
      const res = await fetch(`${base}data/world-recipes.json`);
      if (res.ok) {
        recipes = await res.json();
      }
    } catch {
      recipes = [];
    }
    loaded = true;
    draw();
  };

  const draw = () => {
    const regionMeta = WORLD_REGIONS.find((r) => r.id === activeRegion) ?? WORLD_REGIONS[0];
    const filtered = recipes.filter(
      (r) => r.regionId === activeRegion && (categoryFilter === 'All' || r.category === categoryFilter)
    );

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h2>Interactive World Recipe Explorer</h2>
          <p class="muted" style="margin:0.2rem 0 0;">Click a region on the map to explore approachable global entrees and sides and send ingredients straight to your Grocery List.</p>
        </div>
        <button class="btn btn-sm" id="btn-jump-planner">Open Grocery Aggregator →</button>
      </div>

      <div class="world-map-wrap">
        ${renderWorldMapSvg(activeRegion)}
      </div>

      <div class="toolbar" style="justify-content:space-between; margin-bottom:1rem;">
        <div class="pill-group" id="region-pills">
          ${WORLD_REGIONS.map(
            (r) =>
              `<button class="pill-btn ${activeRegion === r.id ? 'active' : ''}" data-region="${r.id}">${escapeHtml(r.label)}</button>`
          ).join('')}
        </div>
        <div class="pill-group" id="category-pills">
          ${(['All', 'Entree', 'Side'] as const)
            .map(
              (cat) =>
                `<button class="pill-btn ${categoryFilter === cat ? 'active' : ''}" data-cat="${cat}">${cat}</button>`
            )
            .join('')}
        </div>
      </div>

      <h3 style="margin:0 0 0.75rem;">${escapeHtml(regionMeta.label)} (${filtered.length})</h3>

      ${
        !loaded
          ? `<p class="muted">Loading regional recipes...</p>`
          : filtered.length === 0
            ? `<p class="muted">No recipes in this filter yet.</p>`
            : `
          <div class="recipe-grid">
            ${filtered
              .map((recipe) => {
                const inPlan = store.isMealInPlan(recipe.id);
                return `
                  <article class="card recipe-card">
                    <div>
                      <div class="card-header" style="margin-bottom:0.35rem;">
                        <span class="badge badge-accent">${escapeHtml(recipe.country)}</span>
                        <div class="toolbar">
                          <span class="badge">${recipe.category}</span>
                          <span class="badge">${escapeHtml(recipe.cookingMethod)}</span>
                          <span class="badge">${recipe.prepMinutes}m · ${recipe.servings} serv</span>
                        </div>
                      </div>
                      <h4 style="margin:0.35rem 0;">${escapeHtml(recipe.title)}</h4>
                      <p class="muted small" style="margin:0 0 0.75rem;">${escapeHtml(recipe.description)}</p>

                      <strong class="small">Ingredients</strong>
                      <ul class="small" style="margin:0.3rem 0 0.75rem; padding-left:1.15rem;">
                        ${recipe.ingredients
                          .map(
                            (ing) =>
                              `<li>${escapeHtml(ing.name)} — <strong>${ing.qty} ${escapeHtml(ing.unit)}</strong></li>`
                          )
                          .join('')}
                      </ul>

                      <strong class="small">Brief Steps</strong>
                      <ol class="recipe-steps">
                        ${recipe.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
                      </ol>
                    </div>

                    <div class="toolbar" style="margin-top:0.75rem; padding-top:0.65rem; border-top:1px solid var(--border); justify-content:space-between;">
                      <button
                        class="btn ${inPlan ? 'btn-secondary' : 'btn-primary'} btn-add-world-recipe"
                        data-recipe-id="${escapeHtml(recipe.id)}"
                      >
                        ${inPlan ? 'Added to Weekly Plan ✓' : '+ Add to Weekly Meal Plan'}
                      </button>
                      ${
                        inPlan
                          ? `<button class="btn btn-sm btn-ghost btn-view-grocery">View in Planner</button>`
                          : ''
                      }
                    </div>
                  </article>
                `;
              })
              .join('')}
          </div>
        `
      }
    `;

    root.querySelector('#btn-jump-planner')?.addEventListener('click', onGoToPlanner);

    root.querySelectorAll<SVGGElement>('.map-region').forEach((g) => {
      const selectRegion = () => {
        if (g.dataset.region) {
          activeRegion = g.dataset.region;
          draw();
        }
      };
      g.addEventListener('click', selectRegion);
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectRegion();
        }
      });
    });

    root.querySelectorAll<HTMLButtonElement>('#region-pills .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeRegion = btn.dataset.region || activeRegion;
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('#category-pills .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        categoryFilter = (btn.dataset.cat as 'All' | 'Entree' | 'Side') || 'All';
        draw();
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.btn-add-world-recipe').forEach((btn) => {
      btn.addEventListener('click', () => {
        const recipe = recipes.find((r) => r.id === btn.dataset.recipeId);
        if (!recipe) return;
        store.addWorldRecipeToPlan(recipe);
        showToast(`Added "${recipe.title}" to Weekly Meal Plan.`);
      });
    });

    root.querySelectorAll<HTMLButtonElement>('.btn-view-grocery').forEach((btn) => {
      btn.addEventListener('click', onGoToPlanner);
    });
  };

  loadRecipes();
  draw();
  return store.subscribe(draw);
}
