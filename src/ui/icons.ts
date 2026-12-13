/**
 * Original line icons (24×24, stroked with currentColor). Used for role "traits",
 * controls and map markers. Hand-drawn for this project; no third-party icon set.
 */
export interface IconDef {
  d: string;
  fill?: boolean;
}

const crown = 'M4 18h16M5 18 4 8l5 4 3-7 3 7 5-4-1 10';
const ring = 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z';

export const ROLE_ICONS: Record<string, IconDef> = {
  ruler: { d: crown },
  'co-ruler': { d: 'M2 19h20M3 19 2 11l3.5 2.5L7.5 8l2 5.5L12 11l-.5 8M12.5 19 12 11l2.5 2.5L16.5 8l2 5.5L22 11l-1 8' },
  usurper: { d: `${crown}M3 3l18 18` },
  heir: { d: 'M12 3l2.2 4.6 5 .7-3.6 3.5.9 5L12 14.4l-4.5 2.4.9-5L4.8 8.3l5-.7z M6 21h12' },
  consul: { d: 'M9 21V7M12 21V5M15 21V7M8 10h8M8 16h8M15 7l4-2.5v6z' },
  dictator: { d: 'M9 21V7M12 21V5M15 21V7M8 10h8M8 16h8M15 4l5-1.5v8L15 9z' },
  censor: { d: 'M6 3h12v18H6zM9 7h6M9 11h6M9 15h4' },
  praetor: { d: 'M4 9h16M7 9c0 6 10 6 10 0M7 21c0-6 10-6 10 0M5 21h4M15 21h4' },
  tribune: { d: 'M12 3v9M8.5 5v8M15.5 5v8M5.5 9v5c0 4 3 7 6.5 7s6.5-3 6.5-7V8' },
  senator: { d: 'M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM5 21c0-6 3-9.5 7-9.5s7 3.5 7 9.5M8 13.5l9 7.5' },
  governor: { d: 'M6 21V3M6 4h12l-2.5 4.5L18 13H6' },
  prefect: { d: 'M8 10a4 4 0 1 1 0 .1M12 10h9M18 10v4M21 10v3' },
  'client-king': { d: `${crown}M12 20v2M9 22h6` },
  'local-lord': { d: 'M5 21V9h14v12M5 9V4h3v2h2.5V4h3v2H16V4h3v5M10 21v-5h4v5' },
  general: { d: 'M4 4l16 16M20 4 4 20M4 4h3.5M4 4v3.5M20 4h-3.5M20 4v3.5M14.5 17.5l2 2M9.5 17.5l-2 2' },
  admiral: { d: 'M12 3a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM12 7v14M8 11h8M4.5 14.5C5.5 18.5 8.5 21 12 21s6.5-2.5 7.5-6.5' },
  soldier: { d: 'M12 3l7 3v6c0 5-3 8-7 9-4-1-7-4-7-9V6z M12 7v10M8.5 11h7' },
  rebel: { d: 'M12 21c-4 0-6-3-6-6 0-4 4-5 3-10 3 2 5 4 5 7 1-1 1-3 1-3 2 2 3 4 3 6 0 3-2 6-6 6z' },
  diplomat: { d: 'M5 19C9 15 14 10 19 5M8 16c-2-1-3-3-2-5 2 0 3 2 2 5zM12 12c-2-1-3-3-2-5 2 0 3 2 2 5zM12 12c1 2 3 3 5 2-1-2-3-3-5-2zM16 8c1 2 3 3 5 2-1-2-3-3-5-2z' },
  jurist: { d: 'M12 4v16M7 20h10M5 7h14M5 7l-3 6h6zM19 7l-3 6h6z' },
  writer: { d: 'M20 4C12 6 7 11 5 20M20 4c-1 6-5 10-11 11M9 15l-3-3' },
  historian: { d: 'M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14' },
  poet: { d: 'M7 4c-2 3-2 9 2 12h6c4-3 4-9 2-12M9 16v4h6v-4M10 7v8M12 6v9M14 7v8' },
  philosopher: { d: 'M4 15h11l5-4h-6c0-3-3-5-6-4l-4 1zM9 15v3M6 21h6M12 4c1 1 1 2 0 3' },
  scientist: { d: `${ring}M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18` },
  physician: { d: 'M12 3v18M9 7c3 0 6 .8 6 2.8s-6 2.2-6 4.2 6 2 6 4' },
  architect: { d: 'M12 3 6 21M12 3l6 18M8.5 14h7M12 3V1.5' },
  builder: { d: 'M4 21V10a8 8 0 0 1 16 0v11M8 21v-9a4 4 0 0 1 8 0v9M2 21h20' },
  reformer: { d: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4' },
  'religious-leader': { d: 'M8 21V8a4 4 0 1 1 8 0M16 8v2' },
  saint: { d: 'M12 8.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM12 3c5 0 8 1.2 8 2.7S17 8.4 12 8.4 4 7.2 4 5.7 7 3 12 3zM6 21c0-4 2.5-6.5 6-6.5s6 2.5 6 6.5' },
  martyr: { d: 'M12 21V9M12 9C9 5 5 5 3 6M12 9c3-4 7-4 9-3M12 9c-2-3-2-6 0-7M12 9c2-3 2-6 0-7' },
  heretic: { d: 'M12 3a9 9 0 1 0 9 9M15 3l6 6M21 3l-6 6' },
  priest: { d: 'M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M3 10h18L12 3z' },
  'empress-queen': { d: 'M4 16c2-6 14-6 16 0M4 16h16M12 6.5a2 2 0 1 1 0 .1M8 10.5 7 8M16 10.5 17 8M4 19h16' },
  noblewoman: { d: 'M12 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 18v3' },
  merchant: { d: 'M9 3h6M10 3v3c-4 2-5 7-3 11l2 4h6l2-4c2-4 1-9-3-11V3M8 8H6M16 8h2' },
  'slave-freedman': { d: 'M9.5 12a3 3 0 0 1 3-3h4a3 3 0 0 1 0 6H15M14.5 12a3 3 0 0 1-3 3h-4a3 3 0 0 1 0-6H9' },
  gladiator: { d: 'M12 21V5M7 3v5a5 5 0 0 0 10 0V3M12 3v2' },
  'foreign-ruler': { d: `${ring}M7 15l-1-6 3.5 2.5L12 7l2.5 4.5L18 9l-1 6z` },
  'foreign-general': { d: `${ring}M7 7l10 10M17 7 7 17` },
  legendary: { d: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l3 3M15 15l3 3M18 6l-3 3M9 15l-3 3' },
  // A long bone with knobbed ends: a person known from skeletal remains.
  'known-from-remains': { d: 'M7.5 7.5l9 9M3 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0M6 5a2 2 0 1 0 4 0a2 2 0 1 0-4 0M14 19a2 2 0 1 0 4 0a2 2 0 1 0-4 0M17 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0' },
};

export const UI_ICONS: Record<string, IconDef> = {
  play: { d: 'M7 4v16l13-8z', fill: true },
  pause: { d: 'M6 4h4v16H6zM14 4h4v16h-4z', fill: true },
  close: { d: 'M5 5l14 14M19 5 5 19' },
  back: { d: 'M15 4 7 12l8 8' },
  forward: { d: 'M9 4l8 8-8 8' },
  up: { d: 'M4 15l8-8 8 8' },
  down: { d: 'M4 9l8 8 8-8' },
  search: { d: 'M10.5 4a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM15.5 15.5 21 21' },
  filter: { d: 'M3 4h18l-7 8v7l-4 2v-9z' },
  people: { d: 'M9 4a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM3 20c0-5 2.5-8 6-8s6 3 6 8M16 4.5a3 3 0 0 1 0 5.5M18 12.5c2 1 3 3.5 3 7.5' },
  offices: { d: 'M4 21h16M6 21V9M10 21V9M14 21V9M18 21V9M3 9h18L12 3z' },
  coverage: { d: 'M4 20h16M6 20v-6M10 20V8M14 20v-9M18 20V4' },
  pin: { d: 'M9 3h6l-1 6 4 4H6l4-4zM12 13v8' },
  map: { d: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14' },
  timeline: { d: 'M3 12h18M6 8v8M12 6v12M18 9v6' },
  story: { d: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11M9 8h6' },
  help: { d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17v.5' },
  menu: { d: 'M4 6h16M4 12h16M4 18h16' },
  stepBack: { d: 'M6 5v14M18 5l-9 7 9 7z' },
  stepForward: { d: 'M18 5v14M6 5l9 7-9 7z' },
  family: { d: 'M12 3v5M6 13V8h12v5M4 13h4v4H4zM10 13h4v4h-4zM16 13h4v4h-4z' },
  external: { d: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6' },
  expand: { d: 'M4 10V4h6M20 14v6h-6M4 4l6 6M20 20l-6-6' },
  book: { d: 'M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1zM12 6v14' },
  film: { d: 'M3 5h18v14H3zM7 5v14M17 5v14M3 9h4M3 15h4M17 9h4M17 15h4' },
  game: { d: 'M6 9h12a4 4 0 0 1 4 4v1a3 3 0 0 1-5.4 1.8L15 14H9l-1.6 1.8A3 3 0 0 1 2 14v-1a4 4 0 0 1 4-4zM7 11v4M5 13h4M16 12h.01M18 14h.01' },
  video: { d: 'M3 6h13v12H3zM16 10l5-3v10l-5-3z' },
  documentary: { d: 'M4 7h16v12H4zM8 3l4 4 4-4' },
  podcast: { d: 'M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM6 11a6 6 0 0 0 12 0M12 17v4' },
  marker: { d: 'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6z' },
};

/** Map marker glyphs, drawn on the canvas (centred at 0,0 in a 24×24 box). */
export const MARKER_ICONS: Record<string, string> = {
  battle: 'M-7-7 7 7M7-7-7 7M-7-7h3M-7-7v3M7-7H4M7-7v3M3 5l2 2M-3 5l-2 2',
  siege: 'M-6 8V-4h12V8M-6-4v-4h3v2h2v-2h2v2h2v-2h3v4M-2 8V3h4v5',
  monument: 'M-6 8h12M-4 8V-3M0 8V-3M4 8V-3M-7-3h14L0-8z',
  site: 'M0-8C4-4 6 1 5 5 4 8 2 8 0 8S-4 8-5 5C-6 1-4-4 0-8zM-2-2 1 1M-3 3 0 5',
};

export function iconFor(role: string): IconDef {
  return ROLE_ICONS[role] ?? { d: ring };
}
