/** Display helpers for dates, spans and people. */
import { formatDate, formatSpan, formatYear, yearsBetween, type HistDate } from './years';
import type { Person } from '../data/types';

/** "753–716 BC (traditional dates)", "c. AD 98–117", "16 January 27 BC – 19 August AD 14". */
export function formatRange(start?: HistDate, end?: HistDate): string {
  if (!start) return '';
  const traditional = start.dating === 'traditional' || end?.dating === 'traditional';
  const same = !!end && end.year === start.year && end.month === start.month && end.day === start.day;
  const suffix = traditional ? (!end || same ? ' (traditional date)' : ' (traditional dates)') : '';
  if (!end || same) {
    return `${formatDate({ ...start, dating: undefined })}${suffix}`;
  }
  if (start.display || end.display || start.month || end.month) {
    return `${formatDate({ ...start, dating: undefined })} – ${formatDate({ ...end, dating: undefined })}${suffix}`;
  }
  const approx = Boolean(start.approx || end.approx);
  return `${formatSpan(start.year, end.year, { approx })}${suffix}`;
}

/** "c. 236–183 BC", "born 106 BC", "died 43 BC", "fl. 300 BC" */
export function personDates(p: Person): string {
  const b = p.born;
  const d = p.died;
  if (b && d) {
    const approx = Boolean(b.approx || d.approx);
    const s = formatSpan(b.year, d.year, { approx });
    return b.dating === 'traditional' || d.dating === 'traditional' ? `${s} (trad.)` : s;
  }
  if (b) return `born ${formatDate(b)}`;
  if (d) return `died ${formatDate(d)}`;
  if (p.floruit) return `fl. ${formatSpan(p.floruit.start, p.floruit.end)}`;
  const offs = p.offices ?? [];
  if (offs.length) {
    const first = offs.reduce((a, o) => (yearsBetween(o.start, a) > 0 ? o.start : a), offs[0]!.start);
    return `fl. ${formatYear(first)}`;
  }
  return 'dates unknown';
}

/** Age at death, if both dates are known: a person born in 100 BC and dying in 44 BC was 55 or 56. */
export function ageAtDeath(p: Person): string | null {
  if (!p.born || !p.died) return null;
  const years = yearsBetween(p.born.year, p.died.year);
  if (p.born.month && p.died.month) {
    const hadBirthday = p.died.month > p.born.month || (p.died.month === p.born.month && (p.died.day ?? 1) >= (p.born.day ?? 1));
    return String(hadBirthday ? years : years - 1);
  }
  const approx = p.born.approx || p.died.approx;
  return `${approx ? 'c. ' : ''}${years - 1}–${years}`.replace(/^(c\. )?(\d+)–\2$/, '$1$2');
}

const TYPE_LABELS: Record<string, string> = {
  overview: 'Overview',
  ruler: 'Ruler',
  period: 'Period',
  dynasty: 'Dynasty',
  war: 'War',
  battle: 'Battle',
  siege: 'Siege',
  event: 'Event',
  person: 'Person',
  city: 'City',
  work: 'Work',
  concept: 'Concept',
  economy: 'Economy',
  institution: 'Institution',
  species: 'Human species',
  culture: 'Culture',
  site: 'Site',
};

export function typeLabel(type: string, subtype?: string): string {
  const base = TYPE_LABELS[type] ?? type;
  return subtype ? `${base} · ${subtype.replace(/-/g, ' ')}` : base;
}

export const COMPLETENESS_LABEL: Record<string, string> = {
  full: 'Full entry',
  partial: 'Partial entry: some sections still to be deepened',
  brief: 'Brief entry: to be expanded',
  planned: 'Not yet written',
};

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]!);
}
