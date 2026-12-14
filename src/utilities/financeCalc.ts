import { calculateCompoundInterest, calculateLoanComparison } from './financeLogic';

function fmtMoney(n: number): string {
  return n.toLocaleString(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
}

function fmtMonths(months: number): string {
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  if (yrs === 0) return `${rem} mo`;
  if (rem === 0) return `${yrs} yr`;
  return `${yrs} yr ${rem} mo`;
}

function renderBalanceSvg(standard: number[], accelerated: number[]): string {
  if (standard.length === 0) return '';
  const w = 640;
  const h = 190;
  const pad = 28;
  const maxVal = Math.max(standard[0] || 1, 1);
  const maxLen = Math.max(standard.length, 2);

  const toPath = (arr: number[]) =>
    arr
      .map((v, i) => {
        const x = pad + (i / (maxLen - 1)) * (w - pad * 2);
        const y = h - pad - (v / maxVal) * (h - pad * 2);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

  return `
    <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:auto; max-height:200px; display:block;" role="img" aria-label="Loan balance payoff comparison">
      <line x1="${pad}" y1="${h - pad}" x2="${w - pad}" y2="${h - pad}" stroke="var(--border-strong)" stroke-width="1" />
      <line x1="${pad}" y1="${pad}" x2="${pad}" y2="${h - pad}" stroke="var(--border-strong)" stroke-width="1" />
      <path d="${toPath(standard)}" fill="none" stroke="var(--text-faint)" stroke-width="2.5" stroke-dasharray="5 4" />
      <path d="${toPath(accelerated)}" fill="none" stroke="var(--accent)" stroke-width="3" />
      <text x="${w - pad}" y="${pad + 10}" text-anchor="end" font-size="11" fill="var(--text-muted)">Dashed: Standard · Solid: With Extra Payment</text>
    </svg>
  `;
}

export function renderFinanceCalc(root: HTMLElement): void {
  let mode: 'loan' | 'compound' = 'loan';

  const loan = {
    principal: 320000,
    annualRatePct: 6.25,
    termYears: 30,
    extraMonthly: 300,
    lumpSumMonth1: 0
  };
  let scheduleView: 'yearly' | 'monthly' = 'yearly';

  const compound = {
    initialPrincipal: 10000,
    monthlyContribution: 500,
    annualReturnPct: 7.5,
    years: 20,
    compoundingPerYear: 12 as 1 | 4 | 12
  };

  const draw = () => {
    root.innerHTML = `
      <div class="section-header">
        <div>
          <h2>Compound Interest &amp; Loan Payoff Calculator</h2>
          <p class="muted" style="margin:0.2rem 0 0;">Compare extra-payment loan amortization savings or project compound investment growth offline.</p>
        </div>
        <div class="pill-group" id="fin-mode-pills">
          <button class="pill-btn ${mode === 'loan' ? 'active' : ''}" data-mode="loan">Loan &amp; Extra Payoff</button>
          <button class="pill-btn ${mode === 'compound' ? 'active' : ''}" data-mode="compound">Compound Interest</button>
        </div>
      </div>

      <div id="fin-body"></div>
    `;

    root.querySelectorAll<HTMLButtonElement>('#fin-mode-pills .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mode as 'loan' | 'compound';
        draw();
      });
    });

    const body = root.querySelector<HTMLElement>('#fin-body')!;
    if (mode === 'loan') renderLoanView(body);
    else renderCompoundView(body);
  };

  const renderLoanView = (container: HTMLElement) => {
    const res = calculateLoanComparison(loan);
    const displayRows =
      scheduleView === 'yearly'
        ? res.acceleratedSchedule.filter((r, idx) => r.month % 12 === 0 || idx === res.acceleratedSchedule.length - 1)
        : res.acceleratedSchedule.slice(0, 360);

    const stdSeries = [loan.principal, ...res.standardSchedule.map((r) => r.balance)];
    const accSeries = [loan.principal, ...res.acceleratedSchedule.map((r) => r.balance)];

    container.innerHTML = `
      <div class="card" style="margin-bottom:1rem;">
        <div class="form-grid">
          <div class="field">
            <label for="ln-principal">Loan Amount ($)</label>
            <input id="ln-principal" class="input" type="number" min="0" step="1000" value="${loan.principal}" />
          </div>
          <div class="field">
            <label for="ln-rate">Interest Rate (% APR)</label>
            <input id="ln-rate" class="input" type="number" min="0" max="40" step="0.05" value="${loan.annualRatePct}" />
          </div>
          <div class="field">
            <label for="ln-term">Term (Years)</label>
            <input id="ln-term" class="input" type="number" min="1" max="50" step="1" value="${loan.termYears}" />
          </div>
          <div class="field">
            <label for="ln-extra">Extra Monthly Payment ($)</label>
            <input id="ln-extra" class="input" type="number" min="0" step="25" value="${loan.extraMonthly}" />
          </div>
          <div class="field">
            <label for="ln-lump">One-Time Month-1 Lump Sum ($)</label>
            <input id="ln-lump" class="input" type="number" min="0" step="500" value="${loan.lumpSumMonth1}" />
          </div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Base Monthly P&amp;I</div>
          <div class="kpi-value">${fmtMoney(res.monthlyBasePayment)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Standard Total Interest</div>
          <div class="kpi-value">${fmtMoney(res.standardTotalInterest)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Accelerated Interest</div>
          <div class="kpi-value">${fmtMoney(res.acceleratedTotalInterest)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Interest Saved</div>
          <div class="kpi-value" style="color:var(--success);">${fmtMoney(res.interestSaved)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Payoff Time Saved</div>
          <div class="kpi-value" style="color:var(--accent);">${fmtMonths(res.monthsSaved)}</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:1rem;">
        <h3 class="card-title" style="margin-bottom:0.5rem;">Remaining Balance Curve</h3>
        ${renderBalanceSvg(stdSeries, accSeries)}
      </div>

      <div class="card">
        <div class="card-header">
          <h3 class="card-title">Amortization Schedule (With Extra Payments)</h3>
          <div class="toolbar">
            <button class="btn btn-sm ${scheduleView === 'yearly' ? 'btn-primary' : ''}" id="ln-view-yr">Yearly Milestones</button>
            <button class="btn btn-sm ${scheduleView === 'monthly' ? 'btn-primary' : ''}" id="ln-view-mo">Monthly (${res.acceleratedSchedule.length})</button>
            <button class="btn btn-sm" id="ln-csv">Export CSV</button>
          </div>
        </div>

        <div class="table-wrap" style="max-height:380px; overflow-y:auto;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Total Payment</th>
                <th>Principal</th>
                <th>Interest</th>
                <th>Cumulative Interest</th>
                <th>Remaining Balance</th>
              </tr>
            </thead>
            <tbody>
              ${displayRows
                .map(
                  (r) => `
                <tr>
                  <td class="mono">${r.month}</td>
                  <td class="mono">${fmtMoney(r.payment)}</td>
                  <td class="mono">${fmtMoney(r.principalPaid)}</td>
                  <td class="mono">${fmtMoney(r.interestPaid)}</td>
                  <td class="mono">${fmtMoney(r.cumulativeInterest)}</td>
                  <td class="mono"><strong>${fmtMoney(r.balance)}</strong></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const bind = (id: string, key: keyof typeof loan) => {
      container.querySelector<HTMLInputElement>(id)?.addEventListener('change', (e) => {
        loan[key] = Math.max(0, Number((e.target as HTMLInputElement).value) || 0);
        renderLoanView(container);
      });
    };
    bind('#ln-principal', 'principal');
    bind('#ln-rate', 'annualRatePct');
    bind('#ln-term', 'termYears');
    bind('#ln-extra', 'extraMonthly');
    bind('#ln-lump', 'lumpSumMonth1');

    container.querySelector('#ln-view-yr')?.addEventListener('click', () => {
      scheduleView = 'yearly';
      renderLoanView(container);
    });
    container.querySelector('#ln-view-mo')?.addEventListener('click', () => {
      scheduleView = 'monthly';
      renderLoanView(container);
    });
    container.querySelector('#ln-csv')?.addEventListener('click', () => {
      const header = 'Month,Payment,Principal,Interest,CumulativeInterest,Balance';
      const rows = res.acceleratedSchedule.map(
        (r) =>
          `${r.month},${r.payment.toFixed(2)},${r.principalPaid.toFixed(2)},${r.interestPaid.toFixed(2)},${r.cumulativeInterest.toFixed(2)},${r.balance.toFixed(2)}`
      );
      const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'loan-amortization.csv';
      a.click();
      URL.revokeObjectURL(url);
    });
  };

  const renderCompoundView = (container: HTMLElement) => {
    const res = calculateCompoundInterest(compound);
    container.innerHTML = `
      <div class="card" style="margin-bottom:1rem;">
        <div class="form-grid">
          <div class="field">
            <label for="cp-init">Initial Deposit ($)</label>
            <input id="cp-init" class="input" type="number" min="0" step="500" value="${compound.initialPrincipal}" />
          </div>
          <div class="field">
            <label for="cp-mo">Monthly Contribution ($)</label>
            <input id="cp-mo" class="input" type="number" min="0" step="50" value="${compound.monthlyContribution}" />
          </div>
          <div class="field">
            <label for="cp-rate">Annual Return (%)</label>
            <input id="cp-rate" class="input" type="number" min="0" max="30" step="0.25" value="${compound.annualReturnPct}" />
          </div>
          <div class="field">
            <label for="cp-years">Time Horizon (Years)</label>
            <input id="cp-years" class="input" type="number" min="1" max="60" step="1" value="${compound.years}" />
          </div>
          <div class="field">
            <label for="cp-freq">Compounding Frequency</label>
            <select id="cp-freq" class="select">
              <option value="12" ${compound.compoundingPerYear === 12 ? 'selected' : ''}>Monthly</option>
              <option value="4" ${compound.compoundingPerYear === 4 ? 'selected' : ''}>Quarterly</option>
              <option value="1" ${compound.compoundingPerYear === 1 ? 'selected' : ''}>Annually</option>
            </select>
          </div>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card">
          <div class="kpi-label">Future Value</div>
          <div class="kpi-value" style="color:var(--accent);">${fmtMoney(res.endingBalance)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Principal Contributed</div>
          <div class="kpi-value">${fmtMoney(res.totalContributions)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Compound Interest Earned</div>
          <div class="kpi-value" style="color:var(--success);">${fmtMoney(res.totalInterest)}</div>
        </div>
      </div>

      <div class="card">
        <h3 class="card-title" style="margin-bottom:0.65rem;">Year-by-Year Growth</h3>
        <div class="table-wrap" style="max-height:380px; overflow-y:auto;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Year</th>
                <th>Total Contributions</th>
                <th>Total Interest Earned</th>
                <th>Ending Balance</th>
              </tr>
            </thead>
            <tbody>
              ${res.yearlyRows
                .map(
                  (r) => `
                <tr>
                  <td class="mono">${r.year}</td>
                  <td class="mono">${fmtMoney(r.totalContributions)}</td>
                  <td class="mono">${fmtMoney(r.interestEarned)}</td>
                  <td class="mono"><strong>${fmtMoney(r.endingBalance)}</strong></td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const bind = (id: string, key: 'initialPrincipal' | 'monthlyContribution' | 'annualReturnPct' | 'years') => {
      container.querySelector<HTMLInputElement>(id)?.addEventListener('change', (e) => {
        compound[key] = Math.max(0, Number((e.target as HTMLInputElement).value) || 0);
        renderCompoundView(container);
      });
    };
    bind('#cp-init', 'initialPrincipal');
    bind('#cp-mo', 'monthlyContribution');
    bind('#cp-rate', 'annualReturnPct');
    bind('#cp-years', 'years');
    container.querySelector<HTMLSelectElement>('#cp-freq')?.addEventListener('change', (e) => {
      compound.compoundingPerYear = Number((e.target as HTMLSelectElement).value) as 1 | 4 | 12;
      renderCompoundView(container);
    });
  };

  draw();
}
