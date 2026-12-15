/**
 * How the timeline window follows the current time (pure, so it can be tested). Returns the new
 * window [u0, u1], or null to leave it alone.
 * - While playing, keep the time near the left of the window, so what is coming is visible.
 * - Otherwise, when the time has jumped out of the window (or to its very edge), centre the window
 *   on it at the same zoom.
 */
export function followWindow(u: number, u0: number, u1: number, playing: boolean): [number, number] | null {
  const span = u1 - u0;
  if (playing) {
    if (u > u1 - span * 0.04 || u < u0) return [u - span * 0.2, u + span * 0.8];
    return null;
  }
  if (u < u0 + span * 0.01 || u > u1 - span * 0.01) return [u - span / 2, u + span / 2];
  return null;
}
