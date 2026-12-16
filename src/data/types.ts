/* Shapes of the build output in public/data (see scripts/build-content.ts). */
import type { HistDate } from '../util/years';

import type { Completeness, DepthRange } from '../util/depth';
export type { Completeness, DepthRange, Slice } from '../util/depth';

export interface Cite {
  ref: string;
  passage?: string;
  episode?: string;
  note?: string;
}

export interface LaneGroup {
  id: string;
  name: string;
  order: number;
}

export interface Lane {
  id: string;
  name: string;
  group: string;
  color: string;
  order: number;
  start: HistDate;
  end?: HistDate;
  overviewEntry?: string;
  successors?: string[];
  stub?: boolean;
  /** Year ranges written at full/partial/brief depth; the rest is planned (util/depth.ts). */
  depth?: DepthRange[];
  /** Overall completeness, derived from `depth` by the build. */
  completeness: Completeness;
  completenessNote?: string;
}

export interface Crossover {
  lane: string;
  entry: string;
  year: number;
  label: string;
}

export interface EntryIndex {
  id: string;
  lane: string;
  type: string;
  subtype?: string;
  title: string;
  altNames: string[];
  start: HistDate;
  end?: HistDate;
  born?: HistDate;
  died?: HistDate;
  parent?: string;
  person?: string;
  /** For rulers: the realm ruled (content/realms/). */
  realm?: string;
  importance: number;
  tags: string[];
  summary?: string;
  completeness: Completeness;
  completenessNote?: string;
  confidence: string;
  mapView?: { center: [number, number]; zoom: number };
  keyframe?: number;
  markers: string[];
  links: {
    predecessor?: string;
    successor?: string;
    related?: string[];
    crossovers?: Crossover[];
  };
  hasDocumentary: boolean;
  hasVideo: boolean;
  hasNovel: boolean;
  hasFilm: boolean;
  hasGame: boolean;
}

export interface Section {
  id: string;
  title: string;
  html: string;
}

export interface EntryFull extends EntryIndex {
  sections: Section[];
  people: string[];
  references?: Cite[];
  fiction?: Cite[];
  wordCount: number;
}

export interface OfficeHolding {
  office: string;
  lane: string;
  start: number;
  end?: number;
  approx?: boolean;
  province?: string;
  colleague?: string;
  suffect?: boolean;
  iteration?: number;
  note?: string;
}

export interface PersonImage {
  file: string;
  kind: string;
  caption: string;
  source: string;
  author: string;
  license: string;
}

export interface Person {
  id: string;
  lane: string;
  tier: 'A' | 'B' | 'C' | 'D';
  importance: number;
  entry?: string;
  name: string;
  displayName?: string;
  disambiguation?: string;
  nameParts?: Record<string, string>;
  altNames?: string[];
  born?: HistDate;
  died?: HistDate;
  floruit?: { start: number; end: number };
  gender: 'male' | 'female' | 'unknown';
  roles: string[];
  offices?: OfficeHolding[];
  reigns?: { realm: string; title?: string; start: HistDate; end?: HistDate }[];
  family?: {
    father?: string;
    mother?: string;
    spouses?: string[];
    children?: string[];
    siblings?: string[];
    adoptiveFather?: string;
    adoptedChildren?: string[];
  };
  epithet?: string | null;
  house?: string;
  relations?: { type: string; person: string; note?: string }[];
  deeds?: { label: string; entry?: string }[];
  places?: { born?: string; died?: string; bornAt?: [number, number]; diedAt?: [number, number]; governed?: string[]; battles?: string[] };
  image?: PersonImage;
  silhouette?: { culture?: string; period?: string; role?: string };
  summary?: string;
  tags?: string[];
  completeness?: Completeness;
  confidence: string;
  hasBody: boolean;
  appearsIn: string[];
}

export interface PersonBody {
  sections: Section[];
  references: Cite[];
  fiction: Cite[];
}

export interface CatalogItem {
  id: string;
  kind: string;
  title: string;
  year: number;
  endYear?: number;
  link?: string;
  note: string;
  category?: 'ancient' | 'scholarly' | 'popular' | 'research' | 'review';
  authors?: string[];
  journal?: string;
  doi?: string;
  openAccess?: boolean;
  edition?: string;
  translator?: string | null;
  freeOnline?: string | null;
  format?: string;
  docudrama?: boolean;
  broadcaster?: string;
  presenter?: string;
  director?: string;
  creator?: string;
  network?: string;
  runtime?: string;
  whereToWatch?: string;
  length?: string;
  url?: string;
  embed?: boolean;
  academic?: boolean;
  seasons?: number;
  developer?: string;
  publisher?: string;
  platforms?: string[];
  accuracy?: string;
  accuracyNote?: string;
  content?: { rating?: string; pornographic: boolean; checkedWith: string };
  periodCovered?: { start: number; end: number };
  series?: string;
}

export interface Marker {
  id: string;
  type: 'battle' | 'siege' | 'city' | 'route' | 'monument' | 'site';
  title: string;
  lane?: string;
  date?: HistDate;
  start?: HistDate;
  end?: HistDate;
  location?: { lon: number; lat: number; confidence: string; pleiades?: string; note?: string };
  waypoints?: { coord: [number, number]; date?: HistDate; label?: string }[];
  sides?: string[];
  commanders?: Record<string, string[]>;
  strength?: Record<string, string>;
  outcome?: string;
  duration?: string;
  capitalOf?: { lane: string; start: number; end?: number }[];
  entry?: string;
  source: string;
  tags: string[];
}

export interface Story {
  id: string;
  title: string;
  lane: string;
  chapters: { entry: string; bridge?: string; year?: number }[];
  endings?: { successors?: string[] };
}

export interface VocabItem {
  id: string;
  label: string;
  description: string;
}

export interface Office {
  id: string;
  name: string;
  description: string;
  period?: { start: number; end: number };
  holdersPerYear?: number;
  listed?: boolean;
  completeness: Completeness;
  completenessNote?: string;
}

export interface Place {
  id: string;
  name: string;
  altNames?: string[];
  kind: string;
  lane?: string;
  location?: { lon: number; lat: number; confidence: string };
  zoom?: number;
  pleiades?: string;
  description: string;
  /** Description rendered to HTML by the build. */
  html?: string;
  marker?: string;
  entry?: string;
  source: string;
}

export interface GlossaryTerm {
  id: string;
  term: string;
  language?: string;
  definition: string;
  /** Definition rendered to HTML by the build. */
  html?: string;
  entry?: string;
}

export interface Manifest {
  builtAt: string;
  contentHash: string;
  counts: Record<string, number>;
}
