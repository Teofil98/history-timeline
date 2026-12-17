import fs from 'node:fs';
import path from 'node:path';
import matter from 'gray-matter';
import YAML from 'yaml';
import { CONTENT, GEO, rel } from './paths';
import { walk } from './fsutil';
import type {
  CatalogItem,
  EntryFM,
  GlossaryTerm,
  Place,
  LanesFile,
  Marker,
  OfficesFile,
  PersonFM,
  Realm,
  RelationsFile,
  Story,
  VocabItem,
} from './types';

export interface Issue {
  level: 'error' | 'warning';
  file: string;
  message: string;
}

export interface Loaded<T> {
  file: string; // repo-relative
  data: T;
  body?: string; // Markdown body, for .md files
}

export interface SnapshotHide {
  snapshot: number;
  name: string;
  /** Hide only while the polygon's lane does not exist (see src/map/laneYears.ts). */
  outsideLane?: boolean;
  reason: string;
}

export interface Keyframe {
  file: string;
  lane: string;
  year: number;
  /** Year from which the keyframe stops applying (snapshot borders show again). */
  until?: number;
  data: unknown;
}

export interface Corpus {
  lanes: Loaded<LanesFile> | null;
  tags: Loaded<VocabItem[]> | null;
  roles: Loaded<VocabItem[]> | null;
  glossary: Loaded<GlossaryTerm[]> | null;
  offices: Loaded<OfficesFile>[];
  entries: Loaded<EntryFM>[];
  people: Loaded<PersonFM>[];
  peopleIndexFiles: Loaded<{ records: PersonFM[] }>[];
  references: Loaded<CatalogItem>[];
  fiction: Loaded<CatalogItem>[];
  markers: Loaded<Marker>[];
  placeFiles: Loaded<Place[]>[];
  places: Loaded<Place>[];
  markerFiles: Loaded<Marker[]>[];
  stories: Loaded<Story>[];
  realmFiles: Loaded<Realm[]>[];
  realms: Loaded<Realm>[];
  relationFiles: Loaded<RelationsFile>[];
  keyframes: Keyframe[];
  laneMapping: Loaded<Record<string, string[]>> | null;
  /** Snapshot polygons left off the map (geo/snapshot-hide.yaml). */
  snapshotHide: Loaded<SnapshotHide[]> | null;
  basemapNames: Set<string> | null;
  issues: Issue[];
}

// YAML 1.2 core schema: no implicit dates, "no"/"yes" stay strings.
const parseYaml = (s: string): unknown => YAML.parse(s, { schema: 'core', uniqueKeys: true });

function readYaml<T>(file: string, issues: Issue[]): Loaded<T> | null {
  try {
    return { file: rel(file), data: parseYaml(fs.readFileSync(file, 'utf8')) as T };
  } catch (e) {
    issues.push({
      level: 'error',
      file: rel(file),
      message: `YAML parse error: ${(e as Error).message}`,
    });
    return null;
  }
}

function readMarkdown<T>(file: string, issues: Issue[]): Loaded<T> | null {
  try {
    const src = fs.readFileSync(file, 'utf8');
    const parsed = matter(src, { engines: { yaml: (s: string) => parseYaml(s) as object } });
    if (!parsed.matter) {
      issues.push({ level: 'error', file: rel(file), message: 'Missing YAML frontmatter.' });
      return null;
    }
    return { file: rel(file), data: parsed.data as T, body: parsed.content };
  } catch (e) {
    issues.push({
      level: 'error',
      file: rel(file),
      message: `Frontmatter parse error: ${(e as Error).message}`,
    });
    return null;
  }
}

const isYaml = (p: string) => /\.ya?ml$/i.test(p);
const isMd = (p: string) => /\.md$/i.test(p);

export function loadCorpus(contentDir = CONTENT, geoDir = GEO): Corpus {
  const issues: Issue[] = [];
  const opt = <T>(name: string) => {
    const f = path.join(contentDir, name);
    if (!fs.existsSync(f)) {
      issues.push({ level: 'error', file: rel(f), message: 'Required file is missing.' });
      return null;
    }
    return readYaml<T>(f, issues);
  };

  const corpus: Corpus = {
    lanes: opt<LanesFile>('lanes.yaml'),
    tags: opt<VocabItem[]>('tags.yaml'),
    roles: opt<VocabItem[]>('roles.yaml'),
    glossary: fs.existsSync(path.join(contentDir, 'glossary.yaml'))
      ? readYaml<GlossaryTerm[]>(path.join(contentDir, 'glossary.yaml'), issues)
      : null,
    offices: [],
    entries: [],
    people: [],
    peopleIndexFiles: [],
    references: [],
    fiction: [],
    markers: [],
    placeFiles: [],
    places: [],
    markerFiles: [],
    stories: [],
    realmFiles: [],
    realms: [],
    relationFiles: [],
    keyframes: [],
    laneMapping: null,
    snapshotHide: null,
    basemapNames: null,
    issues,
  };
  const push = <T>(arr: Loaded<T>[], v: Loaded<T> | null) => v && arr.push(v);

  for (const f of walk(path.join(contentDir, 'offices'), isYaml))
    push(corpus.offices, readYaml(f, issues));
  for (const f of walk(path.join(contentDir, 'entries'), isMd))
    push(corpus.entries, readMarkdown(f, issues));

  for (const f of walk(path.join(contentDir, 'people'))) {
    if (isMd(f)) push(corpus.people, readMarkdown<PersonFM>(f, issues));
    else if (isYaml(f) && path.basename(f).startsWith('index-')) {
      const idx = readYaml<{ records: PersonFM[] }>(f, issues);
      if (!idx) continue;
      corpus.peopleIndexFiles.push(idx);
      const records = Array.isArray(idx.data?.records) ? idx.data.records : [];
      records.forEach((r, i) => corpus.people.push({ file: `${idx.file}#${i}`, data: r }));
    } else if (isYaml(f)) {
      issues.push({
        level: 'error',
        file: rel(f),
        message: 'YAML files in people/ must be named index-*.yaml (Tier D).',
      });
    }
  }

  for (const f of walk(path.join(contentDir, 'references'), isYaml))
    push(corpus.references, readYaml(f, issues));
  for (const f of walk(path.join(contentDir, 'fiction'), isYaml))
    push(corpus.fiction, readYaml(f, issues));

  for (const f of walk(path.join(contentDir, 'markers'), isYaml)) {
    const mf = readYaml<Marker[]>(f, issues);
    if (!mf) continue;
    corpus.markerFiles.push(mf);
    if (Array.isArray(mf.data))
      mf.data.forEach((m, i) => corpus.markers.push({ file: `${mf.file}#${i}`, data: m }));
  }

  for (const f of walk(path.join(contentDir, 'places'), isYaml)) {
    const pf = readYaml<Place[]>(f, issues);
    if (!pf) continue;
    corpus.placeFiles.push(pf);
    if (Array.isArray(pf.data))
      pf.data.forEach((p, i) => corpus.places.push({ file: `${pf.file}#${i}`, data: p }));
  }

  for (const f of walk(path.join(contentDir, 'stories'), isYaml))
    push(corpus.stories, readYaml(f, issues));

  for (const f of walk(path.join(contentDir, 'realms'), isYaml)) {
    const rf = readYaml<Realm[]>(f, issues);
    if (!rf) continue;
    corpus.realmFiles.push(rf);
    if (Array.isArray(rf.data))
      rf.data.forEach((r, i) => corpus.realms.push({ file: `${rf.file}#${i}`, data: r }));
  }
  for (const f of walk(path.join(contentDir, 'relations'), isYaml))
    push(corpus.relationFiles, readYaml(f, issues));

  for (const f of walk(path.join(geoDir, 'keyframes'), (p) => p.endsWith('.geojson'))) {
    const lane = path.basename(path.dirname(f));
    const m = /^(-?\d+)\.geojson$/.exec(path.basename(f));
    if (!m) {
      issues.push({
        level: 'error',
        file: rel(f),
        message: 'Keyframe files must be named <year>.geojson, e.g. -753.geojson or 117.geojson.',
      });
      continue;
    }
    try {
      const json = JSON.parse(fs.readFileSync(f, 'utf8')) as { until?: unknown };
      corpus.keyframes.push({
        file: rel(f),
        lane,
        year: Number(m[1]),
        until: typeof json.until === 'number' ? json.until : undefined,
        data: json,
      });
    } catch (e) {
      issues.push({
        level: 'error',
        file: rel(f),
        message: `GeoJSON parse error: ${(e as Error).message}`,
      });
    }
  }

  const lm = path.join(geoDir, 'lane-mapping.yaml');
  if (fs.existsSync(lm)) corpus.laneMapping = readYaml<Record<string, string[]>>(lm, issues);
  const sh = path.join(geoDir, 'snapshot-hide.yaml');
  if (fs.existsSync(sh)) corpus.snapshotHide = readYaml<SnapshotHide[]>(sh, issues);
  const names = path.join(geoDir, 'historical-basemaps', 'names.txt');
  if (fs.existsSync(names))
    corpus.basemapNames = new Set(fs.readFileSync(names, 'utf8').split(/\r?\n/).filter(Boolean));

  return corpus;
}
