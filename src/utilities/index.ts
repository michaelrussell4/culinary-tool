import type { UtilitySubTab } from '../types';
import { renderDiffChecker } from './diffChecker';
import { renderFinanceCalc } from './financeCalc';
import { renderQrPassphrase } from './qrPassphrase';
import { renderRegexTool } from './regexTool';
import { renderTextCleaner } from './textCleaner';

export function renderUtilitiesSection(
  subnavEl: HTMLElement,
  contentEl: HTMLElement,
  activeTab: UtilitySubTab,
  onNavigateTab: (tab: UtilitySubTab) => void
): void {
  const tabs: Array<{ id: UtilitySubTab; label: string }> = [
    { id: 'diff', label: 'Diff Checker' },
    { id: 'regex', label: 'Regex & Batch Replace' },
    { id: 'cleaner', label: 'Text Cleaner' },
    { id: 'finance', label: 'Loan & Compound Calc' },
    { id: 'qr', label: 'QR & Passphrase' }
  ];

  subnavEl.innerHTML = tabs
    .map(
      (t) =>
        `<button class="subnav-btn ${activeTab === t.id ? 'active' : ''}" data-tab="${t.id}">${t.label}</button>`
    )
    .join('');

  subnavEl.querySelectorAll<HTMLButtonElement>('.subnav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      onNavigateTab(btn.dataset.tab as UtilitySubTab);
    });
  });

  if (activeTab === 'diff') renderDiffChecker(contentEl);
  else if (activeTab === 'regex') renderRegexTool(contentEl);
  else if (activeTab === 'cleaner') renderTextCleaner(contentEl);
  else if (activeTab === 'finance') renderFinanceCalc(contentEl);
  else renderQrPassphrase(contentEl);
}
