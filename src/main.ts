import './styles/main.css';
import { renderKitchenSection } from './kitchen';
import { store } from './state/store';
import type { KitchenSubTab } from './types';

const VALID_TABS: KitchenSubTab[] = ['planner', 'world', 'calculators'];

function parseHash(): KitchenSubTab {
  // Accepts "#planner" as well as legacy "#kitchen/planner" links.
  const parts = window.location.hash.replace(/^#/, '').split('/');
  const last = parts[parts.length - 1] as KitchenSubTab;
  return VALID_TABS.includes(last) ? last : 'planner';
}

async function bootstrap(): Promise<void> {
  const appEl = document.getElementById('app');
  if (!appEl) return;

  appEl.innerHTML = `
    <header class="topbar no-print">
      <div class="topbar-inner">
        <div class="brand">
          <span class="brand-badge">HB</span>
          <span>Hearth &amp; Bench</span>
          <span class="muted small" style="font-weight:500;">Kitchen planner &amp; culinary tools</span>
        </div>
        <div class="topbar-actions">
          <span class="offline-pill" id="offline-status">Offline Ready</span>
          <button type="button" class="btn btn-sm" id="btn-theme-toggle" aria-label="Toggle light or dark theme">Theme</button>
        </div>
      </div>
    </header>

    <div class="subnav no-print" id="subnav"></div>
    <main class="container" id="main-content"></main>
  `;

  const subnavEl = document.getElementById('subnav')!;
  const contentEl = document.getElementById('main-content')!;
  const themeBtn = document.getElementById('btn-theme-toggle')!;
  const offlinePill = document.getElementById('offline-status')!;

  const updateThemeBtn = () => {
    themeBtn.textContent = store.getTheme() === 'dark' ? '☀ Light' : '☾ Dark';
  };
  const updateOnlineStatus = () => {
    offlinePill.textContent = navigator.onLine ? 'Local / Zero-Backend' : 'Offline Mode';
  };
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();

  await store.init();
  updateThemeBtn();
  themeBtn.addEventListener('click', () => {
    store.toggleTheme();
    updateThemeBtn();
  });

  let cleanupCurrent: (() => void) | null = null;

  const renderRoute = () => {
    cleanupCurrent?.();
    cleanupCurrent = renderKitchenSection(subnavEl, contentEl, parseHash(), (tab) => {
      window.location.hash = `#${tab}`;
    });
  };

  window.addEventListener('hashchange', renderRoute);
  renderRoute();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      const base = import.meta.env.BASE_URL || './';
      navigator.serviceWorker.register(`${base}sw.js`).catch(() => {
        // Ignore service worker registration errors in dev/sandboxed contexts
      });
    });
  }
}

bootstrap();
