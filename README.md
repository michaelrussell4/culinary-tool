# Hearth & Bench — Kitchen Planner & Local Utilities

A static, zero-backend, ad-free, offline-capable web application built with HTML, CSS, and TypeScript (bundled with Vite) for GitHub Pages.

## Features

### 1. Kitchen & Meal Planner
- **Meal-to-Grocery Aggregator**
  - Loads staple family meals from [`public/data/meals.json`](public/data/meals.json) (`Smoker`, `Instant Pot`, `Oven`, `Stovetop`).
  - Supports browser `localStorage` overrides plus JSON Import/Export to add or customize meals anytime.
  - Check off weekly meals, adjust batch multipliers (`0.25x` increments), automatically convert & sum compatible units, group by store aisle (`Produce`, `Meat`, `Dairy`, `Pantry`, `Spices`), cross off pantry staples already on hand, copy as plain text, or print a clean two-column `@media print` shopping list.
- **Interactive World Recipe Explorer**
  - Clickable inline SVG world map exploring regional entrees and sides from [`public/data/world-recipes.json`](public/data/world-recipes.json).
  - 1-click **Add to Weekly Meal Plan** pipes ingredients straight into the Grocery Aggregator.
- **Culinary Calculators & Reference**
  - **Sourdough Calculator:** Baker's percentages, effective hydration, starter inoculation, and reverse-scheduled fermentation timeline from target bake time.
  - **Smoker / Roast Estimator:** Cook time range, wrap temp, target internal temp, and rest window by cut (`brisket`, `pork-butt`, `ribs`, `poultry`), weight, and pit temp.
  - **Density-Aware Recipe Scaler:** Scale recipes and convert volume (`cup`, `tbsp`, `tsp`, `ml`) to weight (`g`, `oz`).
  - **Common Substitutions Reference:** Searchable quick-reference table for dairy, eggs, leaveners, acids, herbs, fats, and sweeteners.

### 2. Local Utilities (100% Client-Side)
- **Side-by-Side Diff Checker:** Line-level and inline word-level diff highlighting with whitespace/case options.
- **Regex Tester & Sequential Batch Find/Replace:** Live regex match highlighting, capture group table, and ordered multi-rule find/replace pipeline.
- **Text Cleaner:** Strip smart quotes, normalize dashes/ellipses/whitespace, unwrap PDF line breaks, and compute word/character/reading-time counts.
- **Compound Interest & Loan Payoff Calculator:** Extra-payment loan amortization comparison (interest/time saved + SVG balance curve + CSV export) and compound investment projections.
- **Local QR Code & Passphrase Generator:** Downloadable SVG/PNG QR codes and `crypto.getRandomValues` Diceware-style passphrases with entropy reporting.

## Local Development

```bash
npm install
npm run dev
```

## Testing & Production Build

```bash
npm test
npm run build
npm run preview
```

## GitHub Pages Deployment

The included workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) automatically builds `dist/` and deploys to GitHub Pages on pushes to `main` (or via manual `workflow_dispatch`). In your GitHub repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.
