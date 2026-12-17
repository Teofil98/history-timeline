/*
 * Snapshot territory and the lane's own years (pure, tested in tests/laneYears.test.ts; shared by the
 * map and scripts/check-borders.ts). A snapshot polygon mapped to a lane (geo/lane-mapping.yaml) is
 * that lane's territory only while the lane exists. Outside the lane's years it is drawn uncoloured,
 * like an unmapped people (e.g. the Franks of AD 400 before the France lane begins in 481), or left off
 * the map when geo/snapshot-hide.yaml marks it `outsideLane: true` because its name is wrong then
 * (e.g. "Minoan" on Crete in 4000 BC).
 */
import { toAstro } from '../util/years';

export interface LaneSpan {
  start?: { year: number };
  end?: { year: number };
}

/** Does the lane exist at t (astronomical)? Its end year lasts to the end of that year. */
export function laneLiveAt(lane: LaneSpan | undefined, t: number): boolean {
  if (!lane) return false;
  const a = lane.start ? toAstro(lane.start.year) : -Infinity;
  const b = lane.end ? toAstro(lane.end.year) + 1 : Infinity;
  return a <= t && t < b;
}

/** How a snapshot polygon is drawn at t: in its lane's colour, uncoloured, or not at all. */
export type SnapshotStanding = 'lane' | 'plain' | 'hidden';

export function snapshotStanding(
  laneId: string | undefined,
  lane: LaneSpan | undefined,
  t: number,
  hideOutsideLane = false,
): SnapshotStanding {
  if (!laneId) return 'plain';
  if (laneLiveAt(lane, t)) return 'lane';
  return hideOutsideLane ? 'hidden' : 'plain';
}

/**
 * The snapshot polygons as drawn at t: those of a lane outside its years lose their lane (drawn
 * uncoloured, opening no lane) or are dropped. Returns the same objects when nothing changes.
 */
export function snapshotAt<F extends { lane?: string; hideOutsideLane?: boolean }>(
  features: F[],
  laneById: (id: string) => LaneSpan | undefined,
  t: number,
): F[] {
  const out: F[] = [];
  for (const f of features) {
    const s = snapshotStanding(f.lane, f.lane ? laneById(f.lane) : undefined, t, f.hideOutsideLane);
    if (s === 'hidden') continue;
    out.push(s === 'plain' && f.lane ? { ...f, lane: undefined } : f);
  }
  return out;
}

/** A key that changes only when some lane begins or ends, so the map redraws only then. */
export function liveLanesKey(lanes: (LaneSpan & { id: string })[], t: number): string {
  return lanes
    .filter((l) => laneLiveAt(l, t))
    .map((l) => l.id)
    .join(',');
}
