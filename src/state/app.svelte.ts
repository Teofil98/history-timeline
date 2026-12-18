/**
 * Central app state (Svelte 5 runes). Time is kept as a continuous astronomical value `t`
 * (see util/years.ts) so playback and scrubbing are smooth; `year` is the historical year.
 */
import { datePoint, fromAstro, toAstro, type HistDate, type HistYear } from '../util/years';
import { clampT, T_MAX, T_MIN } from '../timeline/scale';

export type Mode = 'explore' | 'story';
export type MapMode = 'political' | 'terrain' | 'story' | 'markers' | 'people';

export interface CharWindow {
  key: number;
  personId: string;
  x: number;
  y: number;
}

/** A country window: a realm (content/realms/), or failing that a lane territory by its map name. */
export interface CountryWindow {
  key: number;
  realm?: string;
  lane?: string;
  name?: string;
  x: number;
  y: number;
}

export interface Filters {
  types: string[]; // empty = all
  tags: string[]; // entries must have any of these (empty = all)
  hasDocumentary: boolean;
  hasFilm: boolean;
  hasGame: boolean;
  hideFiction: boolean;
  markerWindow: number; // ± years point markers stay visible
}

interface Persisted {
  panelWidth: number;
  panelCollapsed: boolean;
  readingMode: boolean;
  drawerOpen: boolean;
  drawerHeight: number;
  outlinerOpen: boolean;
  collapsedGroups: string[];
  hiddenLanes: string[];
  laneOrder: string[];
  peopleLanes: string[]; // lanes whose People sub-lane is expanded
  speed: number;
  pinnedPeople: string[];
  pinnedEntries: string[];
  filters: Filters;
}

const STORAGE_KEY = 'history-timeline:v1';

const defaults: Persisted = {
  panelWidth: 600,
  panelCollapsed: false,
  readingMode: false,
  drawerOpen: true,
  drawerHeight: 240,
  outlinerOpen: true,
  collapsedGroups: [],
  hiddenLanes: [],
  laneOrder: [],
  peopleLanes: [],
  speed: 2,
  pinnedPeople: [],
  pinnedEntries: [],
  filters: {
    types: [],
    tags: [],
    hasDocumentary: false,
    hasFilm: false,
    hasGame: false,
    hideFiction: false,
    markerWindow: 5,
  },
};

function load(): Persisted {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaults);
    const p = JSON.parse(raw) as Partial<Persisted>;
    return { ...structuredClone(defaults), ...p, filters: { ...defaults.filters, ...(p.filters ?? {}) } };
  } catch {
    return structuredClone(defaults);
  }
}

const saved = load();

class AppState {
  /** Continuous astronomical time. */
  t = $state(toAstro(-753) + 0.5);
  /** The dated event the time was last set to (shows as "21 April 753 BC"); cleared when time moves. */
  anchor = $state<HistDate | null>(null);
  playing = $state(false);
  speed = $state(saved.speed);

  mode = $state<Mode>('explore');
  mapMode = $state<MapMode>('political');

  // Reading panel with its own back/forward history.
  entryId = $state<string | null>(null);
  panelHistory = $state<string[]>([]);
  panelIndex = $state(-1);
  panelWidth = $state(saved.panelWidth);
  panelCollapsed = $state(saved.panelCollapsed);
  readingMode = $state(saved.readingMode);
  /** Section to scroll to after the entry renders. */
  pendingSection = $state<string | null>(null);
  /** Where each panel-history slot was left, so Back/Forward return to the same place (parallel to panelHistory). */
  private panelScroll: number[] = [];
  /** Scroll position to restore after the entry renders (set by Back/Forward). */
  panelRestore: number | null = null;
  /** Bumped on every Back/Forward, so the panel re-places itself even when the entry id is unchanged. */
  panelNav = $state(0);
  /** Reads the panel's current scroll position; registered by the reading panel (null when it is not shown). */
  readPanelScroll: (() => number | null) | null = null;

  // Story mode.
  storyId = $state<string | null>(null);
  chapter = $state(0);
  returnStack = $state<{ storyId: string; chapter: number }[]>([]);
  storyEventOpen = $state(false);

  // Floating windows and overlays.
  windows = $state<CharWindow[]>([]);
  countries = $state<CountryWindow[]>([]);
  searchOpen = $state(false);
  helpOpen = $state(false);
  peopleOpen = $state(false);
  /** Preset for the People browser (e.g. from a "+N more" chip). */
  peopleQuery = $state<{ lane?: string; from?: number; to?: number } | null>(null);
  /** Lane preselected in the Offices view. */
  officesLane = $state<string | null>(null);
  officesOpen = $state(false);
  coverageOpen = $state(false);
  /** The story book (choose a story by region or period). */
  storyBookOpen = $state(false);
  filtersOpen = $state(false);
  markerCard = $state<string | null>(null);

  // Layout.
  drawerOpen = $state(saved.drawerOpen);
  drawerHeight = $state(saved.drawerHeight);
  outlinerOpen = $state(saved.outlinerOpen);
  collapsedGroups = $state<string[]>(saved.collapsedGroups);
  hiddenLanes = $state<string[]>(saved.hiddenLanes);
  /** Lane ids in the reader's preferred order (lanes not listed keep their default order). */
  laneOrder = $state<string[]>(saved.laneOrder);
  peopleLanes = $state<string[]>(saved.peopleLanes);

  pinnedPeople = $state<string[]>(saved.pinnedPeople);
  pinnedEntries = $state<string[]>(saved.pinnedEntries);
  filters = $state<Filters>(saved.filters);

  /** Visible window of the timeline in scale units (see timeline/scale.ts); set by the strip. */
  viewU0 = $state(0);
  viewU1 = $state(1);

  /** True once the URL hash present at startup has been applied (routing writes only after that). */
  routeReady = $state(false);

  /** Map fly-to requests; the map watches this. */
  flyTo = $state<{ center: [number, number]; zoom: number; seq: number } | null>(null);
  /** A place shown on the map with a pin (from a place link); cleared by clicking the map. */
  placePin = $state<string | null>(null);

  get year(): HistYear {
    return fromAstro(this.t);
  }

  setYear(y: HistYear): void {
    this.setT(toAstro(y) + 0.5);
  }

  setT(t: number): void {
    this.t = clampT(t);
    this.anchor = null;
  }

  /** Jump to a date; a date with a month (and day) is kept as the anchor for the date readout. */
  setDate(d: HistDate): void {
    this.t = clampT(datePoint(d));
    this.anchor = d.month !== undefined ? { year: d.year, month: d.month, day: d.day } : null;
  }

  stepYears(n: number): void {
    this.setT(Math.floor(this.t) + 0.5 + n);
  }

  openEntry(id: string, opts: { keepHistory?: boolean; section?: string } = {}): void {
    if (this.entryId === id && !opts.section) {
      this.panelCollapsed = false;
      return;
    }
    if (!opts.keepHistory) {
      this.rememberPanelScroll();
      const h = this.panelHistory.slice(0, this.panelIndex + 1);
      const sc = this.panelScroll.slice(0, this.panelIndex + 1);
      h.push(id);
      sc.push(0);
      this.panelHistory = h.slice(-100);
      this.panelScroll = sc.slice(-100);
      this.panelIndex = this.panelHistory.length - 1;
    }
    this.entryId = id;
    this.pendingSection = opts.section ?? null;
    this.panelRestore = null;
    this.panelCollapsed = false;
  }

  /** Save where the reader is in the current history slot before leaving it. */
  private rememberPanelScroll(): void {
    const y = this.readPanelScroll?.();
    if (this.panelIndex >= 0 && y != null) this.panelScroll[this.panelIndex] = y;
  }

  /** Go to a slot of the panel history, back where it was left. */
  goToPanelIndex(i: number): void {
    if (i < 0 || i >= this.panelHistory.length || i === this.panelIndex) return;
    this.rememberPanelScroll();
    this.panelIndex = i;
    this.entryId = this.panelHistory[i]!;
    this.pendingSection = null;
    this.panelRestore = this.panelScroll[i] ?? 0;
    this.panelCollapsed = false;
    this.panelNav++;
  }

  panelBack(): void {
    this.goToPanelIndex(this.panelIndex - 1);
  }

  panelForward(): void {
    this.goToPanelIndex(this.panelIndex + 1);
  }

  private nextKey = 1;

  openPerson(personId: string, near?: { x: number; y: number }): void {
    const existing = this.windows.find((w) => w.personId === personId);
    if (existing) {
      // Bring to front.
      this.windows = [...this.windows.filter((w) => w !== existing), existing];
      return;
    }
    const n = this.windows.length;
    const x = near ? Math.min(near.x + 24, window.innerWidth - 460) : window.innerWidth / 2 - 210 + n * 28;
    const y = near ? Math.min(Math.max(near.y - 40, 60), window.innerHeight - 560) : 90 + n * 28;
    this.windows = [...this.windows, { key: this.nextKey++, personId, x: Math.max(10, x), y: Math.max(60, y) }];
  }

  /** Open (or bring to front) the country window of a realm or lane territory. Never moves the time. */
  openCountry(target: { realm?: string; lane?: string; name?: string }, near?: { x: number; y: number }): void {
    const same = (w: CountryWindow) => (target.realm ? w.realm === target.realm : !w.realm && w.lane === target.lane && w.name === target.name);
    const existing = this.countries.find(same);
    if (existing) {
      this.countries = [...this.countries.filter((w) => w !== existing), existing];
      return;
    }
    const n = this.countries.length;
    const x = near ? Math.min(near.x + 24, window.innerWidth - 440) : window.innerWidth / 2 - 200 + n * 28;
    const y = near ? Math.min(Math.max(near.y - 60, 60), window.innerHeight - 520) : 90 + n * 28;
    this.countries = [...this.countries, { key: this.nextKey++, ...target, x: Math.max(10, x), y: Math.max(60, y) }];
  }

  closeCountry(key: number): void {
    this.countries = this.countries.filter((w) => w.key !== key);
  }

  focusCountry(key: number): void {
    const w = this.countries.find((x) => x.key === key);
    if (w && this.countries[this.countries.length - 1] !== w) this.countries = [...this.countries.filter((x) => x !== w), w];
  }

  closeWindow(key: number): void {
    this.windows = this.windows.filter((w) => w.key !== key);
  }

  focusWindow(key: number): void {
    const w = this.windows.find((x) => x.key === key);
    if (w && this.windows[this.windows.length - 1] !== w) this.windows = [...this.windows.filter((x) => x !== w), w];
  }

  /** Esc: close the topmost thing. Returns false if nothing was open. */
  closeTopmost(): boolean {
    if (this.searchOpen) return !(this.searchOpen = false);
    if (this.helpOpen) return !(this.helpOpen = false);
    if (this.storyBookOpen) return !(this.storyBookOpen = false);
    if (this.storyEventOpen) return !(this.storyEventOpen = false);
    if (this.markerCard) return !(this.markerCard = null);
    if (this.windows.length) {
      this.windows = this.windows.slice(0, -1);
      return true;
    }
    if (this.countries.length) {
      this.countries = this.countries.slice(0, -1);
      return true;
    }
    if (this.filtersOpen) return !(this.filtersOpen = false);
    if (this.officesOpen) return !(this.officesOpen = false);
    if (this.coverageOpen) return !(this.coverageOpen = false);
    if (this.peopleOpen) return !(this.peopleOpen = false);
    if (this.readingMode) return !(this.readingMode = false);
    return false;
  }

  togglePinPerson(id: string): void {
    this.pinnedPeople = this.pinnedPeople.includes(id)
      ? this.pinnedPeople.filter((x) => x !== id)
      : [...this.pinnedPeople, id];
  }

  togglePinEntry(id: string): void {
    this.pinnedEntries = this.pinnedEntries.includes(id)
      ? this.pinnedEntries.filter((x) => x !== id)
      : [...this.pinnedEntries, id];
  }

  requestFlyTo(center: [number, number], zoom: number): void {
    this.flyTo = { center, zoom, seq: (this.flyTo?.seq ?? 0) + 1 };
  }

  persist(): void {
    const p: Persisted = {
      panelWidth: this.panelWidth,
      panelCollapsed: this.panelCollapsed,
      readingMode: this.readingMode,
      drawerOpen: this.drawerOpen,
      drawerHeight: this.drawerHeight,
      outlinerOpen: this.outlinerOpen,
      collapsedGroups: this.collapsedGroups,
      hiddenLanes: this.hiddenLanes,
      laneOrder: this.laneOrder,
      peopleLanes: this.peopleLanes,
      speed: this.speed,
      pinnedPeople: this.pinnedPeople,
      pinnedEntries: this.pinnedEntries,
      filters: this.filters,
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
    } catch {
      /* storage full or disabled: layout just isn't remembered */
    }
  }
}

export const app = new AppState();

/** Playback rates in timeline units per second for speeds 1–5 (see DECISIONS.md). */
export const SPEED_RATES = [1, 5, 20, 50, 200] as const;

export { T_MIN, T_MAX };
