import { escapeHtml } from '../types';
import {
  INGREDIENT_DENSITIES,
  SUBSTITUTIONS,
  calculateSourdough,
  convertIngredientAmount,
  estimateSmokerCook,
  type MeatCut,
  type ScalerUnit
} from './calcLogic';

type CalcTab = 'sourdough' | 'smoker' | 'scaler' | 'subs';

interface ScalerRow {
  ingredientId: string;
  qty: number;
  unit: ScalerUnit;
}

export function renderCalculators(root: HTMLElement): void {
  let activeCalc: CalcTab = 'sourdough';

  // Sourdough state
  const tomorrowMorning = new Date(Date.now() + 24 * 3600_000);
  tomorrowMorning.setHours(8, 0, 0, 0);
  const pad2 = (n: number) => String(n).padStart(2, '0');
  const defaultBakeIso = `${tomorrowMorning.getFullYear()}-${pad2(tomorrowMorning.getMonth() + 1)}-${pad2(tomorrowMorning.getDate())}T08:00`;

  const sourdough = {
    loaves: 2,
    doughWeightPerLoafG: 900,
    hydrationPct: 75,
    inoculationPct: 20,
    starterHydrationPct: 100,
    saltPct: 2,
    ambientTempF: 74,
    coldProofHours: 14,
    targetBakeIso: defaultBakeIso
  };

  // Smoker state
  const smoker = {
    cut: 'brisket' as MeatCut,
    weightLbs: 12,
    pitTempF: 250,
    serveTimeIso: ''
  };

  // Scaler state
  let scalerMult = 1.5;
  const scalerRows: ScalerRow[] = [
    { ingredientId: 'ap-flour', qty: 2.5, unit: 'cup' },
    { ingredientId: 'brown-sugar', qty: 0.75, unit: 'cup' },
    { ingredientId: 'butter', qty: 0.5, unit: 'cup' },
    { ingredientId: 'kosher-salt-dc', qty: 1.5, unit: 'tsp' }
  ];

  // Substitutions state
  let subQuery = '';
  let subCategory = 'All';

  const draw = () => {
    root.innerHTML = `
      <div class="section-header">
        <div>
          <h2>Culinary Calculators &amp; Reference</h2>
          <p class="muted" style="margin:0.2rem 0 0;">Precision baker's math, smoker timelines, weight-first recipe scaling, and instant ingredient swaps.</p>
        </div>
      </div>

      <div class="pill-group" style="margin-bottom:1rem;" id="calc-tabs">
        <button class="pill-btn ${activeCalc === 'sourdough' ? 'active' : ''}" data-calc="sourdough">Sourdough Calculator</button>
        <button class="pill-btn ${activeCalc === 'smoker' ? 'active' : ''}" data-calc="smoker">Smoker / Roast Estimator</button>
        <button class="pill-btn ${activeCalc === 'scaler' ? 'active' : ''}" data-calc="scaler">Density-Aware Scaler</button>
        <button class="pill-btn ${activeCalc === 'subs' ? 'active' : ''}" data-calc="subs">Substitutions Reference</button>
      </div>

      <div id="calc-body"></div>
    `;

    root.querySelectorAll<HTMLButtonElement>('#calc-tabs .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCalc = (btn.dataset.calc as CalcTab) || 'sourdough';
        draw();
      });
    });

    const body = root.querySelector<HTMLElement>('#calc-body')!;
    if (activeCalc === 'sourdough') renderSourdoughView(body);
    if (activeCalc === 'smoker') renderSmokerView(body);
    if (activeCalc === 'scaler') renderScalerView(body);
    if (activeCalc === 'subs') renderSubsView(body);
  };

  const renderSourdoughView = (container: HTMLElement) => {
    const res = calculateSourdough(sourdough);
    container.innerHTML = `
      <div class="two-col">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.85rem;">Formula &amp; Schedule Inputs</h3>
          <div class="form-grid">
            <div class="field">
              <label for="sd-loaves">Loaves</label>
              <input id="sd-loaves" class="input" type="number" min="1" max="20" value="${sourdough.loaves}" />
            </div>
            <div class="field">
              <label for="sd-weight">Dough Weight / Loaf (g)</label>
              <input id="sd-weight" class="input" type="number" min="200" step="25" value="${sourdough.doughWeightPerLoafG}" />
            </div>
            <div class="field">
              <label for="sd-hyd">Total Hydration (%)</label>
              <input id="sd-hyd" class="input" type="number" min="50" max="100" step="1" value="${sourdough.hydrationPct}" />
            </div>
            <div class="field">
              <label for="sd-inoc">Starter Inoculation (%)</label>
              <input id="sd-inoc" class="input" type="number" min="5" max="40" step="1" value="${sourdough.inoculationPct}" />
            </div>
            <div class="field">
              <label for="sd-starter-hyd">Starter Hydration (%)</label>
              <input id="sd-starter-hyd" class="input" type="number" min="50" max="125" step="5" value="${sourdough.starterHydrationPct}" />
            </div>
            <div class="field">
              <label for="sd-salt">Salt (%)</label>
              <input id="sd-salt" class="input" type="number" min="1" max="3.5" step="0.1" value="${sourdough.saltPct}" />
            </div>
            <div class="field">
              <label for="sd-temp">Kitchen Temp (°F)</label>
              <input id="sd-temp" class="input" type="number" min="60" max="88" step="1" value="${sourdough.ambientTempF}" />
            </div>
            <div class="field">
              <label for="sd-cold">Cold Proof (Hours)</label>
              <input id="sd-cold" class="input" type="number" min="0" max="36" step="1" value="${sourdough.coldProofHours}" />
            </div>
            <div class="field" style="grid-column:1 / -1;">
              <label for="sd-bake-time">Target Bake Time</label>
              <input id="sd-bake-time" class="input" type="datetime-local" value="${escapeHtml(sourdough.targetBakeIso)}" />
            </div>
          </div>
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.85rem;">Baker's Weights &amp; Percentages</h3>
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Total Flour</div>
              <div class="kpi-value">${res.totalFlourG} g</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Water to Add</div>
              <div class="kpi-value">${res.waterAddedG} g</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Active Starter</div>
              <div class="kpi-value">${res.starterG} g</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Salt</div>
              <div class="kpi-value">${res.saltG} g</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Total Dough</div>
              <div class="kpi-value">${res.totalDoughWeightG} g</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Effective Hydration</div>
              <div class="kpi-value">${res.effectiveHydrationPct}%</div>
            </div>
          </div>
          <p class="small muted" style="margin:0;">
            Estimated bulk fermentation at <strong>${sourdough.ambientTempF}°F</strong>: <strong>${res.bulkHours} hours</strong>.
            Mix <strong>${Math.round(res.totalFlourG - res.starterG / (1 + sourdough.starterHydrationPct / 100))} g</strong> dry flour + <strong>${res.waterAddedG} g</strong> water for autolyse, then add starter and salt.
          </p>
        </div>
      </div>

      <div class="card" style="margin-top:1rem;">
        <h3 class="card-title" style="margin-bottom:0.75rem;">Reverse-Scheduled Fermentation Timeline</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Stage</th>
                <th>Start Time</th>
                <th>Duration</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              ${res.timeline
                .map(
                  (step) => `
                <tr>
                  <td><strong>${escapeHtml(step.label)}</strong></td>
                  <td class="mono">${escapeHtml(step.timeStr)}</td>
                  <td><span class="badge">${escapeHtml(step.durationLabel)}</span></td>
                  <td class="muted">${escapeHtml(step.notes)}</td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const bindNum = (id: string, key: keyof typeof sourdough) => {
      container.querySelector<HTMLInputElement>(id)?.addEventListener('change', (e) => {
        const val = Number((e.target as HTMLInputElement).value);
        if (Number.isFinite(val)) {
          (sourdough[key] as number) = val;
          renderSourdoughView(container);
        }
      });
    };
    bindNum('#sd-loaves', 'loaves');
    bindNum('#sd-weight', 'doughWeightPerLoafG');
    bindNum('#sd-hyd', 'hydrationPct');
    bindNum('#sd-inoc', 'inoculationPct');
    bindNum('#sd-starter-hyd', 'starterHydrationPct');
    bindNum('#sd-salt', 'saltPct');
    bindNum('#sd-temp', 'ambientTempF');
    bindNum('#sd-cold', 'coldProofHours');
    container.querySelector<HTMLInputElement>('#sd-bake-time')?.addEventListener('change', (e) => {
      sourdough.targetBakeIso = (e.target as HTMLInputElement).value;
      renderSourdoughView(container);
    });
  };

  const renderSmokerView = (container: HTMLElement) => {
    const est = estimateSmokerCook(smoker);
    container.innerHTML = `
      <div class="two-col">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.85rem;">Cook Parameters</h3>
          <div class="form-grid">
            <div class="field" style="grid-column:1 / -1;">
              <label for="sm-cut">Cut</label>
              <select id="sm-cut" class="select">
                <option value="brisket" ${smoker.cut === 'brisket' ? 'selected' : ''}>Whole Packer Brisket</option>
                <option value="pork-butt" ${smoker.cut === 'pork-butt' ? 'selected' : ''}>Bone-In Pork Butt / Shoulder</option>
                <option value="ribs" ${smoker.cut === 'ribs' ? 'selected' : ''}>Pork Ribs (Baby Back / Spare)</option>
                <option value="poultry" ${smoker.cut === 'poultry' ? 'selected' : ''}>Whole Poultry (Spatchcocked)</option>
              </select>
            </div>
            <div class="field">
              <label for="sm-weight">Weight (lbs)</label>
              <input id="sm-weight" class="input" type="number" min="1" max="30" step="0.5" value="${smoker.weightLbs}" />
            </div>
            <div class="field">
              <label for="sm-temp">Pit / Oven Temp (°F)</label>
              <input id="sm-temp" class="input" type="number" min="200" max="375" step="5" value="${smoker.pitTempF}" />
            </div>
            <div class="field" style="grid-column:1 / -1;">
              <label for="sm-serve">Target Serve Time (Optional — calculates start time)</label>
              <input id="sm-serve" class="input" type="datetime-local" value="${escapeHtml(smoker.serveTimeIso)}" />
            </div>
          </div>
        </div>

        <div class="card">
          <h3 class="card-title" style="margin-bottom:0.85rem;">${escapeHtml(est.cutLabel)} Plan</h3>
          <div class="kpi-grid">
            <div class="kpi-card">
              <div class="kpi-label">Estimated Cook Time</div>
              <div class="kpi-value">${est.minHours} – ${est.maxHours} hrs</div>
            </div>
            <div class="kpi-card">
              <div class="kpi-label">Target Internal</div>
              <div class="kpi-value" style="font-size:1rem;">${escapeHtml(est.targetInternalF)}</div>
            </div>
          </div>

          <ul style="margin:0; padding-left:1.2rem; display:flex; flex-direction:column; gap:0.45rem;">
            <li><strong>Wrap / Stall Temp:</strong> ${escapeHtml(est.wrapTempF)}</li>
            <li><strong>Rest Window:</strong> ${escapeHtml(est.restWindow)}</li>
            ${
              est.recommendedStartStr
                ? `<li><strong>Recommended Pit Start:</strong> <span class="badge badge-accent">${escapeHtml(est.recommendedStartStr)}</span> (includes max cook + rest buffer)</li>`
                : ''
            }
          </ul>
          <p class="small muted" style="margin:0.85rem 0 0;"><strong>Pro Tip:</strong> ${escapeHtml(est.tips)}</p>
        </div>
      </div>
    `;

    container.querySelector<HTMLSelectElement>('#sm-cut')?.addEventListener('change', (e) => {
      smoker.cut = (e.target as HTMLSelectElement).value as MeatCut;
      if (smoker.cut === 'ribs' && smoker.weightLbs > 6) smoker.weightLbs = 3.5;
      if (smoker.cut === 'poultry' && smoker.weightLbs > 8) smoker.weightLbs = 4.5;
      if (smoker.cut === 'pork-butt' && smoker.weightLbs < 5) smoker.weightLbs = 8;
      if (smoker.cut === 'brisket' && smoker.weightLbs < 6) smoker.weightLbs = 12;
      renderSmokerView(container);
    });
    container.querySelector<HTMLInputElement>('#sm-weight')?.addEventListener('change', (e) => {
      smoker.weightLbs = Math.max(1, Number((e.target as HTMLInputElement).value) || 4);
      renderSmokerView(container);
    });
    container.querySelector<HTMLInputElement>('#sm-temp')?.addEventListener('change', (e) => {
      smoker.pitTempF = Math.max(200, Number((e.target as HTMLInputElement).value) || 250);
      renderSmokerView(container);
    });
    container.querySelector<HTMLInputElement>('#sm-serve')?.addEventListener('change', (e) => {
      smoker.serveTimeIso = (e.target as HTMLInputElement).value;
      renderSmokerView(container);
    });
  };

  const renderScalerView = (container: HTMLElement) => {
    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Density-Aware Recipe Scaler</h3>
            <span class="small muted">Scale recipes and convert cup/tbsp/tsp measurements to exact grams and ounces.</span>
          </div>
          <div class="toolbar">
            <label class="small" for="sc-mult"><strong>Scale Factor:</strong></label>
            <input id="sc-mult" class="input" type="number" min="0.1" max="20" step="0.25" value="${scalerMult}" style="width:90px;" />
            ${[0.5, 1, 1.5, 2, 3]
              .map((m) => `<button type="button" class="btn btn-sm sc-preset" data-m="${m}">${m}x</button>`)
              .join('')}
            <button type="button" class="btn btn-sm btn-primary" id="sc-add-row">+ Add Row</button>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Ingredient (Density)</th>
                <th>Original Qty</th>
                <th>Unit</th>
                <th>Scaled Qty</th>
                <th>Weight (g)</th>
                <th>Weight (oz)</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${scalerRows
                .map((row, idx) => {
                  const density = INGREDIENT_DENSITIES.find((d) => d.id === row.ingredientId) ?? INGREDIENT_DENSITIES[0];
                  const conv = convertIngredientAmount(row.qty, row.unit, density.gPerCup, scalerMult);
                  return `
                    <tr data-row-idx="${idx}">
                      <td>
                        <select class="select sc-ing">
                          ${INGREDIENT_DENSITIES.map(
                            (d) =>
                              `<option value="${d.id}" ${d.id === row.ingredientId ? 'selected' : ''}>${escapeHtml(d.name)} (${d.gPerCup}g/cup)</option>`
                          ).join('')}
                        </select>
                      </td>
                      <td style="width:110px;">
                        <input class="input sc-qty" type="number" min="0" step="any" value="${row.qty}" />
                      </td>
                      <td style="width:100px;">
                        <select class="select sc-unit">
                          ${(['cup', 'tbsp', 'tsp', 'ml', 'g', 'oz'] as ScalerUnit[])
                            .map((u) => `<option value="${u}" ${u === row.unit ? 'selected' : ''}>${u}</option>`)
                            .join('')}
                        </select>
                      </td>
                      <td><strong>${conv.scaledQty} ${row.unit}</strong></td>
                      <td class="mono"><strong>${conv.grams} g</strong></td>
                      <td class="mono">${conv.ounces} oz</td>
                      <td>
                        <button type="button" class="btn btn-sm btn-danger sc-del" data-idx="${idx}">×</button>
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelector<HTMLInputElement>('#sc-mult')?.addEventListener('change', (e) => {
      scalerMult = Math.max(0.1, Number((e.target as HTMLInputElement).value) || 1);
      renderScalerView(container);
    });
    container.querySelectorAll<HTMLButtonElement>('.sc-preset').forEach((btn) => {
      btn.addEventListener('click', () => {
        scalerMult = Number(btn.dataset.m);
        renderScalerView(container);
      });
    });
    container.querySelector('#sc-add-row')?.addEventListener('click', () => {
      scalerRows.push({ ingredientId: 'water', qty: 1, unit: 'cup' });
      renderScalerView(container);
    });
    container.querySelectorAll<HTMLTableRowElement>('tr[data-row-idx]').forEach((tr) => {
      const idx = Number(tr.dataset.rowIdx);
      tr.querySelector<HTMLSelectElement>('.sc-ing')?.addEventListener('change', (e) => {
        scalerRows[idx].ingredientId = (e.target as HTMLSelectElement).value;
        renderScalerView(container);
      });
      tr.querySelector<HTMLInputElement>('.sc-qty')?.addEventListener('change', (e) => {
        scalerRows[idx].qty = Math.max(0, Number((e.target as HTMLInputElement).value) || 0);
        renderScalerView(container);
      });
      tr.querySelector<HTMLSelectElement>('.sc-unit')?.addEventListener('change', (e) => {
        scalerRows[idx].unit = (e.target as HTMLSelectElement).value as ScalerUnit;
        renderScalerView(container);
      });
      tr.querySelector<HTMLButtonElement>('.sc-del')?.addEventListener('click', () => {
        if (scalerRows.length > 1) {
          scalerRows.splice(idx, 1);
          renderScalerView(container);
        }
      });
    });
  };

  const renderSubsView = (container: HTMLElement) => {
    const categories = ['All', ...Array.from(new Set(SUBSTITUTIONS.map((s) => s.category)))];
    const q = subQuery.trim().toLowerCase();
    const filtered = SUBSTITUTIONS.filter((s) => {
      if (subCategory !== 'All' && s.category !== subCategory) return false;
      if (!q) return true;
      return (
        s.ingredient.toLowerCase().includes(q) ||
        s.substitute.toLowerCase().includes(q) ||
        s.notes.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });

    container.innerHTML = `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Common Cooking &amp; Baking Substitutions (${filtered.length})</h3>
          <input
            type="search"
            id="sub-search"
            class="input"
            placeholder="Search ingredient (e.g., buttermilk, egg, yeast)..."
            value="${escapeHtml(subQuery)}"
            style="max-width:320px;"
          />
        </div>

        <div class="pill-group" style="margin-bottom:0.9rem;" id="sub-cat-pills">
          ${categories
            .map(
              (c) =>
                `<button class="pill-btn ${subCategory === c ? 'active' : ''}" data-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`
            )
            .join('')}
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Missing Ingredient</th>
                <th>Amount</th>
                <th>Substitute</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              ${
                filtered.length === 0
                  ? `<tr><td colspan="5" class="muted">No matching substitutions found.</td></tr>`
                  : filtered
                      .map(
                        (s) => `
                      <tr>
                        <td><span class="badge">${escapeHtml(s.category)}</span></td>
                        <td><strong>${escapeHtml(s.ingredient)}</strong></td>
                        <td class="mono">${escapeHtml(s.amount)}</td>
                        <td>${escapeHtml(s.substitute)}</td>
                        <td class="muted">${escapeHtml(s.notes)}</td>
                      </tr>
                    `
                      )
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    `;

    const searchInput = container.querySelector<HTMLInputElement>('#sub-search');
    searchInput?.addEventListener('input', () => {
      subQuery = searchInput.value;
      const pos = searchInput.selectionStart ?? subQuery.length;
      renderSubsView(container);
      const next = container.querySelector<HTMLInputElement>('#sub-search');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });

    container.querySelectorAll<HTMLButtonElement>('#sub-cat-pills .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        subCategory = btn.dataset.cat || 'All';
        renderSubsView(container);
      });
    });
  };

  draw();
}
