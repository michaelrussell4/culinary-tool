import { escapeHtml, showToast } from '../types';
import { cleanText, computeTextStats, type CleanOptions } from './cleanerLogic';

const SAMPLE_DIRTY = `“Here’s a pasted paragraph”—with smart quotes, an em-dash,
awkward hard line breaks from a PDF…   and   extra    spaces!

Second paragraph with\u00A0non-breaking spaces and ‘single quotes’.`;

export function renderTextCleaner(root: HTMLElement): void {
  let input = SAMPLE_DIRTY;
  const opts: CleanOptions = {
    stripSmartQuotes: true,
    normalizeDashesAndEllipsis: true,
    normalizeWhitespace: true,
    lineBreakMode: 'unwrap-paragraphs',
    stripHtmlTags: false,
    trimLines: true
  };

  const refresh = () => {
    const cleaned = cleanText(input, opts);
    const stats = computeTextStats(cleaned);

    const outEl = root.querySelector<HTMLTextAreaElement>('#tc-output');
    if (outEl) outEl.value = cleaned;

    const statsEl = root.querySelector<HTMLElement>('#tc-stats');
    if (statsEl) {
      statsEl.innerHTML = `
        <div class="kpi-card"><div class="kpi-label">Words</div><div class="kpi-value">${stats.words}</div></div>
        <div class="kpi-card"><div class="kpi-label">Characters</div><div class="kpi-value">${stats.characters}</div></div>
        <div class="kpi-card"><div class="kpi-label">No Spaces</div><div class="kpi-value">${stats.charactersNoSpaces}</div></div>
        <div class="kpi-card"><div class="kpi-label">Lines</div><div class="kpi-value">${stats.lines}</div></div>
        <div class="kpi-card"><div class="kpi-label">Paragraphs</div><div class="kpi-value">${stats.paragraphs}</div></div>
        <div class="kpi-card"><div class="kpi-label">Reading Time</div><div class="kpi-value">${escapeHtml(stats.readingTimeLabel)}</div></div>
      `;
    }
  };

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2>Text Cleaner &amp; Counter</h2>
        <p class="muted" style="margin:0.2rem 0 0;">Strip smart quotes, normalize dashes/whitespace, unwrap PDF line breaks, and inspect live text metrics.</p>
      </div>
      <div class="toolbar">
        <button class="btn btn-sm" id="tc-sample">Load Sample</button>
        <button class="btn btn-sm" id="tc-clear">Clear</button>
        <button class="btn btn-sm btn-primary" id="tc-copy">Copy Cleaned Text</button>
      </div>
    </div>

    <div class="kpi-grid" id="tc-stats"></div>

    <div class="card" style="margin-bottom:1rem;">
      <div class="toolbar" style="justify-content:space-between;">
        <div class="toolbar" style="gap:0.9rem;">
          <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
            <input type="checkbox" id="tc-quotes" checked /> Strip smart quotes
          </label>
          <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
            <input type="checkbox" id="tc-dashes" checked /> Normalize dashes &amp; ellipsis
          </label>
          <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
            <input type="checkbox" id="tc-ws" checked /> Collapse extra spaces
          </label>
          <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
            <input type="checkbox" id="tc-trim" checked /> Trim line edges
          </label>
          <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
            <input type="checkbox" id="tc-html" /> Strip HTML tags
          </label>
        </div>
        <div class="toolbar">
          <label class="small" for="tc-lb-mode"><strong>Line breaks:</strong></label>
          <select id="tc-lb-mode" class="select" style="width:auto;">
            <option value="unwrap-paragraphs" selected>Unwrap hard wraps (keep paragraphs)</option>
            <option value="normalize-lf">Keep line breaks (normalize LF)</option>
            <option value="single-line">Flatten to single line</option>
          </select>
        </div>
      </div>
    </div>

    <div class="two-col">
      <div class="card">
        <label class="small" for="tc-input"><strong>Raw Input</strong></label>
        <textarea id="tc-input" class="textarea mono" rows="10" style="margin-top:0.4rem;">${escapeHtml(input)}</textarea>
      </div>
      <div class="card">
        <label class="small" for="tc-output"><strong>Cleaned Output</strong></label>
        <textarea id="tc-output" class="textarea mono" rows="10" style="margin-top:0.4rem;" readonly></textarea>
      </div>
    </div>
  `;

  const inArea = root.querySelector<HTMLTextAreaElement>('#tc-input')!;
  inArea.addEventListener('input', () => {
    input = inArea.value;
    refresh();
  });

  const bindCheck = (id: string, key: 'stripSmartQuotes' | 'normalizeDashesAndEllipsis' | 'normalizeWhitespace' | 'trimLines' | 'stripHtmlTags') => {
    root.querySelector<HTMLInputElement>(id)?.addEventListener('change', (e) => {
      opts[key] = (e.target as HTMLInputElement).checked;
      refresh();
    });
  };
  bindCheck('#tc-quotes', 'stripSmartQuotes');
  bindCheck('#tc-dashes', 'normalizeDashesAndEllipsis');
  bindCheck('#tc-ws', 'normalizeWhitespace');
  bindCheck('#tc-trim', 'trimLines');
  bindCheck('#tc-html', 'stripHtmlTags');

  root.querySelector<HTMLSelectElement>('#tc-lb-mode')?.addEventListener('change', (e) => {
    opts.lineBreakMode = (e.target as HTMLSelectElement).value as CleanOptions['lineBreakMode'];
    refresh();
  });

  root.querySelector('#tc-sample')?.addEventListener('click', () => {
    input = SAMPLE_DIRTY;
    inArea.value = input;
    refresh();
  });

  root.querySelector('#tc-clear')?.addEventListener('click', () => {
    input = '';
    inArea.value = '';
    refresh();
  });

  root.querySelector('#tc-copy')?.addEventListener('click', async () => {
    const out = root.querySelector<HTMLTextAreaElement>('#tc-output')?.value ?? '';
    try {
      await navigator.clipboard.writeText(out);
      showToast('Cleaned text copied.');
    } catch {
      showToast('Clipboard unavailable.');
    }
  });

  refresh();
}
