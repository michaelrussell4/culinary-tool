import { escapeHtml, showToast } from '../types';
import { applyReplaceRules, runRegexTest, type ReplaceRule } from './regexLogic';

export function renderRegexTool(root: HTMLElement): void {
  let pattern = '(\\b[A-Z][a-z]+)\\s+(\\d{4})';
  let flags = 'g';
  let sourceText =
    'Order #1: Brisket Smoked 2026 — status: ready\nOrder #2: Sourdough Loaf 2025 — status: baked\nOrder #3: Carnitas Bowl 2026 — status: prep';

  const rules: ReplaceRule[] = [
    { id: 'r1', enabled: true, find: 'status:\\s*(\\w+)', replace: '[$1]', useRegex: true, flags: 'gi' },
    { id: 'r2', enabled: true, find: 'Order #', replace: 'Ticket ', useRegex: false, flags: 'g' }
  ];

  const renderHighlighted = (text: string, matches: Array<{ index: number; length: number }>): string => {
    if (matches.length === 0) return escapeHtml(text);
    let html = '';
    let cursor = 0;
    for (const m of matches) {
      if (m.index < cursor) continue;
      html += escapeHtml(text.slice(cursor, m.index));
      const slice = text.slice(m.index, m.index + m.length);
      html += `<mark class="rx-mark">${escapeHtml(slice || '∅')}</mark>`;
      cursor = m.index + m.length;
    }
    html += escapeHtml(text.slice(cursor));
    return html;
  };

  const updateLiveViews = () => {
    const testRes = runRegexTest(pattern, flags, sourceText);
    const errEl = root.querySelector<HTMLElement>('#rx-error');
    const previewEl = root.querySelector<HTMLElement>('#rx-highlight');
    const matchCountEl = root.querySelector<HTMLElement>('#rx-match-count');
    const groupsBody = root.querySelector<HTMLElement>('#rx-groups-body');

    if (errEl) {
      errEl.textContent = testRes.error ?? '';
      errEl.style.display = testRes.error ? 'block' : 'none';
    }
    if (matchCountEl) {
      matchCountEl.textContent = `${testRes.matches.length} match(es)`;
    }
    if (previewEl) {
      previewEl.innerHTML = renderHighlighted(sourceText, testRes.matches);
    }
    if (groupsBody) {
      groupsBody.innerHTML =
        testRes.matches.length === 0
          ? `<tr><td colspan="4" class="muted">No matches.</td></tr>`
          : testRes.matches
              .slice(0, 50)
              .map(
                (m, i) => `
              <tr>
                <td class="mono">${i + 1}</td>
                <td class="mono">${m.index}</td>
                <td class="mono"><strong>${escapeHtml(m.match)}</strong></td>
                <td class="mono">${m.groups.length ? m.groups.map((g, gi) => `$${gi + 1}: "${escapeHtml(g)}"`).join(', ') : '<span class="muted">—</span>'}</td>
              </tr>
            `
              )
              .join('');
    }

    const batchRes = applyReplaceRules(sourceText, rules);
    const batchOutEl = root.querySelector<HTMLTextAreaElement>('#rx-batch-out');
    const batchErrEl = root.querySelector<HTMLElement>('#rx-batch-errors');
    if (batchOutEl) batchOutEl.value = batchRes.output;
    if (batchErrEl) {
      batchErrEl.innerHTML = batchRes.errors
        .map((e) => `<div class="small" style="color:var(--danger);">Rule error: ${escapeHtml(e.error)}</div>`)
        .join('');
    }
  };

  const draw = () => {
    const activeFlags = new Set(flags.split(''));

    root.innerHTML = `
      <div class="section-header">
        <div>
          <h2>Regex Tester &amp; Sequential Batch Find/Replace</h2>
          <p class="muted" style="margin:0.2rem 0 0;">Live match highlighting, capture group inspection, and ordered multi-rule text replacement.</p>
        </div>
      </div>

      <div class="card" style="margin-bottom:1rem;">
        <div class="form-grid" style="align-items:end;">
          <div class="field" style="grid-column:span 2;">
            <label for="rx-pattern">Live Regex Pattern</label>
            <input id="rx-pattern" class="input mono" value="${escapeHtml(pattern)}" placeholder="Enter regular expression..." />
          </div>
          <div class="field">
            <label>Flags</label>
            <div class="pill-group" id="rx-flags">
              ${['g', 'i', 'm', 's', 'u']
                .map(
                  (f) =>
                    `<button type="button" class="pill-btn ${activeFlags.has(f) ? 'active' : ''}" data-flag="${f}">${f}</button>`
                )
                .join('')}
            </div>
          </div>
        </div>
        <div id="rx-error" class="small" style="color:var(--danger); margin-top:0.5rem; display:none;"></div>

        <div class="two-col" style="margin-top:0.85rem;">
          <div class="field">
            <label for="rx-source">Input Text</label>
            <textarea id="rx-source" class="textarea mono" rows="7">${escapeHtml(sourceText)}</textarea>
          </div>
          <div class="field">
            <label>Match Highlights (<span id="rx-match-count">0 match(es)</span>)</label>
            <div id="rx-highlight" class="highlight-preview" style="min-height:164px;"></div>
          </div>
        </div>

        <details style="margin-top:0.75rem;">
          <summary class="small" style="cursor:pointer; font-weight:600;">Inspect Capture Groups (up to 50 matches)</summary>
          <div class="table-wrap" style="margin-top:0.5rem;">
            <table class="data-table">
              <thead>
                <tr><th>#</th><th>Index</th><th>Full Match</th><th>Capture Groups</th></tr>
              </thead>
              <tbody id="rx-groups-body"></tbody>
            </table>
          </div>
        </details>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Sequential Batch Find / Replace Pipeline</h3>
            <span class="small muted">Rules run top-to-bottom on the input text above. Use \\n or \\t in replacement.</span>
          </div>
          <div class="toolbar">
            <button type="button" class="btn btn-sm btn-primary" id="rx-add-rule">+ Add Rule</button>
            <button type="button" class="btn btn-sm" id="rx-copy-out">Copy Output</button>
          </div>
        </div>

        <div id="rx-rules-list" style="display:flex; flex-direction:column; gap:0.5rem; margin-bottom:0.85rem;">
          ${rules
            .map(
              (r, idx) => `
            <div class="card" style="padding:0.65rem; background:var(--surface-alt);" data-rule-idx="${idx}">
              <div class="toolbar" style="justify-content:space-between; margin-bottom:0.45rem;">
                <label class="small" style="display:flex; align-items:center; gap:0.35rem; font-weight:700;">
                  <input type="checkbox" class="rule-enabled" ${r.enabled ? 'checked' : ''} />
                  Rule ${idx + 1}
                </label>
                <div class="toolbar">
                  <label class="small" style="display:flex; align-items:center; gap:0.25rem;">
                    <input type="checkbox" class="rule-regex" ${r.useRegex ? 'checked' : ''} />
                    Regex
                  </label>
                  <button type="button" class="btn btn-sm btn-ghost rule-up" data-idx="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>
                  <button type="button" class="btn btn-sm btn-ghost rule-down" data-idx="${idx}" ${idx === rules.length - 1 ? 'disabled' : ''}>↓</button>
                  <button type="button" class="btn btn-sm btn-danger rule-del" data-idx="${idx}">×</button>
                </div>
              </div>
              <div class="form-grid">
                <input class="input mono rule-find" placeholder="Find..." value="${escapeHtml(r.find)}" />
                <input class="input mono rule-replace" placeholder="Replace with..." value="${escapeHtml(r.replace)}" />
                <input class="input mono rule-flags" placeholder="Flags (e.g. gi)" value="${escapeHtml(r.flags)}" style="max-width:120px;" />
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <div id="rx-batch-errors" style="margin-bottom:0.5rem;"></div>

        <div class="field">
          <label for="rx-batch-out">Batch Output</label>
          <textarea id="rx-batch-out" class="textarea mono" rows="6" readonly></textarea>
        </div>
      </div>
    `;

    root.querySelector<HTMLInputElement>('#rx-pattern')?.addEventListener('input', (e) => {
      pattern = (e.target as HTMLInputElement).value;
      updateLiveViews();
    });

    root.querySelector<HTMLTextAreaElement>('#rx-source')?.addEventListener('input', (e) => {
      sourceText = (e.target as HTMLTextAreaElement).value;
      updateLiveViews();
    });

    root.querySelectorAll<HTMLButtonElement>('#rx-flags .pill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const f = btn.dataset.flag!;
        const set = new Set(flags.split(''));
        if (set.has(f)) set.delete(f);
        else set.add(f);
        flags = Array.from(set).join('');
        btn.classList.toggle('active', set.has(f));
        updateLiveViews();
      });
    });

    root.querySelector('#rx-add-rule')?.addEventListener('click', () => {
      rules.push({
        id: `r-${Date.now()}`,
        enabled: true,
        find: '',
        replace: '',
        useRegex: false,
        flags: 'g'
      });
      draw();
    });

    root.querySelector('#rx-copy-out')?.addEventListener('click', async () => {
      const out = root.querySelector<HTMLTextAreaElement>('#rx-batch-out')?.value ?? '';
      try {
        await navigator.clipboard.writeText(out);
        showToast('Batch output copied.');
      } catch {
        showToast('Clipboard permission unavailable.');
      }
    });

    root.querySelectorAll<HTMLElement>('[data-rule-idx]').forEach((card) => {
      const idx = Number(card.dataset.ruleIdx);
      card.querySelector<HTMLInputElement>('.rule-enabled')?.addEventListener('change', (e) => {
        rules[idx].enabled = (e.target as HTMLInputElement).checked;
        updateLiveViews();
      });
      card.querySelector<HTMLInputElement>('.rule-regex')?.addEventListener('change', (e) => {
        rules[idx].useRegex = (e.target as HTMLInputElement).checked;
        updateLiveViews();
      });
      card.querySelector<HTMLInputElement>('.rule-find')?.addEventListener('input', (e) => {
        rules[idx].find = (e.target as HTMLInputElement).value;
        updateLiveViews();
      });
      card.querySelector<HTMLInputElement>('.rule-replace')?.addEventListener('input', (e) => {
        rules[idx].replace = (e.target as HTMLInputElement).value;
        updateLiveViews();
      });
      card.querySelector<HTMLInputElement>('.rule-flags')?.addEventListener('input', (e) => {
        rules[idx].flags = (e.target as HTMLInputElement).value;
        updateLiveViews();
      });
      card.querySelector<HTMLButtonElement>('.rule-up')?.addEventListener('click', () => {
        if (idx > 0) {
          [rules[idx - 1], rules[idx]] = [rules[idx], rules[idx - 1]];
          draw();
        }
      });
      card.querySelector<HTMLButtonElement>('.rule-down')?.addEventListener('click', () => {
        if (idx < rules.length - 1) {
          [rules[idx + 1], rules[idx]] = [rules[idx], rules[idx + 1]];
          draw();
        }
      });
      card.querySelector<HTMLButtonElement>('.rule-del')?.addEventListener('click', () => {
        rules.splice(idx, 1);
        draw();
      });
    });

    updateLiveViews();
  };

  draw();
}
