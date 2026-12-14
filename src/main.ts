import './styles/main.css';
import { renderKitchenSection } from './kitchen';
import { store } from './state/store';
import type { KitchenSubTab, MainSection, UtilitySubTab } from './types';
import { renderUtilitiesSection } from './utilities';

interface RouteState {
  section: MainSection;
  kitchenTab: KitchenSubTab;
  utilityTab: UtilitySubTab;
}

const VALID_KITCHEN_TABS: KitchenSubTab[] = ['planner', 'world', 'calculators'];
const VALID_UTILITY_TABS: UtilitySubTab[] = ['diff', 'regex', 'cleaner', 'finance', 'qr'];

function parseHash(): RouteState {
  const raw = window.location.hash.replace(/^#/, '');
  const [sec, sub] = raw.split('/');
  if (sec === 'utilities') {
    const utilityTab = VALID_UTILITY_TABS.includes(sub as UtilitySubTab) ? (sub as UtilitySubTab) : 'diff';
    return { section: 'utilities', kitchenTab: 'planner', utilityTab };
  }
  const kitchenTab = VALID_KITCHEN_TABS.includes(sub as KitchenSubTab) ? (sub as KitchenSubTab) : 'planner';
  return { section: 'kitchen', kitchenTab, utilityTab: 'diff' };
}

function setHash(section: MainSection, sub: string): void {
  const target = `#${section}/${sub}`;
  if (window.location.hash !== target) {
    window.location.hash = target;
  }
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
        </div>

        <nav class="main-nav" aria-label="Main sections">
          <button type="button" class="main-nav-btn" data-section="kitchen">Kitchen &amp; Meal Planner</button>
          <button type="button" class="main-nav-btn" data-section="utilities">Local Utilities</button>
        </nav>

        <div class="topbar-actions">
          <span class="offline-pill" id="offline-status">Offline Ready</span>
          <button type="button" class="btn btn-sm" id="btn-theme-toggle" aria-label="Toggle light or dark theme">
            Theme
          </button>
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

  let activeKitchenTab: KitchenSubTab = 'planner';
  let activeUtilityTab: UtilitySubTab = 'diff';
  let cleanupCurrent: (() => void) | null = null;

  const renderRoute = () => {
    const route = parseHash();
    if (route.section === 'kitchen') {
      activeKitchenTab = route.kitchenTab;
    } else {
      activeUtilityTab = route.utilityTab;
    }

    document.querySelectorAll<HTMLButtonElement>('.main-nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.section === route.section);
    });

    if (cleanupCurrent) {
      cleanupCurrent();
      cleanupCurrent = null;
    }

    if (route.section === 'kitchen') {
      cleanupCurrent = renderKitchenSection(subnavEl, contentEl, activeKitchenTab, (tab) => {
        activeKitchenTab = tab;
        setHash('kitchen', tab);
      });
    } else {
      renderUtilitiesSection(subnavEl, contentEl, activeUtilityTab, (tab) => {
        activeUtilityTab = tab;
        setHash('utilities', tab);
      });
    }
  };

  document.querySelectorAll<HTMLButtonElement>('.main-nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sec = btn.dataset.section as MainSection;
      setHash(sec, sec === 'kitchen' ? activeKitchenTab : activeUtilityTab);
    });
  });

  window.addEventListener('hashchange', renderRoute);
  if (!window.location.hash) {
    setHash('kitchen', 'planner');
  }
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
