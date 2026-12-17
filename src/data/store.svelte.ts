/** Loads the build output and answers queries about it. Lane bodies are fetched lazily. */
import type { KeyframeRef } from '../map/keyframes';
import { realmExistsAt, type Coverage, type Realm, type Relation } from './realms';
import { loadJson } from './load';
import type {
  CatalogItem,
  EntryFull,
  EntryIndex,
  GlossaryTerm,
  Place,
  Lane,
  Slice,
  LaneGroup,
  Manifest,
  Marker,
  Office,
  Person,
  PersonBody,
  Story,
  VocabItem,
} from './types';
import { dateToT, toAstro, type HistDate } from '../util/years';

/** A realm's leader at some moment, from a ruler entry or a person's reigns. */
export interface Leader {
  title: string;
  role?: string;
  start: HistDate;
  end?: HistDate;
  entry?: string;
  person?: string;
  importance: number;
}

export interface ReliefIndex {
  tile: number;
  base: number;
  levels: { level: number; width: number; height: number; cols: number; rows: number; tiles: string[] }[];
}

export interface BasemapIndex {
  years: { year: number; file: string; names: string[] }[];
}

/** Astronomical [start, end) span of a dated item; point events last one year. */
export function spanOf(item: { start?: HistDate; end?: HistDate; date?: HistDate }): [number, number] {
  const s = item.start ?? item.date;
  if (!s) return [Number.NaN, Number.NaN];
  return [dateToT(s, 'start'), dateToT(item.end ?? s, 'end')];
}

export function personSpan(p: Person): [number, number] | null {
  const b = p.born?.year ?? p.floruit?.start;
  const d = p.died?.year ?? p.floruit?.end;
  if (b === undefined && d === undefined) {
    const offs = p.offices ?? [];
    if (!offs.length) return null;
    const s = Math.min(...offs.map((o) => toAstro(o.start)));
    const e = Math.max(...offs.map((o) => toAstro(o.end ?? o.start)));
    return [s - 10, e + 10];
  }
  const s = b !== undefined ? toAstro(b) : toAstro(d!) - 50;
  const e = d !== undefined ? toAstro(d) + 1 : s + 50;
  return [s, e];
}

export function personName(p: Person | undefined): string {
  return p ? (p.displayName ?? p.name) : 'Unknown';
}

class DataStore {
  ready = $state(false);
  error = $state<string | null>(null);

  manifest: Manifest | null = null;
  groups: LaneGroup[] = [];
  lanes: Lane[] = [];
  /** Time slices in order (content/lanes.yaml). */
  slices: Slice[] = [];
  laneById = new Map<string, Lane>();
  entries: EntryIndex[] = [];
  entryById = new Map<string, EntryIndex>();
  entriesByLane = new Map<string, EntryIndex[]>();
  childrenOf = new Map<string, EntryIndex[]>();
  people: Person[] = [];
  personById = new Map<string, Person>();
  references = new Map<string, CatalogItem>();
  fiction = new Map<string, CatalogItem>();
  markers: Marker[] = [];
  markerById = new Map<string, Marker>();
  markerEntries = new Map<string, string[]>(); // marker id → entries listing it
  stories: Story[] = [];
  storyById = new Map<string, Story>();
  storyByLane = new Map<string, Story>();
  keyframes: KeyframeRef[] = [];
  realms: Realm[] = [];
  realmById = new Map<string, Realm>();
  relations: Relation[] = [];
  relationCovers: Coverage[] = [];
  offices = new Map<string, Office[]>(); // lane → offices
  tags: VocabItem[] = [];
  tagById = new Map<string, VocabItem>();
  roles: VocabItem[] = [];
  roleById = new Map<string, VocabItem>();
  glossary = new Map<string, GlossaryTerm>();
  places: Place[] = [];
  placeById = new Map<string, Place>();
  relief: ReliefIndex | null = null;
  basemaps: BasemapIndex | null = null;
  laneOfPolygon = new Map<string, string>();
  /** Polygon names of each lane, main state first (order of geo/lane-mapping.yaml). */
  polygonsOfLane = new Map<string, string[]>();
  /** Snapshot polygons left off the map, as `<snapshot year>|<name>` (geo/snapshot-hide.yaml). */
  hiddenPolygons = new Set<string>();
  /** Snapshot polygons left off the map only outside their lane's years (`outsideLane: true`). */
  hiddenOutsideLane = new Set<string>();

  private laneBodies = new Map<string, Promise<Map<string, EntryFull>>>();
  private peopleBodies = new Map<string, Promise<Record<string, PersonBody>>>();

  async init(): Promise<void> {
    try {
      const [manifest, lanes, entries, people, refs, fic, markers, stories, keyframes, offices, tags, roles, glossary, places] =
        await Promise.all([
          loadJson<Manifest>('manifest.json'),
          loadJson<{ groups: LaneGroup[]; lanes: Lane[]; slices: Slice[] }>('lanes.json'),
          loadJson<EntryIndex[]>('entries-index.json'),
          loadJson<Person[]>('people-index.json'),
          loadJson<CatalogItem[]>('references.json'),
          loadJson<CatalogItem[]>('fiction.json'),
          loadJson<Marker[]>('markers.json'),
          loadJson<Story[]>('stories.json'),
          loadJson<KeyframeRef[]>('keyframes-index.json'),
          loadJson<{ lane: string; offices: Office[] }[]>('offices.json'),
          loadJson<VocabItem[]>('tags.json'),
          loadJson<VocabItem[]>('roles.json'),
          loadJson<GlossaryTerm[]>('glossary.json'),
          loadJson<Place[]>('places.json').catch(() => [] as Place[]),
        ]);
      this.manifest = manifest;
      this.groups = [...lanes.groups].sort((a, b) => a.order - b.order);
      this.lanes = [...lanes.lanes].sort((a, b) => a.order - b.order);
      for (const l of this.lanes) this.laneById.set(l.id, l);
      this.slices = lanes.slices ?? [];

      this.entries = entries;
      for (const e of entries) {
        this.entryById.set(e.id, e);
        const list = this.entriesByLane.get(e.lane) ?? [];
        list.push(e);
        this.entriesByLane.set(e.lane, list);
        if (e.parent) {
          const c = this.childrenOf.get(e.parent) ?? [];
          c.push(e);
          this.childrenOf.set(e.parent, c);
        }
        for (const m of e.markers) this.markerEntries.set(m, [...(this.markerEntries.get(m) ?? []), e.id]);
      }
      for (const list of this.entriesByLane.values()) list.sort((a, b) => spanOf(a)[0] - spanOf(b)[0]);

      this.people = people;
      for (const p of people) this.personById.set(p.id, p);
      for (const r of refs) this.references.set(r.id, r);
      for (const f of fic) this.fiction.set(f.id, f);
      this.markers = markers;
      for (const m of markers) this.markerById.set(m.id, m);
      this.stories = stories;
      for (const s of stories) {
        this.storyById.set(s.id, s);
        if (!this.storyByLane.has(s.lane)) this.storyByLane.set(s.lane, s);
      }
      this.keyframes = keyframes.sort((a, b) => toAstro(a.year) - toAstro(b.year));
      for (const o of offices) this.offices.set(o.lane, o.offices);
      this.tags = tags;
      for (const t of tags) this.tagById.set(t.id, t);
      this.roles = roles;
      for (const r of roles) this.roleById.set(r.id, r);
      for (const g of glossary) this.glossary.set(g.id, g);
      this.places = places;
      for (const p of places) this.placeById.set(p.id, p);

      // Map data indexes (optional: the app works without them).
      const [realms, rels] = await Promise.all([
        loadJson<Realm[]>('realms.json').catch(() => [] as Realm[]),
        loadJson<{ covers: Coverage[]; relations: Relation[] }>('relations.json').catch(() => ({ covers: [], relations: [] })),
      ]);
      this.realms = realms;
      for (const r of realms) this.realmById.set(r.id, r);
      this.relations = rels.relations;
      this.relationCovers = rels.covers;

      const [relief, basemaps, mapping, hidden] = await Promise.all([
        loadJson<ReliefIndex>('geo/relief/index.json').catch(() => null),
        loadJson<BasemapIndex>('geo/historical-basemaps/index.json').catch(() => null),
        loadJson<Record<string, string[]>>('geo/lane-mapping.json').catch(() => ({})),
        loadJson<{ snapshot: number; name: string; outsideLane?: boolean }[]>('geo/snapshot-hide.json').catch(() => []),
      ]);
      for (const h of hidden) (h.outsideLane ? this.hiddenOutsideLane : this.hiddenPolygons).add(`${h.snapshot}|${h.name}`);
      this.relief = relief;
      this.basemaps = basemaps;
      for (const [lane, names] of Object.entries(mapping)) {
        this.polygonsOfLane.set(lane, names);
        for (const n of names) this.laneOfPolygon.set(n, lane);
      }

      this.ready = true;
    } catch (e) {
      this.error = (e as Error).message;
    }
  }

  async entry(id: string): Promise<EntryFull | null> {
    const idx = this.entryById.get(id);
    if (!idx) return null;
    let p = this.laneBodies.get(idx.lane);
    if (!p) {
      p = loadJson<EntryFull[]>(`entries/${idx.lane}.json`).then((list) => new Map(list.map((e) => [e.id, e])));
      this.laneBodies.set(idx.lane, p);
    }
    return (await p).get(id) ?? null;
  }

  async personBody(id: string): Promise<PersonBody | null> {
    const person = this.personById.get(id);
    if (!person) return null;
    let p = this.peopleBodies.get(person.lane);
    if (!p) {
      p = loadJson<Record<string, PersonBody>>(`people/${person.lane}.json`).catch(() => ({}));
      this.peopleBodies.set(person.lane, p);
    }
    return (await p)[id] ?? null;
  }

  /** Entries of a lane whose span contains t. */
  activeIn(lane: string, t: number): EntryIndex[] {
    return (this.entriesByLane.get(lane) ?? []).filter((e) => {
      const [a, b] = spanOf(e);
      return a <= t && t < b;
    });
  }

  /** Rulers (or failing that, the innermost period) of a lane at time t. */
  rulersAt(lane: string, t: number): EntryIndex[] {
    const active = this.activeIn(lane, t);
    const rulers = active.filter((e) => e.type === 'ruler');
    if (rulers.length) return rulers.sort((a, b) => b.importance - a.importance);
    const periods = active.filter((e) => ['period', 'dynasty'].includes(e.type));
    return periods.sort((a, b) => spanOf(a)[1] - spanOf(a)[0] - (spanOf(b)[1] - spanOf(b)[0])).slice(0, 1);
  }

  /**
   * Leaders of a realm at t: ruler entries with this `realm`, and people whose `reigns` name it
   * (a person with a ruler entry is listed once).
   */
  realmRulersAt(realm: Realm, t: number): Leader[] {
    const out: Leader[] = [];
    const seen = new Set<string>();
    for (const e of this.entries) {
      if (e.type !== 'ruler' || e.realm !== realm.id) continue;
      const [a, b] = spanOf(e);
      if (!(a <= t && t < b)) continue;
      out.push({ title: e.title, start: e.start, end: e.end, entry: e.id, person: e.person, importance: e.importance });
      if (e.person) seen.add(e.person);
    }
    for (const p of this.people) {
      if (seen.has(p.id)) continue;
      for (const r of p.reigns ?? []) {
        if (r.realm !== realm.id) continue;
        const [a, b] = spanOf(r);
        if (!(a <= t && t < b)) continue;
        out.push({ title: p.displayName ?? p.name, role: r.title, start: r.start, end: r.end, person: p.id, importance: p.importance });
      }
    }
    return out.sort((a, b) => b.importance - a.importance);
  }

  /** Member realms of a group that exist at t. */
  membersAt(realm: Realm, t: number): Realm[] {
    return (realm.members ?? []).map((id) => this.realmById.get(id)).filter((r): r is Realm => !!r && realmExistsAt(r, t));
  }

  /** Office-holders in a given historical year. */
  holdersIn(lane: string, year: number): { person: Person; office: string; suffect?: boolean }[] {
    const out: { person: Person; office: string; suffect?: boolean }[] = [];
    const t = toAstro(year);
    for (const p of this.people) {
      for (const o of p.offices ?? []) {
        if (o.lane !== lane) continue;
        if (toAstro(o.start) <= t && t <= toAstro(o.end ?? o.start)) out.push({ person: p, office: o.office, suffect: o.suffect });
      }
    }
    return out;
  }

  /** "Meanwhile elsewhere": 3–6 entries from other lanes overlapping the entry's span. */
  meanwhile(entry: EntryIndex, max = 6): EntryIndex[] {
    const [a, b] = spanOf(entry);
    const mid = (a + b) / 2;
    return this.entries
      .filter((e) => e.lane !== entry.lane && e.type !== 'overview' && e.completeness !== 'planned')
      .filter((e) => {
        const [x, y] = spanOf(e);
        return x < b && y > a;
      })
      .map((e) => {
        const [x, y] = spanOf(e);
        const closeness = Math.abs((x + y) / 2 - mid) / Math.max(1, b - a);
        return { e, score: e.importance * 2 - closeness - (e.type === 'period' || e.type === 'dynasty' ? 1 : 0) };
      })
      .sort((p, q) => q.score - p.score)
      .slice(0, max)
      .map((x) => x.e);
  }

  laneColor(lane: string | undefined): string {
    return (lane && this.laneById.get(lane)?.color) || '#8a7f6a';
  }
}

export const data = new DataStore();
