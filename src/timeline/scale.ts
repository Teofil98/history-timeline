/**
 * Piecewise time scale (PLAN.md 6.3). Maps astronomical time t (see util/years.ts) to
 * "scale units" u, which the strip and lanes map linearly to pixels.
 *
 *   t ≥ 3500 BC                 linear, 1 unit per year
 *   10,000 BC ≤ t < 3500 BC     compressed ×10 (0.1 unit per year)
 *   t < 10,000 BC               logarithmic
 *
 * The breakpoints are exported so the UI can mark them; the compression is never hidden.
 */
import { fromAstro, toAstro, formatYear, monthShort, yearFraction } from '../util/years';

export const T_MIN = toAstro(-7000000); // c. 7 million BC: the earliest hominins (owner, 2026-12-13)
export const T_MAX = 2031; // end of AD 2030
export const B_LINEAR = toAstro(-3500); // start of the linear segment
export const B_LOG = toAstro(-10000); // start of the ×10 segment
const COMPRESS = 10;
const LOG_C = 200;

const U_AT_B_LOG = (B_LOG - B_LINEAR) / COMPRESS; // negative

export function clampT(t: number): number {
  return Math.min(T_MAX - 0.001, Math.max(T_MIN, t));
}

export function tToU(t: number): number {
  if (t >= B_LINEAR) return t - B_LINEAR;
  if (t >= B_LOG) return (t - B_LINEAR) / COMPRESS;
  return U_AT_B_LOG - LOG_C * Math.log(-t / -B_LOG);
}

export function uToT(u: number): number {
  if (u >= 0) return u + B_LINEAR;
  if (u >= U_AT_B_LOG) return u * COMPRESS + B_LINEAR;
  return -(-B_LOG) * Math.exp((U_AT_B_LOG - u) / LOG_C);
}

export const U_MIN = tToU(T_MIN);
export const U_MAX = tToU(T_MAX);

export interface Breakpoint {
  u: number;
  label: string;
}

export const BREAKPOINTS: Breakpoint[] = [
  { u: tToU(B_LOG), label: 'Scale: logarithmic before 10,000 BC' },
  { u: tToU(B_LINEAR), label: 'Scale: ×10 compressed 10,000–3500 BC' },
];

/** Years per scale unit at time t (used to keep playback speed visually even). */
export function yearsPerUnit(t: number): number {
  if (t >= B_LINEAR) return 1;
  if (t >= B_LOG) return COMPRESS;
  return -t / LOG_C;
}

export interface Tick {
  t: number;
  u: number;
  label: string;
  major: boolean;
  /** Month ticks inside a year. */
  minor?: boolean;
}

const STEPS = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000, 20000, 50000, 100000];

/** Year ticks for the visible window [u0, u1] drawn across `width` pixels. */
export function ticks(u0: number, u1: number, width: number, minSpacing = 80): Tick[] {
  const out: Tick[] = [];
  const seen = new Set<number>();
  const pxPerU = width / (u1 - u0);
  const push = (histYear: number, major: boolean) => {
    const t = toAstro(histYear);
    const u = tToU(t);
    if (u < u0 || u > u1) return;
    // Neighbouring segments can both produce a tick at their shared breakpoint (e.g. 3500 BC).
    if (seen.has(t)) return;
    seen.add(t);
    if (out.length && Math.abs((u - out[out.length - 1]!.u) * pxPerU) < minSpacing * 0.6) return;
    out.push({ t, u, label: formatYear(histYear), major });
  };

  // Logarithmic segment: fixed round values.
  if (u0 < U_AT_B_LOG) {
    for (const y of [7000000, 3000000, 2000000, 1000000, 500000, 300000, 200000, 100000, 50000, 30000, 20000]) push(-y, true);
  }
  // Linear-ish segments: choose a step per segment from its pixels-per-year.
  const segments: [number, number, number][] = [
    [B_LOG, B_LINEAR, COMPRESS],
    [B_LINEAR, T_MAX, 1],
  ];
  for (const [ta, tb, ypu] of segments) {
    const sa = Math.max(tToU(ta), u0);
    const sb = Math.min(tToU(tb), u1);
    if (sb <= sa) continue;
    const pxPerYear = pxPerU / ypu;
    const step = STEPS.find((s) => s * pxPerYear >= minSpacing) ?? 100000;
    const t0 = Math.max(uToT(sa), ta);
    const t1 = Math.min(uToT(sb), tb);
    const y0 = fromAstro(t0);
    const y1 = fromAstro(Math.min(t1, T_MAX - 0.001));
    // Ticks at multiples of `step` in historical numbering; AD 1 stands in for "0".
    const k0 = Math.floor((y0 < 0 ? y0 : y0) / step) - 1;
    const k1 = Math.ceil(y1 / step) + 1;
    for (let k = k0; k <= k1; k++) {
      const hy = k === 0 ? 1 : k * step;
      if (hy === 1 && step > 1 && Math.abs(pxPerYear * step) < minSpacing) continue;
      push(hy, k % (step >= 1000 ? 5 : 10) === 0 || step >= 100);
    }
  }
  // Zoomed in to a few years: month ticks between the years (linear part of the scale only).
  if (pxPerU >= (minSpacing * 12) / 6 && uToT(u0) >= B_LINEAR) {
    const every = [1, 2, 3, 6].find((m) => (pxPerU / 12) * m >= minSpacing * 0.75) ?? 6;
    for (let a = Math.floor(uToT(u0)); a <= Math.ceil(uToT(u1)); a++) {
      for (let m = every; m < 12; m += every) {
        const t = a + yearFraction(m + 1);
        const u = tToU(t);
        if (u >= u0 && u <= u1) out.push({ t, u, label: monthShort(m + 1), major: false, minor: true });
      }
    }
  }
  out.sort((a, b) => a.u - b.u);
  return out;
}
