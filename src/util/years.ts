/**
 * Year arithmetic and formatting in historical numbering.
 *
 * Years are signed integers with NO year 0:
 *   -753 = 753 BC, -1 = 1 BC, 1 = AD 1, 117 = AD 117.
 *
 * Arithmetic goes through "astronomical" numbering, which does have a year 0
 * (1 BC = 0, 2 BC = -1, …), so that differences and offsets are plain subtraction.
 * Continuous positions on the timeline (e.g. while scrubbing) are astronomical
 * floats; convert with toAstro/fromAstro.
 */

export type HistYear = number;

/** Sanity limit for parsing. The app clamps to its own visible range separately. */
export const MAX_ABS_YEAR = 10_000_000;

export interface HistDate {
  year: HistYear;
  month?: number; // 1–12
  day?: number; // 1–31
  approx?: boolean;
  dating?: 'traditional';
  display?: string; // hand-written override, shown as is
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function isHistYear(y: unknown): y is HistYear {
  return typeof y === 'number' && Number.isInteger(y) && y !== 0 && Math.abs(y) <= MAX_ABS_YEAR;
}

function assertHistYear(y: number): void {
  if (!isHistYear(y)) throw new RangeError(`Invalid historical year: ${y} (no year 0)`);
}

/** Historical → astronomical: 1 BC (-1) → 0, 753 BC (-753) → -752, AD years unchanged. */
export function toAstro(y: HistYear): number {
  assertHistYear(y);
  return y < 0 ? y + 1 : y;
}

/**
 * Astronomical → historical. Fractional input (a continuous timeline position) is
 * floored to the year it falls in: astronomical 0 … <1 is 1 BC, 1 … <2 is AD 1.
 */
export function fromAstro(a: number): HistYear {
  if (!Number.isFinite(a)) throw new RangeError(`Invalid astronomical year: ${a}`);
  const whole = Math.floor(a);
  return whole <= 0 ? whole - 1 : whole;
}

/** Add n years (n may be negative), skipping the non-existent year 0. */
export function addYears(y: HistYear, n: number): HistYear {
  if (!Number.isInteger(n)) throw new RangeError(`Year offset must be an integer: ${n}`);
  return fromAstro(toAstro(y) + n);
}

/**
 * Signed number of years from a to b. 44 BC → AD 14 is 57 (not 58).
 * Use spanLength for inclusive counts ("a reign lasting n calendar years").
 */
export function yearsBetween(a: HistYear, b: HistYear): number {
  return toAstro(b) - toAstro(a);
}

/** Inclusive count of calendar years touched by a span: 753 BC–716 BC → 38. */
export function spanLength(start: HistYear, end: HistYear): number {
  return yearsBetween(start, end) + 1;
}

export function compareYears(a: HistYear, b: HistYear): number {
  return toAstro(a) - toAstro(b);
}

export function isWithin(y: HistYear, start: HistYear, end: HistYear): boolean {
  const v = toAstro(y);
  return v >= toAstro(start) && v <= toAstro(end);
}

function groupDigits(n: number): string {
  // "3000" stays compact; from 10,000 upwards use a thousands separator; round millions
  // (multiples of 100,000 from 1 million) read as "3.3 million".
  if (n >= 1_000_000 && n % 100_000 === 0) return `${n / 1_000_000} million`;
  if (n < 10_000) return String(n);
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export interface FormatYearOptions {
  approx?: boolean;
}

/** 753 BC · AD 117 · c. 10,000 BC. BC is used for all of prehistory too (owner's decision). */
export function formatYear(y: HistYear, opts: FormatYearOptions = {}): string {
  assertHistYear(y);
  const prefix = opts.approx ? 'c. ' : '';
  return y < 0 ? `${prefix}${groupDigits(-y)} BC` : `${prefix}AD ${groupDigits(y)}`;
}

/** "16 January 27 BC", "c. 8 August AD 117", "753 BC (traditional date)". `display` wins if set. */
// ---------- dates within a year ----------
// Positions inside a year use a plain 365-day year (no leap days, no calendar reforms): precise
// enough to place and order events on a timeline, not a calendar converter.

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MONTH_START = MONTH_DAYS.reduce<number[]>((acc, _d, i) => [...acc, i ? acc[i - 1]! + MONTH_DAYS[i - 1]! : 0], []);

/** Fraction of the year at the start of the given month and day (0 for January 1 or no month). */
export function yearFraction(month?: number, day?: number): number {
  if (!month) return 0;
  return (MONTH_START[month - 1]! + (day ? Math.min(day, MONTH_DAYS[month - 1]!) - 1 : 0)) / 365;
}

/**
 * Continuous astronomical time of a date. `start` is the first instant the date covers, `end` the
 * instant after it ends: a bare year covers the whole year, a month the whole month, a day one day.
 */
export function dateToT(d: HistDate, edge: 'start' | 'end' = 'start'): number {
  const a = toAstro(d.year);
  if (edge === 'start') return a + yearFraction(d.month, d.day);
  if (d.month === undefined) return a + 1;
  if (d.day === undefined) return a + (d.month === 12 ? 1 : MONTH_START[d.month]! / 365);
  return a + yearFraction(d.month, d.day) + 1 / 365;
}

/** A representative instant for a date: the middle of its day, or the middle of the year if only the year is known. */
export function datePoint(d: HistDate): number {
  return d.month === undefined ? toAstro(d.year) + 0.5 : dateToT(d) + (d.day === undefined ? 14 : 0.5) / 365;
}

/** Calendar parts of a continuous time. */
export function tToDate(t: number): { year: HistYear; month: number; day: number } {
  const a = Math.floor(t);
  const doy = Math.min(364, Math.max(0, Math.floor((t - a) * 365)));
  let m = 11;
  while (MONTH_START[m]! > doy) m--;
  return { year: fromAstro(a), month: m + 1, day: doy - MONTH_START[m]! + 1 };
}

/** Short month name, e.g. "Apr". */
export function monthShort(month: number): string {
  return (MONTHS[month - 1] ?? '').slice(0, 3);
}

/** "753 BC", "April 753 BC" or "21 April 753 BC", depending on precision. */
export function formatT(t: number, precision: 'year' | 'month' | 'day' = 'year'): string {
  const d = tToDate(t);
  if (precision === 'year') return formatYear(d.year);
  return formatDate({ year: d.year, month: d.month, day: precision === 'day' ? d.day : undefined });
}

export function formatDate(d: HistDate): string {
  if (d.display) return d.display;
  let out = formatYear(d.year);
  if (d.month !== undefined) {
    const m = MONTHS[d.month - 1];
    if (!m) throw new RangeError(`Invalid month: ${d.month}`);
    out = d.day !== undefined ? `${d.day} ${m} ${out}` : `${m} ${out}`;
  }
  if (d.approx) out = `c. ${out}`;
  if (d.dating === 'traditional') out = `${out} (traditional date)`;
  return out;
}

/** "753–716 BC", "27 BC – AD 14", "AD 98–117". */
export function formatSpan(
  start: HistYear,
  end: HistYear,
  opts: { approx?: boolean } = {},
): string {
  const c = opts.approx ? 'c. ' : '';
  if (start === end) return formatYear(start, opts);
  if (start < 0 && end < 0) return `${c}${groupDigits(-start)}–${groupDigits(-end)} BC`;
  if (start > 0 && end > 0) return `${c}AD ${groupDigits(start)}–${groupDigits(end)}`;
  return `${formatYear(start, opts)} – ${formatYear(end)}`;
}

export type ParseResult =
  { ok: true; year: HistYear; approx: boolean } | { ok: false; error: string };

const APPROX_RE = /^(?:circa|ca\.?|c\.?|~)\s*/i;
const BC_RE = /^(.*?)\s*(?:B\.?\s*C\.?\s*E?\.?)$/i;
const AD_SUFFIX_RE = /^(.*?)\s*(?:A\.?\s*D\.?|C\.?\s*E\.?)$/i;
const AD_PREFIX_RE = /^(?:A\.?\s*D\.?|C\.?\s*E\.?)\s*(.*)$/i;

function parseMagnitude(s: string): number | null {
  const cleaned = s.replace(/[,\u2009\u202f_]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  return Number(cleaned);
}

/**
 * Parse what a reader types into the year box. Accepts:
 *   "117", "AD 117", "117 AD", "117 CE", "44 BC", "44 BCE", "-44", "c. 3000 BC", "10,000 BC".
 * A bare negative number is a historical year: "-44" = 44 BC.
 */
export function parseYear(input: string): ParseResult {
  let s = input.trim();
  if (!s) return { ok: false, error: 'Enter a year, e.g. "44 BC" or "AD 117".' };

  let approx = false;
  const approxMatch = APPROX_RE.exec(s);
  if (approxMatch) {
    approx = true;
    s = s.slice(approxMatch[0].length).trim();
  }

  let sign = 1;
  let body = s;
  let m: RegExpExecArray | null;
  if ((m = BC_RE.exec(s)) && m[1] !== undefined && !/^[+-]/.test(m[1].trim())) {
    sign = -1;
    body = m[1];
  } else if ((m = AD_PREFIX_RE.exec(s)) && m[1] !== undefined) {
    body = m[1];
  } else if ((m = AD_SUFFIX_RE.exec(s)) && m[1] !== undefined) {
    body = m[1];
  } else if (s.startsWith('-') || s.startsWith('−')) {
    sign = -1;
    body = s.slice(1);
  } else if (s.startsWith('+')) {
    body = s.slice(1);
  }

  const mag = parseMagnitude(body.trim());
  if (mag === null) return { ok: false, error: `Could not read "${input.trim()}" as a year.` };
  if (mag === 0) return { ok: false, error: 'There is no year 0: 1 BC is followed by AD 1.' };
  if (mag > MAX_ABS_YEAR) return { ok: false, error: 'That year is out of range.' };
  return { ok: true, year: sign * mag, approx };
}
