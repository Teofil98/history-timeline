import { describe, expect, it } from 'vitest';
import { B_LINEAR, B_LOG, U_MAX, U_MIN, ticks, tToU, uToT } from '../src/timeline/scale';

describe('time scale', () => {
  it('round-trips between time and scale units on every segment', () => {
    for (const t of [-6999999, -300000, -10000, -9999, -5000, -3500, -3499, -753, 1, 2026]) {
      expect(uToT(tToU(t))).toBeCloseTo(t, 3);
    }
  });

  it('never produces two ticks at the same place (Svelte keys the strip by position)', () => {
    // Windows around both breakpoints, at several zoom levels and widths, and the whole range.
    const windows: [number, number][] = [[U_MIN, U_MAX]];
    for (const b of [tToU(B_LINEAR), tToU(B_LOG)])
      for (const half of [5, 50, 300, 1200, 3000]) windows.push([b - half, b + half]);
    for (const [u0, u1] of windows)
      for (const width of [600, 1222, 1900]) {
        const us = ticks(u0, u1, width).map((t) => t.u);
        expect(new Set(us).size).toBe(us.length);
      }
  });
});
