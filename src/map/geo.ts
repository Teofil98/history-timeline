/**
 * Geodata for the map: loads base layers, border snapshots and hand-made keyframes, and turns
 * them into Path2D objects in the fixed world space (see projection.ts). Results are cached.
 */
import { geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import polygonClipping, { type MultiPolygon as PCMulti, type Polygon as PCPoly } from 'polygon-clipping';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, FeatureCollection, Geometry, MultiPolygon, Polygon, Position } from 'geojson';
import { loadJson } from '../data/load';
import { data } from '../data/store.svelte';
import { makeProjection } from './projection';
import { toAstro } from '../util/years';
import { pickKeyframe } from './keyframes';

export const projection = makeProjection();
const pathString = geoPath(projection);

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface MapFeature {
  key: string;
  name: string;
  lane?: string;
  status?: string; // keyframes: core | province | client | ally | sphere | breakaway
  /** Keyframes: short name written on the map (the tooltip uses `name`, the long label). */
  mapName?: string;
  /** Keyframes: the realm (content/realms/) the territory belongs to, and for loose statuses its overlord. */
  realm?: string;
  of?: string;
  province?: string;
  confidence?: string;
  /** Snapshots: left off the map while its lane does not exist (geo/snapshot-hide.yaml, laneYears.ts). */
  hideOutsideLane?: boolean;
  path: Path2D;
  box: Box;
  area: number; // world units², of the projected outline
  rings: [number, number][][]; // projected outer rings (for labels)
  geometry: Polygon | MultiPolygon;
}

export interface LabelGeom {
  text: string;
  lane?: string;
  /** Quadratic Bézier in world space. */
  p0: [number, number];
  c: [number, number];
  p1: [number, number];
  size: number; // font size in world units
  mapped: boolean;
  /** Small line under the name: the lane's name, when the state's own name differs (e.g. Assyria → Mesopotamia). */
  caption?: string;
}

function boxOf(rings: [number, number][][]): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of rings) for (const [x, y] of r) {
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return { x0, y0, x1, y1 };
}

function ringArea(r: [number, number][]): number {
  let a = 0;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j]![0] + r[i]![0]) * (r[j]![1] - r[i]![1]);
  return Math.abs(a / 2);
}

function projectRing(ring: Position[]): [number, number][] {
  const out: [number, number][] = [];
  for (const p of ring) {
    const q = projection([p[0]!, p[1]!]);
    if (q) out.push([q[0], q[1]]);
  }
  return out;
}

/**
 * d3-geo treats polygons on the sphere: an exterior ring must run clockwise (holes anticlockwise),
 * or the polygon is read as "the whole globe except this area". GeoJSON files written to RFC 7946,
 * and polygon-clipping output, use the opposite order. Rewind (planar test; fine for areas smaller than
 * a hemisphere, which all territories are).
 */
function signedArea(ring: Position[]): number {
  let s = 0;
  // Sum over edges j → i of (x_i − x_j)(y_i + y_j): positive for a clockwise ring (x east, y north).
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) s += (ring[i]![0]! - ring[j]![0]!) * (ring[i]![1]! + ring[j]![1]!);
  return s / 2;
}
function rewindPolygon(poly: Position[][]): Position[][] {
  return poly.map((ring, i) => {
    const cw = signedArea(ring) > 0;
    return (i === 0) !== cw ? [...ring].reverse() : ring;
  });
}
export function rewindForD3<G extends Geometry>(g: G): G {
  if (g.type === 'Polygon') return { ...g, coordinates: rewindPolygon(g.coordinates) };
  if (g.type === 'MultiPolygon') return { ...g, coordinates: g.coordinates.map(rewindPolygon) };
  return g;
}

export function toMapFeature(f: Feature<Geometry>, key: string, props: Partial<MapFeature>): MapFeature | null {
  if (!f.geometry || (f.geometry.type !== 'Polygon' && f.geometry.type !== 'MultiPolygon')) return null;
  const g = rewindForD3(f.geometry);
  const d = pathString({ ...f, geometry: g });
  if (!d) return null;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  const rings = polys.map((p) => projectRing(p[0] ?? [])).filter((r) => r.length > 2);
  const area = rings.reduce((s, r) => s + ringArea(r), 0);
  return { key, name: props.name ?? '', path: new Path2D(d), box: boxOf(rings), area, rings, geometry: g, ...props };
}

// ---------- base layers ----------

export interface River {
  path: Path2D;
  /** Natural Earth scalerank: 1 = the largest rivers, 8 = small ones. */
  rank: number;
  name: string;
  /** Natural Earth's suggested web-map zoom for the label. */
  minLabel: number;
  /** The course in world coordinates, one array per part. */
  lines: [number, number][][];
  box: Box;
}
export interface Range {
  name: string;
  rank: number;
  minLabel: number;
  label: LabelGeom;
}
export interface Peak {
  name: string;
  elevation: number;
  rank: number;
  minZoom: number;
  x: number;
  y: number;
}
export interface BaseLayers {
  land: Path2D;
  landDetail: Path2D | null;
  lakes: Path2D;
  rivers: River[];
  ranges: Range[];
  peaks: Peak[];
}

let basePromise: Promise<BaseLayers> | null = null;

function topoFeatures(topo: Topology): FeatureCollection {
  const key = Object.keys(topo.objects)[0]!;
  return feature(topo, topo.objects[key] as GeometryCollection) as FeatureCollection;
}

export function loadBase(): Promise<BaseLayers> {
  basePromise ??= (async () => {
    const [land, lakes, rivers, land10, ranges, peaks] = await Promise.all([
      loadJson<Topology>('geo/base/land-50m.topo.json'),
      loadJson<Topology>('geo/base/lakes-50m.topo.json'),
      loadJson<Topology>('geo/base/rivers-10m.topo.json').catch(() => loadJson<Topology>('geo/base/rivers-50m.topo.json')),
      loadJson<Topology>('geo/base/land-10m.topo.json').catch(() => null),
      loadJson<Topology>('geo/base/ranges-10m.topo.json').catch(() => null),
      loadJson<Topology>('geo/base/peaks-10m.topo.json').catch(() => null),
    ]);
    type Props = { name?: string; scalerank?: number; min_label?: number; min_zoom?: number; elevation?: number } | null;
    const riverList: River[] = [];
    for (const f of topoFeatures(rivers).features) {
      const pr = f.properties as Props;
      const g = f.geometry;
      const parts = g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : [];
      const lines = parts.map(projectRing).filter((l) => l.length > 1);
      if (!lines.length) continue;
      riverList.push({
        path: new Path2D(pathString(f) ?? ''),
        rank: Number(pr?.scalerank ?? 5),
        name: pr?.name ?? '',
        minLabel: Number(pr?.min_label ?? 6),
        lines,
        box: boxOf(lines),
      });
    }
    const rangeList: Range[] = [];
    for (const [i, f] of (ranges ? topoFeatures(ranges).features : []).entries()) {
      const pr = f.properties as Props;
      const mf = pr?.name ? toMapFeature(f as Feature<Geometry>, `range-${i}`, { name: pr.name }) : null;
      const label = mf ? labelFor(pr!.name!, [mf], false) : null;
      if (label) rangeList.push({ name: pr!.name!, rank: Number(pr?.scalerank ?? 6), minLabel: Number(pr?.min_label ?? 6), label });
    }
    const peakList: Peak[] = [];
    for (const f of peaks ? topoFeatures(peaks).features : []) {
      const pr = f.properties as Props;
      if (f.geometry?.type !== 'Point' || !pr?.name) continue;
      const q = projection(f.geometry.coordinates as [number, number]);
      if (q) peakList.push({ name: pr.name, elevation: Number(pr.elevation ?? 0), rank: Number(pr.scalerank ?? 7), minZoom: Number(pr.min_zoom ?? 7), x: q[0], y: q[1] });
    }
    return {
      land: new Path2D(pathString(topoFeatures(land)) ?? ''),
      landDetail: land10 ? new Path2D(pathString(topoFeatures(land10)) ?? '') : null,
      lakes: new Path2D(pathString(topoFeatures(lakes)) ?? ''),
      rivers: riverList,
      ranges: rangeList,
      peaks: peakList,
    };
  })();
  return basePromise;
}

// ---------- Ice Age sea level and coastlines ----------

interface PalaeoIndex {
  steps: { depth: number; file: string }[];
  source: string;
}
interface SeaLevelCurve {
  /** [historical year, metres relative to today], oldest first. */
  points: [number, number][];
  source: string;
}

interface IceIndex {
  /** Ages in years before AD 1950, every 2,500 years. */
  steps: { age: number; file: string }[];
  source: string;
}
export interface Palaeo {
  index: PalaeoIndex;
  curve: SeaLevelCurve;
  ice: IceIndex | null;
}

let palaeoPromise: Promise<Palaeo | null> | null = null;
export function loadPalaeo(): Promise<Palaeo | null> {
  palaeoPromise ??= Promise.all([
    loadJson<PalaeoIndex>('geo/palaeo/index.json'),
    loadJson<SeaLevelCurve>('geo/palaeo/sea-level.json'),
    loadJson<IceIndex>('geo/palaeo/ice-index.json').catch(() => null),
  ])
    .then(([index, curve, ice]) => ({ index, curve, ice }))
    .catch(() => null);
  return palaeoPromise;
}

/**
 * The ice-sheet step (age BP) nearest to time t, or null outside the Ice Age. The steps of the
 * last 7,500 years show essentially today's ice (Greenland, Antarctica), which the relief already
 * shows, so ice is drawn only from the 10,000 BP step back (from about 6800 BC).
 */
export function iceStep(ice: IceIndex, t: number): number | null {
  const bp = 1950 - t;
  if (bp < 8750) return null;
  let best: number | null = null;
  for (const s of ice.steps) if (best === null || Math.abs(s.age - bp) < Math.abs(best - bp)) best = s.age;
  return best !== null && Math.abs(best - bp) <= 1250 ? best : null;
}

const iceCache = new Map<number, Promise<Path2D>>();
export function loadIce(ice: IceIndex, age: number): Promise<Path2D> {
  let p = iceCache.get(age);
  if (!p) {
    const file = ice.steps.find((s) => s.age === age)!.file;
    p = loadJson<Topology>(`geo/palaeo/${file}`).then((topo) => new Path2D(pathString(topoFeatures(topo)) ?? ''));
    iceCache.set(age, p);
  }
  return p;
}

/** Global mean sea level at time t (metres relative to today), or null outside the curve. */
export function seaLevelAt(curve: SeaLevelCurve, t: number): number | null {
  const pts = curve.points;
  if (!pts.length || t < toAstro(pts[0]![0])) return null;
  for (let i = 1; i < pts.length; i++) {
    const a = toAstro(pts[i - 1]![0]), b = toAstro(pts[i]![0]);
    if (t <= b) return pts[i - 1]![1] + ((t - a) / (b - a)) * (pts[i]![1] - pts[i - 1]![1]);
  }
  return null;
}

/** The shelf outline to draw for a sea level: the nearest prepared step, none above −5 m. */
export function shelfStep(index: PalaeoIndex, level: number): number | null {
  if (level > -5) return null;
  let best: number | null = null;
  for (const s of index.steps) if (best === null || Math.abs(s.depth + level) < Math.abs(best + level)) best = s.depth;
  return best;
}

const shelfCache = new Map<number, Promise<Path2D>>();
export function loadShelf(index: PalaeoIndex, depth: number): Promise<Path2D> {
  let p = shelfCache.get(depth);
  if (!p) {
    const file = index.steps.find((s) => s.depth === depth)!.file;
    p = loadJson<Topology>(`geo/palaeo/${file}`).then((topo) => new Path2D(pathString(topoFeatures(topo)) ?? ''));
    shelfCache.set(depth, p);
  }
  return p;
}

// ---------- border snapshots (historical-basemaps) ----------

const snapshotCache = new Map<number, Promise<MapFeature[]>>();

/** The latest snapshot not after t (or the earliest one), with its year. */
/**
 * Snapshots older than this are not shown: the dataset's 123,000 BC map is a rough sketch of
 * hominin species that would otherwise stand for everything from 7 million to 10,000 BC.
 * Deep prehistory is mapped with sites, routes, coastlines and ice sheets instead.
 */
const OLDEST_SNAPSHOT = -10000;

export function snapshotFor(t: number): number | null {
  const years = (data.basemaps?.years ?? []).filter((y) => y.year >= OLDEST_SNAPSHOT);
  if (!years.length || t < toAstro(years[0]!.year)) return null;
  let best = years[0]!.year;
  for (const y of years) if (toAstro(y.year) <= t) best = y.year;
  return best;
}

export function loadSnapshot(year: number): Promise<MapFeature[]> {
  let p = snapshotCache.get(year);
  if (!p) {
    const entry = data.basemaps?.years.find((y) => y.year === year);
    p = entry
      ? loadJson<Topology>(`geo/historical-basemaps/${entry.file}`).then((topo) =>
          topoFeatures(topo)
            .features.map((f, i) => {
              const props = (f.properties ?? {}) as { NAME?: string | null; SUBJECTO?: string | null; PARTOF?: string | null };
              const name = props.NAME ?? '';
              if (data.hiddenPolygons.has(`${year}|${name}`)) return null;
              const lane = data.laneOfPolygon.get(name) ?? (props.SUBJECTO ? data.laneOfPolygon.get(props.SUBJECTO) : undefined);
              const hideOutsideLane = data.hiddenOutsideLane.has(`${year}|${name}`) || undefined;
              // The lane is kept here; snapshotAt (laneYears.ts) drops it outside the lane's years.
              return toMapFeature(f, `s${year}:${i}`, { name, lane, hideOutsideLane });
            })
            .filter((x): x is MapFeature => x !== null),
        )
      : Promise.resolve([]);
    snapshotCache.set(year, p);
  }
  return p;
}

// ---------- hand-made keyframes ----------

const keyframeCache = new Map<string, Promise<MapFeature[]>>();

/** The keyframe year in force for a lane at t (see pickKeyframe). */
export function keyframeFor(lane: string, t: number): number | null {
  return pickKeyframe(data.keyframes, lane, t, data.laneById.get(lane)?.end?.year);
}

export function lanesWithKeyframes(): string[] {
  return [...new Set(data.keyframes.map((k) => k.lane))];
}

export function loadKeyframe(lane: string, year: number): Promise<MapFeature[]> {
  const id = `${lane}/${year}`;
  let p = keyframeCache.get(id);
  if (!p) {
    const k = data.keyframes.find((x) => x.lane === lane && x.year === year);
    p = k
      ? loadJson<FeatureCollection>(k.file).then((fc) =>
          fc.features
            .map((f, i) => {
              const pr = (f.properties ?? {}) as { label?: string; name?: string; status?: string; province?: string; confidence?: string; realm?: string; of?: string };
              return toMapFeature(f, `k${id}:${i}`, {
                name: pr.label ?? '',
                mapName: pr.name,
                realm: pr.realm,
                of: pr.of,
                lane,
                status: pr.status,
                province: pr.province,
                confidence: pr.confidence,
              });
            })
            .filter((x): x is MapFeature => x !== null),
        )
      : Promise.resolve([]);
    keyframeCache.set(id, p);
  }
  return p;
}

/** Keyframe statuses for land that is not ruled directly: drawn faint and dashed, left out of labels and gains/losses. */
export function isLoose(f: { status?: string }): boolean {
  return f.status === 'client' || f.status === 'ally' || f.status === 'sphere';
}

/** Gained and lost territory between two keyframes (core + province + breakaway only). */
export function diffTerritory(before: MapFeature[], after: MapFeature[]): { gained: Path2D | null; lost: Path2D | null } {
  const solid = (fs: MapFeature[]): PCMulti =>
    fs
      .filter((f) => !isLoose(f))
      .flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates as PCPoly] : (f.geometry.coordinates as PCPoly[])));
  try {
    const a = solid(before);
    const b = solid(after);
    const toPath = (mp: PCMulti): Path2D | null => {
      if (!mp.length) return null;
      const d = pathString(rewindForD3({ type: 'MultiPolygon', coordinates: mp as Position[][][] }));
      return d ? new Path2D(d) : null;
    };
    const unionA = a.length ? polygonClipping.union(a[0]!, ...a.slice(1)) : [];
    const unionB = b.length ? polygonClipping.union(b[0]!, ...b.slice(1)) : [];
    const gained = unionB.length ? (unionA.length ? polygonClipping.difference(unionB, unionA) : unionB) : [];
    const lost = unionA.length ? (unionB.length ? polygonClipping.difference(unionA, unionB) : unionA) : [];
    return { gained: toPath(gained), lost: toPath(lost) };
  } catch {
    return { gained: null, lost: null };
  }
}

// ---------- curved territory labels ----------

/**
 * Fit a gentle arc along the principal axis of a territory (PCA of its largest ring).
 * Font size is chosen so the text fits both the length and the thickness of the shape.
 */
export function labelFor(text: string, features: MapFeature[], mapped: boolean, lane?: string): LabelGeom | null {
  let ring: [number, number][] | null = null;
  let best = 0;
  for (const f of features) for (const r of f.rings) {
    const a = ringArea(r);
    if (a > best) {
      best = a;
      ring = r;
    }
  }
  if (!ring || best <= 0) return null;
  let cx = 0, cy = 0;
  for (const [x, y] of ring) {
    cx += x;
    cy += y;
  }
  cx /= ring.length;
  cy /= ring.length;
  let sxx = 0, syy = 0, sxy = 0;
  for (const [x, y] of ring) {
    sxx += (x - cx) ** 2;
    syy += (y - cy) ** 2;
    sxy += (x - cx) * (y - cy);
  }
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  let ux = Math.cos(angle), uy = Math.sin(angle);
  if (ux < 0) {
    ux = -ux;
    uy = -uy;
  }
  // Keep labels near horizontal, like painted maps: clamp the tilt to ±35°.
  const tilt = Math.atan2(uy, ux);
  const maxTilt = (35 * Math.PI) / 180;
  if (Math.abs(tilt) > maxTilt) {
    const tt = Math.sign(tilt) * maxTilt;
    ux = Math.cos(tt);
    uy = Math.sin(tt);
  }
  const vx = -uy, vy = ux;
  let min = Infinity, max = -Infinity, pmin = Infinity, pmax = -Infinity;
  for (const [x, y] of ring) {
    const a = (x - cx) * ux + (y - cy) * uy;
    const b = (x - cx) * vx + (y - cy) * vy;
    min = Math.min(min, a);
    max = Math.max(max, a);
    pmin = Math.min(pmin, b);
    pmax = Math.max(pmax, b);
  }
  const len = (max - min) * 0.72;
  const thick = pmax - pmin;
  const chars = Math.max(3, text.length);
  const size = Math.min(thick * 0.42, (len / chars) * 1.35);
  if (!(size > 0)) return null;
  const mid = (min + max) / 2;
  const ox = cx + ux * mid, oy = cy + uy * mid;
  const p0: [number, number] = [ox - (ux * len) / 2, oy - (uy * len) / 2];
  const p1: [number, number] = [ox + (ux * len) / 2, oy + (uy * len) / 2];
  // Bow upwards (toward smaller y) a little.
  const bow = Math.min(thick * 0.18, len * 0.08);
  const sign = vy > 0 ? -1 : 1;
  const c: [number, number] = [ox + vx * bow * sign, oy + vy * bow * sign];
  return { text, lane, p0, c, p1, size, mapped };
}
