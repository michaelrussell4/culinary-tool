import { MAP_LABELS, MAP_PATHS, MAP_VIEWBOX } from './worldMapData';

export interface WorldRegion {
  id: string;
  label: string;
  shortLabel: string;
  hue: number;
}

export const WORLD_REGIONS: WorldRegion[] = [
  { id: 'north-america', label: 'North & Central America', shortLabel: 'North America', hue: 22 },
  { id: 'south-america', label: 'South America', shortLabel: 'South America', hue: 95 },
  { id: 'western-europe', label: 'Western Europe', shortLabel: 'W. Europe', hue: 215 },
  { id: 'eastern-europe', label: 'Eastern Europe', shortLabel: 'E. Europe', hue: 265 },
  { id: 'middle-east', label: 'Middle East & N. Africa', shortLabel: 'Middle East & N. Africa', hue: 45 },
  { id: 'sub-saharan-africa', label: 'Sub-Saharan Africa', shortLabel: 'Sub-Saharan Africa', hue: 140 },
  { id: 'south-asia', label: 'South Asia', shortLabel: 'South Asia', hue: 345 },
  { id: 'east-southeast-asia', label: 'East & SE Asia', shortLabel: 'East & SE Asia', hue: 185 }
];

/** Real Natural Earth geography, pre-projected (see scripts/build-map.mjs). Fully inline, no network. */
export function renderWorldMapSvg(activeRegion: string): string {
  const regions = WORLD_REGIONS.map((r) => {
    const d = MAP_PATHS[r.id];
    const [lx, ly] = MAP_LABELS[r.id];
    return `
      <g class="map-region ${activeRegion === r.id ? 'active' : ''}" data-region="${r.id}" style="--h:${r.hue}" role="button" tabindex="0" aria-label="${r.label}">
        <title>${r.label}</title>
        <path d="${d}" />
        <text class="map-label" x="${lx}" y="${ly}" text-anchor="middle">${r.shortLabel}</text>
      </g>`;
  }).join('');

  return `
    <svg class="world-map-svg" viewBox="${MAP_VIEWBOX}" role="group" aria-label="Interactive world map of recipe regions">
      <rect class="map-ocean" x="0" y="0" width="1000" height="500" rx="10" />
      <path class="map-land" d="${MAP_PATHS.other ?? ''}" />
      ${regions}
    </svg>
  `;
}

