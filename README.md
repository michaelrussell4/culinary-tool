# Hearth & Bench — Kitchen Planner & Culinary Tools

A static, zero-backend, ad-free, offline-capable kitchen web app built with HTML, CSS, and TypeScript (bundled with Vite) for GitHub Pages. No trackers, no external API calls.

## Features

- **Meal-to-Grocery Aggregator**
  - Staple family meals load from [`public/data/meals.json`](public/data/meals.json) (`Smoker`, `Instant Pot`, `Oven`, `Stovetop`).
  - `localStorage` overrides plus JSON Import/Export to add or edit meals on the fly.
  - Check off weekly dinners, set batch multipliers (e.g. 1.5x), auto-sum and deduplicate ingredients (with unit conversion), group by aisle (`Produce`, `Meat`, `Dairy`, `Pantry`, `Spices`), cross off pantry staples on hand, then Print (two-column `@media print`) or Copy as Plain Text.
- **World Recipe Explorer**
  - Interactive inline SVG world map (real Natural Earth geography) grouped into 8 culinary regions, backed by [`public/data/world-recipes.json`](public/data/world-recipes.json).
  - Each recipe card has ingredients, brief steps, and a 1-click **Add to Weekly Meal Plan** that feeds the Grocery Aggregator.
- **Culinary Calculators & Reference**
  - Sourdough calculator (baker's percentages, hydration, inoculation, reverse-scheduled timeline).
  - Smoker / roast estimator (cook time, wrap temp, rest window by cut, weight, pit temp).
  - Density-aware recipe scaler (volume ⇄ grams/oz).
  - Searchable substitutions reference.

## Development

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests
npm run build      # type-check + production build into dist/
```

### Regenerating the world map

Map shapes are pre-projected into [`src/kitchen/worldMapData.ts`](src/kitchen/worldMapData.ts) by a dev-time script (the shipped app has no map library). To tweak region membership or label positions, edit [`scripts/build-map.mjs`](scripts/build-map.mjs) and run:

```bash
npm run build:map
```

## GitHub Pages

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds and deploys `dist/` on every push to `main`. In repo settings set **Pages → Source** to **GitHub Actions**.
