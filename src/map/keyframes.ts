/** Choosing the hand-made keyframe in force (pure, so it can be tested without the map). */
import { toAstro } from '../util/years';

export interface KeyframeRef {
  lane: string;
  year: number;
  file: string;
  /** Year from which this keyframe stops applying and the snapshot borders show again. */
  until?: number;
}

/**
 * The keyframe year in force for a lane at time t (astronomical): the latest keyframe not after t,
 * unless that keyframe has ended (`until`) or the lane itself has ended. Null = use the snapshots.
 */
export function pickKeyframe(frames: KeyframeRef[], lane: string, t: number, laneEndYear?: number): number | null {
  if (laneEndYear !== undefined && t >= toAstro(laneEndYear) + 1) return null;
  let best: KeyframeRef | null = null;
  for (const k of frames)
    if (k.lane === lane && toAstro(k.year) <= t && (!best || toAstro(k.year) > toAstro(best.year))) best = k;
  if (!best) return null;
  if (best.until !== undefined && t >= toAstro(best.until)) return null;
  return best.year;
}
