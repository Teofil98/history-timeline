/*
 * Realms and their relations at a moment in time, for the country window (pure functions, tested in
 * tests/realms.test.ts). Time t is astronomical (see util/years.ts); a relation or realm with an
 * end year E lasts until the end of E.
 */
import { toAstro, type HistDate } from '../util/years';
import type { Cite } from './types';

export interface Realm {
  id: string;
  name: string;
  altNames?: string[];
  lane?: string;
  kind:
    'city-state' | 'kingdom' | 'empire' | 'republic' | 'league' | 'people' | 'group' | 'culture';
  start: HistDate;
  end?: HistDate;
  summary: string;
  members?: string[];
  capitals?: { marker: string; start: number; end?: number }[];
  mapNames?: string[];
  leaderOffices?: string[];
  entry?: string;
  confidence?: string;
}

export type RelationType = 'war' | 'alliance' | 'subject' | 'treaty' | 'marriage' | 'trade';

export interface Relation {
  id: string;
  type: RelationType;
  parties: string[];
  start: HistDate;
  end: HistDate;
  title: string;
  summary: string;
  people?: string[];
  entry?: string;
  confidence: string;
  references: Cite[];
}

export interface Coverage {
  lane: string;
  from: number;
  to: number;
}

/** [start, end) in astronomical years; an open end runs on forever. */
export function spanOfDates(start: HistDate, end?: HistDate): [number, number] {
  return [toAstro(start.year), end ? toAstro(end.year) + 1 : Infinity];
}

export function realmExistsAt(r: Realm, t: number): boolean {
  const [a, b] = spanOfDates(r.start, r.end);
  return a <= t && t < b;
}

/**
 * The realm a clicked map feature stands for: the feature's own `realm` (hand-made keyframes),
 * else a realm existing at t that lists the polygon's name among its mapNames (snapshots),
 * preferring one of the feature's lane.
 */
export function realmForFeature(
  realms: Realm[],
  f: { realm?: string; name?: string; lane?: string },
  t: number,
): Realm | null {
  if (f.realm) return realms.find((r) => r.id === f.realm) ?? null;
  if (!f.name) return null;
  const hits = realms.filter((r) => r.mapNames?.includes(f.name!) && realmExistsAt(r, t));
  return hits.find((r) => r.lane === f.lane) ?? hits[0] ?? null;
}

export function relationActive(r: Relation, t: number): boolean {
  const [a, b] = spanOfDates(r.start, r.end);
  return a <= t && t < b;
}

/** Ended within the last `years` years before t. */
export function relationRecent(r: Relation, t: number, years: number): boolean {
  const [, b] = spanOfDates(r.start, r.end);
  return b <= t && t < b + years;
}

export interface RelationLine {
  relation: Relation;
  /** The other realms in the relation: for a war, the enemies. */
  others: string[];
  /** For a war of more than two parties, the realms on this realm's side. */
  with: string[];
  /** How the relation reads from this realm's side. */
  label: string;
  group: RelationGroup;
  active: boolean;
}

export type RelationGroup =
  'Overlord' | 'Subjects' | 'Wars' | 'Allies' | 'Treaties' | 'Marriages' | 'Trade';
export const GROUP_ORDER: RelationGroup[] = [
  'Overlord',
  'Subjects',
  'Wars',
  'Allies',
  'Treaties',
  'Marriages',
  'Trade',
];

const GROUP_OF: Record<RelationType, RelationGroup> = {
  war: 'Wars',
  alliance: 'Allies',
  subject: 'Subjects',
  treaty: 'Treaties',
  marriage: 'Marriages',
  trade: 'Trade',
};

/**
 * A realm's relations at t, as lines grouped from its own side: active ones, then those that ended
 * within `recentYears` (shown faded). A group realm (e.g. the city-states of Sumer) also shows its
 * members' relations with realms outside the group.
 */
export function relationsOf(
  relations: Relation[],
  realm: Realm,
  t: number,
  recentYears = 30,
): RelationLine[] {
  const self = new Set([realm.id, ...(realm.members ?? [])]);
  const out: RelationLine[] = [];
  for (const r of relations) {
    const mine = r.parties.filter((p) => self.has(p));
    if (!mine.length) continue;
    const others = r.parties.filter((p) => !self.has(p));
    if (!others.length && realm.members?.length && r.type !== 'war') continue; // members among themselves
    const active = relationActive(r, t);
    if (!active && !relationRecent(r, t, recentYears)) continue;
    let group = GROUP_OF[r.type];
    let label = r.title;
    if (r.type === 'subject') {
      const overlordIsMine = self.has(r.parties[0]!);
      group = overlordIsMine ? 'Subjects' : 'Overlord';
      label = r.title;
    }
    // A war of more than two parties: the first fought all the others, who were on one side.
    let enemies = others.length ? others : r.parties.filter((p) => p !== realm.id);
    let allies: string[] = [];
    if (r.type === 'war' && r.parties.length > 2 && others.length && !self.has(r.parties[0]!)) {
      enemies = [r.parties[0]!];
      allies = others.filter((p) => p !== r.parties[0]);
    }
    out.push({
      relation: r,
      others: enemies,
      with: allies,
      label,
      group,
      active,
    });
  }
  return out.sort(
    (a, b) =>
      GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group) ||
      Number(b.active) - Number(a.active) ||
      toAstro(b.relation.start.year) - toAstro(a.relation.start.year),
  );
}

/** Are relations recorded for this lane at t? (Otherwise "none" would be misleading.) */
export function relationsCovered(covers: Coverage[], lane: string | undefined, t: number): boolean {
  if (!lane) return false;
  return covers.some((c) => c.lane === lane && toAstro(c.from) <= t && t < toAstro(c.to) + 1);
}

/** The capital marker id of a realm at t, if recorded. */
export function capitalAt(realm: Realm, t: number): string | undefined {
  return realm.capitals?.find(
    (c) => toAstro(c.start) <= t && (c.end === undefined || t < toAstro(c.end) + 1),
  )?.marker;
}
