/* Shapes of content after YAML parsing. Schemas in /schemas are the source of truth;
   these types cover the fields the scripts read. */
import type { HistDate } from '../../src/util/years';

export type Completeness = 'full' | 'partial' | 'brief' | 'planned';

export interface Cite {
  ref: string;
  passage?: string;
  episode?: string;
  note?: string;
}

export interface EntryFM {
  id: string;
  lane: string;
  type: string;
  subtype?: string;
  title: string;
  altNames?: string[];
  start: HistDate;
  end?: HistDate;
  born?: HistDate;
  died?: HistDate;
  parent?: string;
  person?: string;
  importance: number;
  tags: string[];
  summary?: string;
  mapView?: { center: [number, number]; zoom: number };
  keyframe?: number;
  markers?: string[];
  links?: {
    predecessor?: string;
    successor?: string;
    related?: string[];
    crossovers?: { lane: string; entry: string; year: number; label: string }[];
  };
  references?: Cite[];
  fiction?: Cite[];
  completeness: Completeness;
  completenessNote?: string;
  confidence: string;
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

export interface PersonFM {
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
  gender: string;
  roles: string[];
  offices?: OfficeHolding[];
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
  places?: { battles?: string[]; [k: string]: unknown };
  image?: { file: string; [k: string]: unknown };
  summary?: string;
  tags?: string[];
  references?: Cite[];
  fiction?: Cite[];
  completeness?: Completeness;
  confidence: string;
  [k: string]: unknown;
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
  completeness: Completeness;
  completenessNote?: string;
}

export interface LanesFile {
  groups: { id: string; name: string; order: number }[];
  lanes: Lane[];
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

export interface OfficesFile {
  lane: string;
  offices: Office[];
}

export interface CatalogItem {
  id: string;
  kind: string;
  title: string;
  year: number;
  category?: string;
  periodCovered?: { start: number; end: number };
  content?: { pornographic: boolean };
  [k: string]: unknown;
}

export interface Marker {
  id: string;
  type: string;
  title: string;
  lane?: string;
  date?: HistDate;
  start?: HistDate;
  end?: HistDate;
  commanders?: Record<string, string[]>;
  capitalOf?: { lane: string; start: number; end?: number }[];
  entry?: string;
  tags: string[];
  [k: string]: unknown;
}

export interface Subchapter {
  title: string;
  date?: HistDate;
  when?: string;
  section?: string;
  find?: string;
  place?: string;
  text?: string;
}

export interface Story {
  id: string;
  title: string;
  lane: string;
  chapters: { entry: string; bridge?: string; year?: number; subchapters?: Subchapter[] }[];
  endings?: { successors?: string[] };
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
  marker?: string;
  entry?: string;
  source: string;
}

export interface GlossaryTerm {
  id: string;
  term: string;
  language?: string;
  definition: string;
  entry?: string;
}
