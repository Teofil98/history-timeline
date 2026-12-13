import { describe, expect, it } from 'vitest';
import {
  addYears,
  dateToT,
  datePoint,
  tToDate,
  formatT,
  compareYears,
  formatDate,
  formatSpan,
  formatYear,
  fromAstro,
  isHistYear,
  isWithin,
  parseYear,
  spanLength,
  toAstro,
  yearsBetween,
} from '../src/util/years';

describe('isHistYear', () => {
  it('rejects year 0 and non-integers', () => {
    expect(isHistYear(0)).toBe(false);
    expect(isHistYear(1.5)).toBe(false);
    expect(isHistYear(Number.NaN)).toBe(false);
    expect(isHistYear('44')).toBe(false);
    expect(isHistYear(-1)).toBe(true);
    expect(isHistYear(1)).toBe(true);
  });
});

describe('astronomical conversion', () => {
  it('maps BC years one closer to zero', () => {
    expect(toAstro(-1)).toBe(0);
    expect(toAstro(-753)).toBe(-752);
    expect(toAstro(1)).toBe(1);
    expect(toAstro(476)).toBe(476);
  });
  it('round-trips', () => {
    for (const y of [-300000, -753, -44, -2, -1, 1, 2, 14, 476, 2026]) {
      expect(fromAstro(toAstro(y))).toBe(y);
    }
  });
  it('floors fractional timeline positions into the right year', () => {
    expect(fromAstro(0.5)).toBe(-1);
    expect(fromAstro(1.99)).toBe(1);
    expect(fromAstro(-0.01)).toBe(-2);
  });
  it('throws on year 0', () => {
    expect(() => toAstro(0)).toThrow(RangeError);
  });
});

describe('addYears (no year 0)', () => {
  it('steps from 1 BC to AD 1', () => {
    expect(addYears(-1, 1)).toBe(1);
    expect(addYears(1, -1)).toBe(-1);
  });
  it('crosses the era boundary by larger offsets', () => {
    expect(addYears(-44, 57)).toBe(14);
    expect(addYears(14, -57)).toBe(-44);
    expect(addYears(-5, 10)).toBe(6);
  });
  it('handles zero offset and non-crossing offsets', () => {
    expect(addYears(117, 0)).toBe(117);
    expect(addYears(-753, 37)).toBe(-716);
  });
});

describe('yearsBetween / spanLength', () => {
  it('44 BC to AD 14 is 57 years, not 58', () => {
    expect(yearsBetween(-44, 14)).toBe(57);
  });
  it('1 BC to AD 1 is one year', () => {
    expect(yearsBetween(-1, 1)).toBe(1);
  });
  it('is signed', () => {
    expect(yearsBetween(14, -44)).toBe(-57);
  });
  it('counts inclusive spans', () => {
    expect(spanLength(-753, -716)).toBe(38);
    expect(spanLength(-1, 1)).toBe(2);
    expect(spanLength(117, 117)).toBe(1);
  });
});

describe('compareYears / isWithin', () => {
  it('orders BC before AD', () => {
    expect(compareYears(-1, 1)).toBeLessThan(0);
    expect(compareYears(-753, -509)).toBeLessThan(0);
  });
  it('checks inclusive containment across the era boundary', () => {
    expect(isWithin(-1, -27, 14)).toBe(true);
    expect(isWithin(14, -27, 14)).toBe(true);
    expect(isWithin(15, -27, 14)).toBe(false);
  });
});

describe('formatYear', () => {
  it('puts BC after and AD before the number', () => {
    expect(formatYear(-753)).toBe('753 BC');
    expect(formatYear(117)).toBe('AD 117');
  });
  it('uses BC for deep prehistory with thousands separators from 10,000', () => {
    expect(formatYear(-3000, { approx: true })).toBe('c. 3000 BC');
    expect(formatYear(-10000)).toBe('10,000 BC');
    expect(formatYear(-300000, { approx: true })).toBe('c. 300,000 BC');
  });
  it('writes round millions in words', () => {
    expect(formatYear(-7000000, { approx: true })).toBe('c. 7 million BC');
    expect(formatYear(-3300000)).toBe('3.3 million BC');
    expect(formatYear(-1760000)).toBe('1,760,000 BC');
  });
});

describe('formatDate', () => {
  it('formats full dates', () => {
    expect(formatDate({ year: -27, month: 1, day: 16 })).toBe('16 January 27 BC');
    expect(formatDate({ year: 117, month: 8, day: 8, approx: true })).toBe('c. 8 August AD 117');
    expect(formatDate({ year: 117, month: 8 })).toBe('August AD 117');
  });
  it('marks traditional dates', () => {
    expect(formatDate({ year: -753, dating: 'traditional' })).toBe('753 BC (traditional date)');
  });
  it('prefers a hand-written display string', () => {
    expect(formatDate({ year: -44, display: 'the Ides of March, 44 BC' })).toBe(
      'the Ides of March, 44 BC',
    );
  });
});

describe('formatSpan', () => {
  it('formats spans within and across eras', () => {
    expect(formatSpan(-753, -716)).toBe('753–716 BC');
    expect(formatSpan(98, 117)).toBe('AD 98–117');
    expect(formatSpan(-27, 14)).toBe('27 BC – AD 14');
    expect(formatSpan(-10000, -3500, { approx: true })).toBe('c. 10,000–3500 BC');
  });
});

describe('parseYear', () => {
  const ok = (input: string, year: number, approx = false) =>
    expect(parseYear(input)).toEqual({ ok: true, year, approx });

  it('accepts the formats the plan lists', () => {
    ok('117', 117);
    ok('AD 117', 117);
    ok('44 BC', -44);
    ok('-44', -44);
    ok('c. 3000 BC', -3000, true);
    ok('10,000 BC', -10000);
  });
  it('accepts common variants', () => {
    ok('117 AD', 117);
    ok('A.D. 117', 117);
    ok('117 CE', 117);
    ok('44 BCE', -44);
    ok('44 B.C.', -44);
    ok('44bc', -44);
    ok('  ca. 500 bc ', -500, true);
    ok('circa 1200', 1200, true);
    ok('+14', 14);
    ok('−44', -44);
  });
  it('rejects year 0 with an explanation', () => {
    const r = parseYear('0');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/no year 0/);
    expect(parseYear('0 BC').ok).toBe(false);
  });
  it('rejects garbage and contradictory signs', () => {
    expect(parseYear('').ok).toBe(false);
    expect(parseYear('banana').ok).toBe(false);
    expect(parseYear('-44 BC').ok).toBe(false);
    expect(parseYear('12.5').ok).toBe(false);
    expect(parseYear('AD -5').ok).toBe(false);
  });
});

describe('dates within a year', () => {
  it('places month and day inside the astronomical year', () => {
    expect(dateToT({ year: -753 })).toBe(-752);
    expect(dateToT({ year: -753, month: 1, day: 1 })).toBe(-752);
    expect(dateToT({ year: -753, month: 4, day: 21 })).toBeCloseTo(-752 + 110 / 365, 10);
    expect(dateToT({ year: 14, month: 12 }, 'end')).toBe(15);
    expect(dateToT({ year: -509 }, 'end')).toBe(-507);
    expect(dateToT({ year: -44, month: 3, day: 15 }, 'end') - dateToT({ year: -44, month: 3, day: 15 })).toBeCloseTo(1 / 365, 10);
  });
  it('round-trips through tToDate', () => {
    for (const d of [{ year: -753, month: 4, day: 21 }, { year: 1939, month: 9, day: 1 }, { year: -44, month: 12, day: 31 }, { year: 1, month: 1, day: 1 }]) {
      expect(tToDate(datePoint(d))).toEqual(d);
    }
  });
  it('formats by precision', () => {
    const t = datePoint({ year: -753, month: 4, day: 21 });
    expect(formatT(t)).toBe('753 BC');
    expect(formatT(t, 'month')).toBe('April 753 BC');
    expect(formatT(t, 'day')).toBe('21 April 753 BC');
  });
});
