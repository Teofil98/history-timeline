/*
 * npm run check:borders — reports suspicious borders on the map, frame by frame. Mostly a report; it
 * fails (exit 1) only on territory of a lane shown outside the lane's years (3 below).
 *
 * The map shows, for each lane, either its hand-made keyframe in force (geo/keyframes/<lane>/) or the
 * historical-basemaps snapshot polygons mapped to it (geo/lane-mapping.yaml). This walks every
 * change of borders (snapshot years, keyframe years and their `until` years) and reports:
 *   1. jumps: a territory keeps its name from one frame to the next but moves far and barely
 *      overlaps its old self (e.g. Elam moving from Susiana to Fars in the 4000 BC snapshot);
 *   2. anachronistic names: a territory named after a city of the lane whose marker begins later
 *      (e.g. a state "Ur" shown at 4000 BC when the city marker begins c. 2900 BC);
 *   3. territory of a lane shown before the lane begins or after it ends. Snapshot polygons follow the
 *      app's rule (src/map/laneYears.ts: uncoloured or hidden outside the lane's years), so this
 *      catches keyframes and any change that bypasses the rule. An error;
 *   4. capitals outside their lane's territory: a city marker with `capitalOf` that does not lie in
 *      the lane's territory at the start and the middle of its years as capital.
 * Add --lane=<id> to report one lane only, --slice=<id> (a slice in content/lanes.yaml) for one period.
 */
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { feature } from 'topojson-client';
import polygonClipping, { type MultiPolygon as PCMulti, type Polygon as PCPoly } from 'polygon-clipping';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import { loadCorpus } from './lib/content';
import { GEO } from './lib/paths';
import { pickKeyframe, type KeyframeRef } from '../src/map/keyframes';
import { snapshotStanding } from '../src/map/laneYears';
import { formatYear, toAstro } from '../src/util/years';

const onlyLane = process.argv.find((a) => a.startsWith('--lane='))?.slice(7);
const sliceId = process.argv.find((a) => a.startsWith('--slice='))?.slice(8);
const corpus = loadCorpus();
const slice = sliceId ? corpus.lanes?.data.slices?.find((s) => s.id === sliceId) : undefined;
if (sliceId && !slice) throw new Error(`No slice "${sliceId}" in content/lanes.yaml`);
/** Is year y (historical) inside the chosen slice? */
const inSlice = (y: number) => !slice || (y >= slice.start && (slice.end === undefined || y < slice.end));
const lanes = corpus.lanes?.data.lanes ?? [];
const laneById = new Map(lanes.map((l) => [l.id, l]));

/** Same rule as the app (src/map/geo.ts): older snapshots are not shown. */
const OLDEST_SNAPSHOT = -10000;
const JUMP_KM = 250;
const JUMP_OVERLAP = 0.25;

interface Shape {
  name: string;
  lane: string;
  /** Snapshots: hidden outside the lane's years (geo/snapshot-hide.yaml `outsideLane`). */
  hideOutsideLane?: boolean;
  /** Solid territory (not allies or clients). */
  solid: boolean;
  polys: PCMulti;
}

// ---------- inputs ----------

const index = JSON.parse(fs.readFileSync(path.join(GEO, 'historical-basemaps', 'index.json'), 'utf8')) as {
  years: { year: number; file: string }[];
};
const snapYears = index.years.map((y) => y.year).filter((y) => y >= OLDEST_SNAPSHOT).sort((a, b) => a - b);
const mapping = YAML.parse(fs.readFileSync(path.join(GEO, 'lane-mapping.yaml'), 'utf8')) as Record<string, string[]>;
const laneOfName = new Map<string, string>();
for (const [lane, names] of Object.entries(mapping)) for (const n of names) laneOfName.set(n, lane);

const frames: KeyframeRef[] = corpus.keyframes.map((k) => ({ lane: k.lane, year: k.year, file: k.file, until: k.until }));

const toPolys = (g: Polygon | MultiPolygon): PCMulti =>
  (g.type === 'Polygon' ? [g.coordinates] : g.coordinates) as unknown as PCMulti;

const snapCache = new Map<number, Shape[]>();
function snapshotShapes(year: number): Shape[] {
  let s = snapCache.get(year);
  if (s) return s;
  const file = index.years.find((y) => y.year === year)!.file;
  const topo = JSON.parse(fs.readFileSync(path.join(GEO, 'historical-basemaps', file), 'utf8')) as Topology;
  const obj = Object.values(topo.objects)[0] as GeometryCollection;
  const fc = feature(topo, obj) as unknown as { features: Feature[] };
  s = [];
  for (const f of fc.features) {
    const props = f.properties as { NAME?: string; SUBJECTO?: string } | null;
    const name = props?.NAME;
    // As the app (src/map/geo.ts): by name, else by the state it is subject to.
    const lane = name ? (laneOfName.get(name) ?? (props?.SUBJECTO ? laneOfName.get(props.SUBJECTO) : undefined)) : undefined;
    const hide = name ? corpus.snapshotHide?.data.find((h) => h.snapshot === year && h.name === name) : undefined;
    if (hide && !hide.outsideLane) continue;
    if (!name || !lane || !f.geometry || (f.geometry.type !== 'Polygon' && f.geometry.type !== 'MultiPolygon')) continue;
    s.push({ name, lane, solid: true, hideOutsideLane: Boolean(hide), polys: toPolys(f.geometry) });
  }
  snapCache.set(year, s);
  return s;
}

function keyframeShapes(lane: string, year: number): Shape[] {
  const k = corpus.keyframes.find((x) => x.lane === lane && x.year === year)!;
  const fc = k.data as { features: { geometry: Polygon | MultiPolygon; properties: { name?: string; status?: string } }[] };
  const laneName = laneById.get(lane)?.name ?? lane;
  return fc.features.map((f) => ({
    name: f.properties.name ?? laneName,
    lane,
    solid: !['client', 'ally', 'sphere'].includes(f.properties.status ?? ''),
    polys: toPolys(f.geometry),
  }));
}

/** Each snapshot polygon of a lane as drawn at t (laneYears.ts): its lane's, or none (uncoloured or hidden). */
const asDrawn = (s: Shape[], t: number) =>
  s.filter((x) => snapshotStanding(x.lane, laneById.get(x.lane), t, x.hideOutsideLane) === 'lane');

/** What the map shows for every lane at year y (historical), as the app does. */
function shapesAt(y: number): { shapes: Shape[]; source: Map<string, string> } {
  const t = toAstro(y) + 0.5;
  const snap = [...snapYears].reverse().find((s) => toAstro(s) <= t);
  const shapes: Shape[] = [];
  const source = new Map<string, string>();
  const withKeyframe = new Set<string>();
  for (const lane of new Set(frames.map((f) => f.lane))) {
    const k = pickKeyframe(frames, lane, t, laneById.get(lane)?.end?.year);
    if (k === null) continue;
    withKeyframe.add(lane);
    shapes.push(...keyframeShapes(lane, k));
    source.set(lane, `keyframe ${formatYear(k)}`);
  }
  if (snap !== undefined)
    for (const s of asDrawn(snapshotShapes(snap), t))
      if (!withKeyframe.has(s.lane)) {
        shapes.push(s);
        if (!source.has(s.lane)) source.set(s.lane, `snapshot ${formatYear(snap)}`);
      }
  return { shapes, source };
}

// ---------- geometry (lon/lat; good enough for a report) ----------

const KM_PER_DEG = 111.32;

function area(p: PCMulti): number {
  let a = 0;
  for (const poly of p)
    poly.forEach((ring, i) => {
      let s = 0;
      for (let j = 0; j < ring.length - 1; j++) {
        const [x1, y1] = ring[j]!, [x2, y2] = ring[j + 1]!;
        s += x1 * y2 - x2 * y1;
      }
      const lat = ring.reduce((m, q) => m + q[1], 0) / ring.length;
      a += (i === 0 ? 1 : -1) * Math.abs(s / 2) * Math.cos((lat * Math.PI) / 180);
    });
  return a;
}

function centroid(p: PCMulti): [number, number] {
  let sx = 0, sy = 0, n = 0;
  for (const poly of p) {
    const w = Math.max(area([poly]), 1e-9);
    const r = poly[0]!;
    sx += (r.reduce((m, q) => m + q[0], 0) / r.length) * w;
    sy += (r.reduce((m, q) => m + q[1], 0) / r.length) * w;
    n += w;
  }
  return [sx / n, sy / n];
}

function km(a: [number, number], b: [number, number]): number {
  const dx = (a[0] - b[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return Math.hypot(dx, a[1] - b[1]) * KM_PER_DEG;
}

function overlap(a: PCMulti, b: PCMulti): number {
  try {
    const i = polygonClipping.intersection(a, b);
    return area(i) / Math.min(area(a), area(b));
  } catch {
    return 0;
  }
}

function inside(pt: [number, number], p: PCMulti): boolean {
  for (const poly of p) {
    let c = false;
    poly.forEach((ring, ri) => {
      let inRing = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [xi, yi] = ring[i]!, [xj, yj] = ring[j]!;
        if (yi > pt[1] !== yj > pt[1] && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inRing = !inRing;
      }
      if (ri === 0) c = inRing;
      else if (inRing) c = false;
    });
    if (c) return true;
  }
  return false;
}

const union = (ps: PCMulti[]): PCMulti => {
  const all = ps.flat() as PCPoly[];
  if (!all.length) return [];
  try {
    return polygonClipping.union(all[0]!, ...all.slice(1));
  } catch {
    return all as PCMulti;
  }
};

function byName(shapes: Shape[], lane: string): Map<string, PCMulti> {
  const m = new Map<string, PCMulti[]>();
  for (const s of shapes) if (s.lane === lane) m.set(s.name, [...(m.get(s.name) ?? []), s.polys]);
  return new Map([...m].map(([n, ps]) => [n, union(ps)]));
}

// ---------- the walk ----------

const changeYears = new Set<number>(snapYears);
for (const k of corpus.keyframes) {
  changeYears.add(k.year);
  if (k.until !== undefined) changeYears.add(k.until);
}
// A lane's territory appears when it begins and goes when it ends (the year after its end year).
for (const l of lanes) {
  if (l.start && l.start.year >= OLDEST_SNAPSHOT) changeYears.add(l.start.year);
  if (l.end) changeYears.add(l.end.year === -1 ? 1 : l.end.year + 1);
}
const years = [...changeYears].sort((a, b) => a - b);
const lanesToCheck = lanes.filter((l) => !onlyLane || l.id === onlyLane);
const reports: string[] = [];
/** Territory shown outside the lane's years: the one kind of report that fails the check. */
const errors: string[] = [];

const cityMarkers = corpus.markers.flatMap((m) => m.data).filter((m) => m.type === 'city');
const lonLat = (loc: unknown): [number, number] | null => {
  const l = loc as { lon?: number; lat?: number } | undefined;
  return l && typeof l.lon === 'number' && typeof l.lat === 'number' ? [l.lon, l.lat] : null;
};

let prev: { year: number; shapes: Shape[]; source: Map<string, string> } | null = null;
for (const y of years) {
  const cur = { year: y, ...shapesAt(y) };
  if (!inSlice(y)) {
    prev = cur;
    continue;
  }
  for (const lane of lanesToCheck) {
    const now = byName(cur.shapes, lane.id);
    const life: [number, number] = [lane.start ? toAstro(lane.start.year) : -Infinity, lane.end ? toAstro(lane.end.year) + 1 : Infinity];
    const t = toAstro(y) + 0.5;
    if (now.size && (t < life[0] || t >= life[1]))
      errors.push(`${lane.id} @ ${formatYear(y)} (${cur.source.get(lane.id)}): territory shown (${[...now.keys()].join(', ')}) outside the lane's years`);

    // Anachronistic names: a territory named after one of the lane's cities that does not exist yet.
    for (const name of now.keys()) {
      const city = cityMarkers.find((m) => m.lane === lane.id && m.title === name);
      if (city?.start && toAstro(city.start.year) > t)
        reports.push(
          `${lane.id} @ ${formatYear(y)} (${cur.source.get(lane.id)}): territory "${name}" shown before the city marker ${city.id} begins (${formatYear(city.start!.year)})`,
        );
    }

    if (!prev) continue;
    const before = byName(prev.shapes, lane.id);
    for (const [name, p] of now) {
      const q = before.get(name);
      if (!q) continue;
      const d = km(centroid(p), centroid(q));
      const o = overlap(p, q);
      if (d > JUMP_KM && o < JUMP_OVERLAP)
        reports.push(
          `${lane.id} @ ${formatYear(prev.year)} → ${formatYear(y)} (${prev.source.get(lane.id)} → ${cur.source.get(lane.id)}): "${name}" jumps ${Math.round(d)} km, overlapping its old area by ${Math.round(o * 100)}%`,
        );
    }
  }
  prev = cur;
}

// Capitals outside their lane's territory.
for (const m of cityMarkers) {
  for (const c of m.capitalOf ?? []) {
    if (onlyLane && c.lane !== onlyLane) continue;
    // The start of its years as capital, and the middle (or 50 years in, when it has no end).
    const mid = c.end !== undefined ? Math.round((c.start + c.end) / 2) : c.start + 50;
    for (const y of [...new Set([c.start, mid === 0 ? 1 : mid])].filter(inSlice)) {
      const { shapes, source } = shapesAt(y);
      const own = shapes.filter((s) => s.lane === c.lane && s.solid);
      if (!own.length) continue; // nothing mapped for the lane then: not a border problem
      const pt = lonLat(m.location);
      if (pt && !own.some((s) => inside(pt, s.polys)))
        reports.push(`${c.lane} @ ${formatYear(y)} (${source.get(c.lane)}): capital ${m.id} lies outside the lane's territory`);
    }
  }
}

for (const r of reports) console.log(r);
for (const r of errors) console.log(`ERROR ${r}`);
const scope = `${onlyLane ? ` for ${onlyLane}` : ''}${slice ? ` in ${slice.name}` : ''}`;
console.log(`\n${reports.length} border report(s)${scope}.`);
if (errors.length) {
  console.log(
    `${errors.length} error(s): lane territory outside the lane's years. Fix the keyframe, the lane's years, or geo/snapshot-hide.yaml.`,
  );
  process.exitCode = 1;
}
