/**
 * Arknights PRTS Tactical SVG Icon Library.
 * Replaces every native OS emoji with crisp, uniform, chamfered geometric SVGs
 * styled after Rhodes Island / PRTS terminal iconography.
 */

const UI_ICONS = {
  // Top bar & utilities
  chest: `<path d="M4 9.5h16v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-9Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M3 6.5 5 4h14l2 2.5v3H3v-3Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M10 9.5v3h4v-3" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 4v5.5" stroke="currentColor" stroke-width="1.5"/>`,
  info: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 10.5v5.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="7.5" r="1.15" fill="currentColor"/>`,
  key: `<path d="M14.5 6.5a4 4 0 1 0-3.7 5.5L5 17.8V20h2.5v-1.8H9.5v-2h1.8l1.2-1.2a4 4 0 0 0 2-8.5Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="15.3" cy="8.7" r="1.2" fill="currentColor"/>`,
  soundOn: `<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M15.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M18.2 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  soundOff: `<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4v-5Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="m15.5 9.5 5 5m0-5-5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  close: `<path d="m6.5 6.5 11 11m0-11-11 11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,

  // Bottom dock tabs
  pull: `<path d="M5 6.5 12 3l7 3.5v11L12 21l-7-3.5v-11Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M5 6.5 12 10l7-3.5M12 10v11" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M8.5 4.8 15.5 8.2" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 2"/>`,
  shop: `<path d="M5 8h14l1 12H4L5 8Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.5 8V6.2a3.5 3.5 0 0 1 7 0V8" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9 12.5h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  archive: `<path d="M5 4.5h11.5L19 7v12.5H5v-15Z" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.5 9.5h7M8.5 13h7M8.5 16.5h4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  medals: `<polygon points="12,2.8 20,7.4 20,16.6 12,21.2 4,16.6 4,7.4" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><polygon points="12,6.8 16.5,9.4 16.5,14.6 12,17.2 7.5,14.6 7.5,9.4" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>`,

  // Currencies & tactical accents
  orundum: `<polygon points="12,2.5 20.5,12 12,21.5 3.5,12" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polygon points="12,7 16,12 12,17 8,12" fill="currentColor"/>`,
  goldCert: `<polygon points="12,2.6 14.6,8.4 21,9.1 16.2,13.4 17.5,19.8 12,16.5 6.5,19.8 7.8,13.4 3,9.1 9.4,8.4" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
  spark: `<path d="M12 2.5 14.2 9.8 21.5 12 14.2 14.2 12 21.5 9.8 14.2 2.5 12 9.8 9.8 12 2.5Z" fill="currentColor"/>`,
  check: `<path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  arrowRight: `<path d="M5 12h13m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  chevronsRight: `<path d="m6.5 7 5 5-5 5M12.5 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>`,
  alert: `<path d="M12 3.5 21 19.5H3L12 3.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 9.5v4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.1" fill="currentColor"/>`,
  scissors: `<circle cx="6.8" cy="7.5" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="6.8" cy="16.5" r="2.6" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9 9.2 20 16.5M9 14.8 20 7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,

  // Shop offer icons
  gift: `<rect x="4" y="10" width="16" height="10" rx="1.5" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-width="1.7"/><rect x="3" y="6.5" width="18" height="3.5" rx="1" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.7"/><path d="M12 6.5V20M12 6.5c-1.2-2.6-4.5-2.8-4.5-.8 0 1.4 2.4.8 4.5.8Zm0 0c1.2-2.6 4.5-2.8 4.5-.8 0 1.4-2.4.8-4.5.8Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>`,
  energy: `<path d="M13.5 2.5 5.5 13h6l-1 8.5 8-10.5h-6l1-8.5Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
  randomBox: `<rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" fill-opacity="0.14" stroke="currentColor" stroke-width="1.7"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor"/>`,
  crystal: `<polygon points="12,2.5 19,8.5 16.5,20.5 7.5,20.5 5,8.5" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M5 8.5h14M12 2.5 9.2 8.5 12 20.5 14.8 8.5 12 2.5Z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>`,
  ticket: `<path d="M3.5 7.5h17v3a1.8 1.8 0 0 0 0 3v3h-17v-3a1.8 1.8 0 0 0 0-3v-3Z" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9.5 7.5v9M13 10.5h4.5M13 13.5h3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
};

// 36 Uniform Etched Geometric Relief Emblems for Hexagonal Medals
const MEDAL_ICONS = {
  // Pulls (6)
  signal: `<circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M7.5 7.5a6.4 6.4 0 0 0 0 9M16.5 7.5a6.4 6.4 0 0 1 0 9M4.5 4.8a10.2 10.2 0 0 0 0 14.4M19.5 4.8a10.2 10.2 0 0 1 0 14.4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  squad: `<polygon points="12,4 19,11 12,18 5,11" fill="none" stroke="currentColor" stroke-width="1.8"/><polygon points="12,8 15,11 12,14 9,11" fill="currentColor"/><path d="M5 17.5h14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  hr: `<rect x="5" y="4" width="14" height="16" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="9.5" r="2.2" fill="currentColor"/><path d="M8 16c.8-2 2.2-3 4-3s3.2 1 4 3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,
  beacon: `<path d="M12 3v18M4.5 8.5 12 4l7.5 4.5M6.5 14 12 10.5l5.5 3.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  protocol: `<polygon points="12,2.5 20.5,12 12,21.5 3.5,12" fill="none" stroke="currentColor" stroke-width="1.7"/><polygon points="12,6.5 16.5,12 12,17.5 7.5,12" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>`,
  observer: `<ellipse cx="12" cy="12" rx="9" ry="5.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M12 3v2.5M12 18.5V21" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>`,

  // Rarity & Score (9)
  rayR: `<polygon points="12,4 20,18.5 4,18.5" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><polygon points="12,9.5 15.8,16 8.2,16" fill="currentColor"/>`,
  raySR: `<polygon points="12,3 19.5,12 12,21 4.5,12" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.8"/><path d="M12 7v10M7 12h10" stroke="currentColor" stroke-width="1.6"/>`,
  elite: `<path d="M5 14 12 7l7 7M5 19l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  topOp: `<polygon points="12,2.5 14.8,8.5 21.2,9.3 16.4,13.6 17.7,20 12,16.7 6.3,20 7.6,13.6 2.8,9.3 9.2,8.5" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
  fleet: `<polygon points="12,3 20,7.5 18,16.5 12,21 6,16.5 4,7.5" fill="none" stroke="currentColor" stroke-width="1.8"/><polygon points="12,7.2 14,11 18,11.6 15,14.2 15.8,18 12,16 8.2,18 9,14.2 6,11.6 10,11" fill="currentColor"/>`,
  singularity: `<path d="M12 2 14.5 9.5 22 12 14.5 14.5 12 22 9.5 14.5 2 12 9.5 9.5 12 2Z" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>`,
  constellation: `<circle cx="12" cy="5.5" r="2" fill="currentColor"/><circle cx="6" cy="16.5" r="2" fill="currentColor"/><circle cx="18" cy="16.5" r="2" fill="currentColor"/><path d="M12 5.5 6 16.5h12L12 5.5Z" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="12" cy="12.8" r="1.4" fill="currentColor"/>`,
  apex: `<path d="M4 17.5 12 4.5l8 13H4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 17.5 12 11l3.5 6.5" fill="currentColor"/>`,
  crown: `<path d="M4 17.5 5.8 7.5l4.4 4.2L12 5.5l1.8 6.2 4.4-4.2 1.8 10H4Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M4.5 20h15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,

  // Collection (11)
  hex1: `<polygon points="12,4 19,8 19,16 12,20 5,16 5,8" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/>`,
  hex2: `<polygon points="12,3.5 19.5,7.8 19.5,16.2 12,20.5 4.5,16.2 4.5,7.8" fill="none" stroke="currentColor" stroke-width="1.7"/><polygon points="12,7.5 16,9.8 16,14.2 12,16.5 8,14.2 8,9.8" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.4"/>`,
  hex3: `<polygon points="12,3 20,7.5 20,16.5 12,21 4,16.5 4,7.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 3v18M4 7.5l16 9M20 7.5l-16 9" stroke="currentColor" stroke-width="1.3" stroke-opacity="0.8"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/>`,
  shield: `<path d="M12 3.2 19.5 6.5v5.8c0 4.5-3.1 7.6-7.5 9-4.4-1.4-7.5-4.5-7.5-9V6.5L12 3.2Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 7v9M8.5 11h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  codex: `<path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16.5H7a2.5 2.5 0 0 0-2.5 2V5.5Z" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.5 7.5h7M8.5 11h7M8.5 14.5h4.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  npc1: `<circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="3" fill="currentColor"/>`,
  npc2: `<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2"/><circle cx="12" cy="12" r="4.2" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/>`,
  chronicle: `<rect x="4.5" y="4.5" width="15" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4.5 9.5h15M9.5 9.5v10" stroke="currentColor" stroke-width="1.6"/><circle cx="14.5" cy="14.5" r="1.8" fill="currentColor"/>`,
  recorder: `<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 6v6l4 2.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  city1: `<path d="M4 19.5h16M6 19.5v-9h4v9M10 19.5V6.5h4v13M14 19.5v-6h4v6" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
  city2: `<rect x="4" y="4" width="6.5" height="6.5" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.2"/><rect x="13.5" y="4" width="6.5" height="6.5" stroke="currentColor" stroke-width="1.6" fill="none"/><rect x="4" y="13.5" width="6.5" height="6.5" stroke="currentColor" stroke-width="1.6" fill="none"/><rect x="13.5" y="13.5" width="6.5" height="6.5" stroke="currentColor" stroke-width="1.6" fill="currentColor" fill-opacity="0.2"/>`,

  // Regions (6)
  yan: `<path d="M6 11.5 12 6l6 5.5M4.5 15.5 12 9.5l7.5 6M8.5 15.5V20h7v-4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="4.2" r="1.3" fill="currentColor"/>`,
  kazdel: `<path d="M16 4.5a7.5 7.5 0 1 0 0 15 5.8 5.8 0 1 1 0-15Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>`,
  ursus: `<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/>`,
  aegir: `<path d="M12 4v16M6.5 7v4.5a5.5 5.5 0 0 0 11 0V7" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><polygon points="12,2.5 14,5.5 10,5.5" fill="currentColor"/>`,
  kazimierz: `<path d="m5.5 18.5 13-13M14 5.5h4.5V10M5.5 5.5l13 13M10 5.5H5.5V10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  compass: `<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.7"/><polygon points="12,5.5 14.3,12 12,18.5 9.7,12" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.4"/><path d="M3.5 12h3M17.5 12h3" stroke="currentColor" stroke-width="1.6"/>`,

  // Level (4)
  lv1: `<path d="M6 15.5 12 9l6 6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  lv2: `<path d="M6 12.5 12 6.5l6 6M6 18l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
  lv3: `<path d="M6 10.5 12 5l6 5.5M6 15 12 9.5 18 15M6 19.5 12 14l6 5.5" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  lv4: `<polygon points="12,2.8 19.8,7.3 19.8,16.7 12,21.2 4.2,16.7 4.2,7.3" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.7"/><path d="M8.5 14 12 7.5 15.5 14h-7Z" fill="currentColor"/>`,
};

export function uiIcon(name, className = 'prts-ico') {
  const body = UI_ICONS[name] || UI_ICONS.spark;
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}

export function medalIcon(name, className = 'medal-svg') {
  const body = MEDAL_ICONS[name] || MEDAL_ICONS.protocol;
  return `<svg class="${className}" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}
