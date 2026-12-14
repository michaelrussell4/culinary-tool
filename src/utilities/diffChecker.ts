import { escapeHtml } from '../types';
import { computeSideBySideDiff, type InlineSegment } from './diffEngine';

const SAMPLE_LEFT = `function calculateTotal(items) {
  let sum = 0;
  for (const item of items) {
    sum += item.price;
  }
  return sum;
}`;

const SAMPLE_RIGHT = `function calculateTotal(items, taxRate = 0.08) {
  let subtotal = 0;
  for (const item of items) {
    subtotal += item.price * (item.qty ?? 1);
  }
  return Number((subtotal * (1 + taxRate)).toFixed(2));
}`;

function renderSegments(segments: InlineSegment[] | undefined, fallback: string, kind: 'add' | 'del'): string {
  if (!segments) return escapeHtml(fallback);
  return segments
    .map((seg) => {
      const esc = escapeHtml(seg.text);
      if (seg.type === kind) {
        return `<span class="diff-inline-${kind}">${esc}</span>`;
      }
      return esc;
    })
    .join('');
}

export function renderDiffChecker(root: HTMLElement): void {
  let leftText = SAMPLE_LEFT;
  let rightText = SAMPLE_RIGHT;
  let ignoreWhitespace = false;
  let ignoreCase = false;

  const drawOutput = () => {
    const result = computeSideBySideDiff(leftText, rightText, { ignoreWhitespace, ignoreCase });
    const summaryEl = root.querySelector<HTMLElement>('#diff-summary');
    const tbodyEl = root.querySelector<HTMLElement>('#diff-tbody');
    if (!summaryEl || !tbodyEl) return;

    summaryEl.innerHTML = `
      <span class="badge badge-success">+${result.addedCount} added / modified</span>
      <span class="badge" style="background:var(--danger-soft); color:var(--danger); border-color:transparent;">-${result.removedCount} removed / modified</span>
      <span class="badge">${result.unchangedCount} unchanged</span>
    `;

    tbodyEl.innerHTML = result.rows
      .map((row) => {
        const leftCls =
          row.type === 'del' || row.type === 'modify'
            ? 'diff-cell-del'
            : row.type === 'add'
              ? 'diff-cell-empty'
              : '';
        const rightCls =
          row.type === 'add' || row.type === 'modify'
            ? 'diff-cell-add'
            : row.type === 'del'
              ? 'diff-cell-empty'
              : '';

        const leftHtml =
          row.type === 'modify'
            ? renderSegments(row.leftSegments, row.leftText, 'del')
            : escapeHtml(row.leftText);
        const rightHtml =
          row.type === 'modify'
            ? renderSegments(row.rightSegments, row.rightText, 'add')
            : escapeHtml(row.rightText);

        return `
          <tr>
            <td class="diff-ln">${row.leftLine ?? ''}</td>
            <td class="diff-code ${leftCls}">${leftHtml}</td>
            <td class="diff-ln">${row.rightLine ?? ''}</td>
            <td class="diff-code ${rightCls}">${rightHtml}</td>
          </tr>
        `;
      })
      .join('');
  };

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2>Side-by-Side Diff Checker</h2>
        <p class="muted" style="margin:0.2rem 0 0;">Compare two texts or code snippets locally with exact line and inline word highlighting.</p>
      </div>
      <div class="toolbar">
        <button class="btn btn-sm" id="diff-swap">Swap Sides</button>
        <button class="btn btn-sm" id="diff-sample">Load Sample</button>
        <button class="btn btn-sm" id="diff-clear">Clear</button>
      </div>
    </div>

    <div class="card" style="margin-bottom:1rem;">
      <div class="diff-inputs">
        <div class="field">
          <label for="diff-left">Original</label>
          <textarea id="diff-left" class="textarea mono" rows="7">${escapeHtml(leftText)}</textarea>
        </div>
        <div class="field">
          <label for="diff-right">Modified</label>
          <textarea id="diff-right" class="textarea mono" rows="7">${escapeHtml(rightText)}</textarea>
        </div>
      </div>

      <div class="toolbar" style="justify-content:space-between;">
        <div class="toolbar">
          <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
            <input type="checkbox" id="diff-ignore-ws" />
            Ignore whitespace differences
          </label>
          <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
            <input type="checkbox" id="diff-ignore-case" />
            Ignore case
          </label>
        </div>
        <div class="toolbar" id="diff-summary"></div>
      </div>
    </div>

    <div class="card" style="padding:0; overflow:hidden;">
      <div class="table-wrap" style="border:none;">
        <table class="diff-table">
          <tbody id="diff-tbody"></tbody>
        </table>
      </div>
    </div>
  `;

  const leftArea = root.querySelector<HTMLTextAreaElement>('#diff-left')!;
  const rightArea = root.querySelector<HTMLTextAreaElement>('#diff-right')!;

  leftArea.addEventListener('input', () => {
    leftText = leftArea.value;
    drawOutput();
  });
  rightArea.addEventListener('input', () => {
    rightText = rightArea.value;
    drawOutput();
  });

  root.querySelector<HTMLInputElement>('#diff-ignore-ws')?.addEventListener('change', (e) => {
    ignoreWhitespace = (e.target as HTMLInputElement).checked;
    drawOutput();
  });
  root.querySelector<HTMLInputElement>('#diff-ignore-case')?.addEventListener('change', (e) => {
    ignoreCase = (e.target as HTMLInputElement).checked;
    drawOutput();
  });

  root.querySelector('#diff-swap')?.addEventListener('click', () => {
    const tmp = leftText;
    leftText = rightText;
    rightText = tmp;
    leftArea.value = leftText;
    rightArea.value = rightText;
    drawOutput();
  });

  root.querySelector('#diff-clear')?.addEventListener('click', () => {
    leftText = '';
    rightText = '';
    leftArea.value = '';
    rightArea.value = '';
    drawOutput();
  });

  root.querySelector('#diff-sample')?.addEventListener('click', () => {
    leftText = SAMPLE_LEFT;
    rightText = SAMPLE_RIGHT;
    leftArea.value = leftText;
    rightArea.value = rightText;
    drawOutput();
  });

  drawOutput();
}
