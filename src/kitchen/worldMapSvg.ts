export interface WorldRegion {
  id: string;
  label: string;
}

export const WORLD_REGIONS: WorldRegion[] = [
  { id: 'north-america', label: 'North & Central America' },
  { id: 'south-america', label: 'South America' },
  { id: 'western-europe', label: 'Western Europe' },
  { id: 'eastern-europe', label: 'Eastern Europe' },
  { id: 'middle-east', label: 'Middle East & N. Africa' },
  { id: 'sub-saharan-africa', label: 'Sub-Saharan Africa' },
  { id: 'south-asia', label: 'South Asia' },
  { id: 'east-southeast-asia', label: 'East & SE Asia' }
];

export function renderWorldMapSvg(activeRegion: string): string {
  const active = (id: string) => (activeRegion === id ? 'active' : '');
  return `
    <svg class="world-map-svg" viewBox="0 0 1000 500" role="img" aria-label="Interactive World Recipe Regions Map">
      <rect class="map-ocean" x="0" y="0" width="1000" height="500" rx="8" />
      <line class="map-graticule" x1="0" y1="250" x2="1000" y2="250" />
      <line class="map-graticule" x1="0" y1="145" x2="1000" y2="145" />
      <line class="map-graticule" x1="0" y1="355" x2="1000" y2="355" />
      <line class="map-graticule" x1="420" y1="0" x2="420" y2="500" />
      <line class="map-graticule" x1="700" y1="0" x2="700" y2="500" />

      <g class="map-region ${active('north-america')}" data-region="north-america" role="button" tabindex="0" aria-label="North and Central America">
        <path d="M85,78 L215,52 L315,72 L338,118 L292,168 L266,208 L236,248 L206,272 L176,248 L152,216 L112,174 L74,132 Z" />
        <path d="M236,248 L268,262 L278,284 L248,282 Z" />
        <text class="map-label" x="195" y="160" text-anchor="middle">North America</text>
      </g>

      <g class="map-region ${active('south-america')}" data-region="south-america" role="button" tabindex="0" aria-label="South America">
        <path d="M254,288 L324,284 L374,332 L352,402 L308,468 L272,462 L262,388 L242,332 Z" />
        <text class="map-label" x="305" y="372" text-anchor="middle">South America</text>
      </g>

      <g class="map-region ${active('western-europe')}" data-region="western-europe" role="button" tabindex="0" aria-label="Western Europe">
        <path d="M430,96 L486,74 L516,96 L512,158 L482,196 L444,194 L424,158 Z" />
        <path d="M434,112 L448,108 L452,134 L432,134 Z" />
        <text class="map-label" x="472" y="146" text-anchor="middle">W. Europe</text>
      </g>

      <g class="map-region ${active('eastern-europe')}" data-region="eastern-europe" role="button" tabindex="0" aria-label="Eastern Europe">
        <path d="M514,72 L626,64 L648,136 L608,186 L546,192 L512,158 Z" />
        <text class="map-label" x="578" y="128" text-anchor="middle">E. Europe</text>
      </g>

      <g class="map-region ${active('middle-east')}" data-region="middle-east" role="button" tabindex="0" aria-label="Middle East and North Africa">
        <path d="M432,208 L552,202 L636,198 L656,246 L612,282 L532,276 L444,264 L422,238 Z" />
        <text class="map-label" x="542" y="242" text-anchor="middle">Middle East &amp; N. Africa</text>
      </g>

      <g class="map-region ${active('sub-saharan-africa')}" data-region="sub-saharan-africa" role="button" tabindex="0" aria-label="Sub-Saharan Africa">
        <path d="M438,270 L562,278 L608,308 L592,382 L548,448 L504,442 L482,368 L434,322 Z" />
        <path d="M604,376 L622,374 L616,422 L600,418 Z" />
        <text class="map-label" x="524" y="356" text-anchor="middle">Sub-Saharan Africa</text>
      </g>

      <g class="map-region ${active('south-asia')}" data-region="south-asia" role="button" tabindex="0" aria-label="South Asia">
        <path d="M642,188 L724,186 L748,238 L716,294 L682,314 L652,262 Z" />
        <text class="map-label" x="692" y="245" text-anchor="middle">South Asia</text>
      </g>

      <g class="map-region ${active('east-southeast-asia')}" data-region="east-southeast-asia" role="button" tabindex="0" aria-label="East and Southeast Asia">
        <path d="M652,92 L836,84 L882,144 L852,212 L812,274 L768,312 L738,266 L732,196 L646,184 Z" />
        <path d="M862,158 L884,152 L890,194 L868,204 Z" />
        <path d="M776,322 L846,328 L854,352 L772,344 Z" />
        <text class="map-label" x="782" y="182" text-anchor="middle">East &amp; SE Asia</text>
      </g>
    </svg>
  `;
}
