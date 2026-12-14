import qrcode from 'qrcode-generator';
import { escapeHtml, showToast } from '../types';
import { generatePassphrase, getWordlistSize, type PassphraseOptions } from './wordlist';

type ErrorLevel = 'L' | 'M' | 'Q' | 'H';

export function renderQrPassphrase(root: HTMLElement): void {
  // QR state
  let qrText = 'https://example.com';
  let qrEc: ErrorLevel = 'M';
  let qrSizePx = 240;
  let qrFg = '#111827';
  let qrBg = '#ffffff';

  // Passphrase state
  const passOpts: PassphraseOptions = {
    wordCount: 5,
    separator: '-',
    capitalize: true,
    includeNumber: true
  };
  let currentPass = generatePassphrase(passOpts);
  let batchList: string[] = [];

  const buildQrModel = () => {
    const qr = qrcode(0, qrEc);
    qr.addData(qrText || ' ');
    qr.make();
    return qr;
  };

  const buildQrSvgString = (): string => {
    const qr = buildQrModel();
    const count = qr.getModuleCount();
    const margin = 4;
    const total = count + margin * 2;
    const rects: string[] = [];

    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          rects.push(`<rect x="${c + margin}" y="${r + margin}" width="1" height="1" />`);
        }
      }
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${qrSizePx}" height="${qrSizePx}" shape-rendering="crispEdges">
  <rect width="${total}" height="${total}" fill="${qrBg}" />
  <g fill="${qrFg}">
    ${rects.join('\n    ')}
  </g>
</svg>`;
  };

  const updateQrPreview = () => {
    const box = root.querySelector<HTMLElement>('#qr-preview');
    const errBox = root.querySelector<HTMLElement>('#qr-error');
    if (!box) return;
    try {
      box.innerHTML = buildQrSvgString();
      if (errBox) errBox.textContent = '';
    } catch (err) {
      box.innerHTML = `<span class="muted small">Unable to encode text (too long for current error level).</span>`;
      if (errBox) errBox.textContent = err instanceof Error ? err.message : 'QR error';
    }
  };

  const updatePassphraseView = () => {
    const box = root.querySelector<HTMLElement>('#pass-output');
    const ent = root.querySelector<HTMLElement>('#pass-entropy');
    const batchBox = root.querySelector<HTMLElement>('#pass-batch');
    if (box) box.textContent = currentPass.passphrase;
    if (ent) {
      ent.textContent = `~${currentPass.entropyBits} bits of entropy (wordlist: ${getWordlistSize()} words, crypto.getRandomValues)`;
    }
    if (batchBox) {
      batchBox.innerHTML = batchList.length
        ? batchList
            .map(
              (p) =>
                `<div class="mono small" style="padding:0.35rem 0.5rem; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; gap:0.5rem; align-items:center;">
                  <span style="word-break:break-all;">${escapeHtml(p)}</span>
                  <button type="button" class="btn btn-sm btn-ghost copy-batch-item" data-val="${escapeHtml(p)}">Copy</button>
                </div>`
            )
            .join('')
        : '';

      batchBox.querySelectorAll<HTMLButtonElement>('.copy-batch-item').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(btn.dataset.val || '');
            showToast('Passphrase copied.');
          } catch {
            showToast('Clipboard unavailable.');
          }
        });
      });
    }
  };

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2>Local QR Code &amp; Diceware Passphrase Generator</h2>
        <p class="muted" style="margin:0.2rem 0 0;">100% browser-side SVG/PNG QR encoding and cryptographically random Diceware passphrases.</p>
      </div>
    </div>

    <div class="two-col">
      <section class="card">
        <h3 class="card-title" style="margin-bottom:0.75rem;">QR Code Generator</h3>
        <div class="field" style="margin-bottom:0.75rem;">
          <label for="qr-text">Text / URL / Wi-Fi Payload</label>
          <textarea id="qr-text" class="textarea mono" rows="3" style="min-height:80px;">${escapeHtml(qrText)}</textarea>
        </div>

        <div class="form-grid" style="margin-bottom:0.85rem;">
          <div class="field">
            <label for="qr-ec">Error Correction</label>
            <select id="qr-ec" class="select">
              <option value="L">L (7%)</option>
              <option value="M" selected>M (15%)</option>
              <option value="Q">Q (25%)</option>
              <option value="H">H (30%)</option>
            </select>
          </div>
          <div class="field">
            <label for="qr-size">Size (px)</label>
            <input id="qr-size" class="input" type="number" min="120" max="800" step="20" value="${qrSizePx}" />
          </div>
          <div class="field">
            <label for="qr-fg">Foreground</label>
            <input id="qr-fg" class="input" type="color" value="${qrFg}" style="height:36px; padding:2px;" />
          </div>
          <div class="field">
            <label for="qr-bg">Background</label>
            <input id="qr-bg" class="input" type="color" value="${qrBg}" style="height:36px; padding:2px;" />
          </div>
        </div>

        <div id="qr-error" class="small" style="color:var(--danger); margin-bottom:0.5rem;"></div>
        <div id="qr-preview" class="qr-preview-box"></div>

        <div class="toolbar" style="margin-top:0.85rem; justify-content:flex-end;">
          <button type="button" class="btn" id="qr-dl-svg">Download SVG</button>
          <button type="button" class="btn btn-primary" id="qr-dl-png">Download PNG</button>
        </div>
      </section>

      <section class="card">
        <h3 class="card-title" style="margin-bottom:0.75rem;">Diceware Passphrase Generator</h3>
        <div class="form-grid" style="margin-bottom:0.85rem;">
          <div class="field">
            <label for="pass-words">Words (${passOpts.wordCount})</label>
            <input id="pass-words" type="range" min="4" max="10" value="${passOpts.wordCount}" />
          </div>
          <div class="field">
            <label for="pass-sep">Separator</label>
            <select id="pass-sep" class="select">
              <option value="-" selected>Hyphen (-)</option>
              <option value=" ">Space ( )</option>
              <option value=".">Period (.)</option>
              <option value="_">Underscore (_)</option>
              <option value="">None</option>
            </select>
          </div>
        </div>

        <div class="toolbar" style="margin-bottom:0.9rem; gap:1rem;">
          <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
            <input type="checkbox" id="pass-cap" ${passOpts.capitalize ? 'checked' : ''} /> Capitalize words
          </label>
          <label class="small" style="display:flex; align-items:center; gap:0.35rem; cursor:pointer;">
            <input type="checkbox" id="pass-num" ${passOpts.includeNumber ? 'checked' : ''} /> Include random number
          </label>
        </div>

        <div id="pass-output" class="passphrase-box"></div>
        <div id="pass-entropy" class="small muted" style="margin-top:0.4rem;"></div>

        <div class="toolbar" style="margin-top:0.85rem;">
          <button type="button" class="btn btn-primary" id="pass-gen">Generate New</button>
          <button type="button" class="btn" id="pass-copy">Copy Passphrase</button>
          <button type="button" class="btn" id="pass-gen-5">Generate 5 Candidates</button>
        </div>

        <div id="pass-batch" style="margin-top:0.85rem; border-top:1px solid var(--border);"></div>
      </section>
    </div>
  `;

  // Bind QR events
  root.querySelector<HTMLTextAreaElement>('#qr-text')?.addEventListener('input', (e) => {
    qrText = (e.target as HTMLTextAreaElement).value;
    updateQrPreview();
  });
  root.querySelector<HTMLSelectElement>('#qr-ec')?.addEventListener('change', (e) => {
    qrEc = (e.target as HTMLSelectElement).value as ErrorLevel;
    updateQrPreview();
  });
  root.querySelector<HTMLInputElement>('#qr-size')?.addEventListener('change', (e) => {
    qrSizePx = Math.max(120, Math.min(800, Number((e.target as HTMLInputElement).value) || 240));
    updateQrPreview();
  });
  root.querySelector<HTMLInputElement>('#qr-fg')?.addEventListener('input', (e) => {
    qrFg = (e.target as HTMLInputElement).value;
    updateQrPreview();
  });
  root.querySelector<HTMLInputElement>('#qr-bg')?.addEventListener('input', (e) => {
    qrBg = (e.target as HTMLInputElement).value;
    updateQrPreview();
  });

  root.querySelector('#qr-dl-svg')?.addEventListener('click', () => {
    try {
      const svg = buildQrSvgString();
      const blob = new Blob([svg], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'qrcode.svg';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Downloaded qrcode.svg');
    } catch {
      showToast('Could not export SVG.');
    }
  });

  root.querySelector('#qr-dl-png')?.addEventListener('click', () => {
    try {
      const qr = buildQrModel();
      const count = qr.getModuleCount();
      const margin = 4;
      const total = count + margin * 2;
      const scale = Math.max(2, Math.floor(qrSizePx / total));
      const px = total * scale;

      const canvas = document.createElement('canvas');
      canvas.width = px;
      canvas.height = px;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.fillStyle = qrBg;
      ctx.fillRect(0, 0, px, px);
      ctx.fillStyle = qrFg;
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
          }
        }
      }

      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'qrcode.png';
        a.click();
        URL.revokeObjectURL(url);
        showToast('Downloaded qrcode.png');
      }, 'image/png');
    } catch {
      showToast('Could not export PNG.');
    }
  });

  // Bind Passphrase events
  const wordsSlider = root.querySelector<HTMLInputElement>('#pass-words')!;
  const wordsLabel = root.querySelector<HTMLLabelElement>('label[for="pass-words"]')!;
  wordsSlider.addEventListener('input', () => {
    passOpts.wordCount = Number(wordsSlider.value);
    wordsLabel.textContent = `Words (${passOpts.wordCount})`;
    currentPass = generatePassphrase(passOpts);
    updatePassphraseView();
  });

  root.querySelector<HTMLSelectElement>('#pass-sep')?.addEventListener('change', (e) => {
    passOpts.separator = (e.target as HTMLSelectElement).value;
    currentPass = generatePassphrase(passOpts);
    updatePassphraseView();
  });

  root.querySelector<HTMLInputElement>('#pass-cap')?.addEventListener('change', (e) => {
    passOpts.capitalize = (e.target as HTMLInputElement).checked;
    currentPass = generatePassphrase(passOpts);
    updatePassphraseView();
  });

  root.querySelector<HTMLInputElement>('#pass-num')?.addEventListener('change', (e) => {
    passOpts.includeNumber = (e.target as HTMLInputElement).checked;
    currentPass = generatePassphrase(passOpts);
    updatePassphraseView();
  });

  root.querySelector('#pass-gen')?.addEventListener('click', () => {
    currentPass = generatePassphrase(passOpts);
    updatePassphraseView();
  });

  root.querySelector('#pass-copy')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(currentPass.passphrase);
      showToast('Passphrase copied.');
    } catch {
      showToast('Clipboard unavailable.');
    }
  });

  root.querySelector('#pass-gen-5')?.addEventListener('click', () => {
    batchList = Array.from({ length: 5 }, () => generatePassphrase(passOpts).passphrase);
    updatePassphraseView();
  });

  updateQrPreview();
  updatePassphraseView();
}
