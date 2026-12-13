/**
 * How deeply each lane is written, by time (DECISIONS.md, 2026-12-13: completeness is tracked
 * per lane and per time slice). A lane lists the year ranges written at full, partial or brief
 * depth; any part of its span not listed is planned. Shared by the build, the validator and the app.
 */
import { toAstro, type HistDate, type HistYear } from './years';

export type Completeness = 'full' | 'partial' | 'brief' | 'planned';
export type DepthLevel = Exclude<Completeness, 'planned'>;

export interface DepthRange {
  from: HistYear;
  to: HistYear;
  level: DepthLevel;
  note?: string;
}

/** A time slice: the unit in which the timeline is written (a brief pass, then full depth). */
export interface Slice {
  id: string;
  name: string;
  start: HistYear;
  /** Omitted for the slice that runs to the present. */
  end?: HistYear;
  /** Boundaries proposed but not yet agreed or worked on. */
  provisional?: boolean;
  note?: string;
}

export interface LaneSpan {
  start: HistDate;
  end?: HistDate;
  depth?: DepthRange[];
}

export const LEVEL_RANK: Record<Completeness, number> = {
  planned: 0,
  brief: 1,
  partial: 2,
  full: 3,
};

const NOW = toAstro(new Date().getFullYear()) + 1;

/** A lane's span in astronomical years, end exclusive. */
export function laneBounds(l: LaneSpan): [number, number] {
  return [toAstro(l.start.year), l.end ? toAstro(l.end.year) + 1 : NOW];
}

export function sliceBounds(s: Slice): [number, number] {
  return [toAstro(s.start), s.end === undefined ? NOW : toAstro(s.end)];
}

export interface DepthOver {
  level: Completeness;
  /** Share of the interval at each level (sums to 1). */
  share: Record<Completeness, number>;
}

/**
 * The depth of the interval [a, b) (astronomical years). Full only when (almost) all of it is
 * full; partial when some of it is full or partial; brief when some of it is brief; else planned.
 */
export function depthOver(depth: DepthRange[] | undefined, a: number, b: number): DepthOver {
  const share: Record<Completeness, number> = { full: 0, partial: 0, brief: 0, planned: 0 };
  const len = b - a;
  if (len <= 0) return { level: 'planned', share: { ...share, planned: 1 } };
  let covered = 0;
  for (const r of depth ?? []) {
    const x0 = Math.max(a, toAstro(r.from));
    const x1 = Math.min(b, toAstro(r.to));
    if (x1 > x0) {
      share[r.level] += (x1 - x0) / len;
      covered += (x1 - x0) / len;
    }
  }
  share.planned = Math.max(0, 1 - covered);
  const EPS = 0.02;
  let level: Completeness = 'planned';
  if (share.full >= 1 - EPS) level = 'full';
  else if (share.full + share.partial > EPS) level = 'partial';
  else if (share.brief > EPS) level = 'brief';
  return { level, share };
}

/** A lane's overall completeness, over its whole span. */
export function laneLevel(l: LaneSpan): Completeness {
  const [a, b] = laneBounds(l);
  return depthOver(l.depth, a, b).level;
}

/** A lane's depth within a slice, or null if the lane does not exist in that slice. */
export function laneSliceDepth(l: LaneSpan, s: Slice): DepthOver | null {
  const [la, lb] = laneBounds(l);
  const [sa, sb] = sliceBounds(s);
  const a = Math.max(la, sa);
  const b = Math.min(lb, sb);
  if (b <= a) return null;
  return depthOver(l.depth, a, b);
}

/** The depth at one instant (astronomical year). */
export function depthAt(depth: DepthRange[] | undefined, t: number): Completeness {
  let best: Completeness = 'planned';
  for (const r of depth ?? [])
    if (t >= toAstro(r.from) && t < toAstro(r.to) && LEVEL_RANK[r.level] > LEVEL_RANK[best])
      best = r.level;
  return best;
}
