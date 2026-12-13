/** Helpers for the story book and the Coverage view: slices, story spans, depth summaries. */
import { data, spanOf } from '../data/store.svelte';
import { laneBounds, sliceBounds, type DepthRange, type Slice } from '../util/depth';
import { formatSpan, formatYear, fromAstro } from '../util/years';
import type { Lane, Story } from '../data/types';

/** "c. 3500–2000 BC", "500 BC – AD 200", "since AD 1800". */
export function sliceYears(s: Slice): string {
  if (s.end === undefined) return `since ${formatYear(s.start)}`;
  return formatSpan(s.start, s.end, { approx: s.end < -1000 });
}

/** A short year for narrow column heads: "7 Ma", "3500 BC", "AD 200", "today". */
export function shortYear(y: number | undefined): string {
  if (y === undefined) return 'today';
  if (y <= -1_000_000) return `${-y / 1_000_000} Ma`;
  return formatYear(y);
}

/** Chapters with their spans, leaving out overview chapters (they span the whole lane). */
export function chapterSpans(s: Story): { i: number; a: number; b: number }[] {
  const out: { i: number; a: number; b: number }[] = [];
  s.chapters.forEach((ch, i) => {
    const e = data.entryById.get(ch.entry);
    if (!e || e.type === 'overview') return;
    const [a, b] = spanOf(e);
    if (Number.isFinite(a)) out.push({ i, a, b });
  });
  return out;
}

/** The years a story covers, from its chapters (astronomical, end exclusive). */
export function storySpan(s: Story): [number, number] | null {
  const spans = chapterSpans(s);
  if (!spans.length) {
    const lane = data.laneById.get(s.lane);
    return lane ? laneBounds(lane) : null;
  }
  return [Math.min(...spans.map((x) => x.a)), Math.max(...spans.map((x) => x.b))];
}

export function storyYears(s: Story): string {
  const sp = storySpan(s);
  if (!sp) return '';
  return formatSpan(fromAstro(Math.floor(sp[0])), fromAstro(Math.ceil(sp[1]) - 1));
}

/** Indices of a story's chapters that fall (at least partly) inside a slice. */
export function chaptersInSlice(s: Story, slice: Slice): number[] {
  const [a, b] = sliceBounds(slice);
  return chapterSpans(s)
    .filter((c) => c.a < b && c.b > a)
    .map((c) => c.i);
}

const LEVEL_WORD: Record<DepthRange['level'], string> = {
  full: 'Full depth',
  partial: 'Partly full',
  brief: 'Brief',
};

/** "Full depth 753–264 BC" · "Brief c. 4000–2000 BC" · "Not yet written". */
export function depthSummary(l: Lane): string {
  const parts = (l.depth ?? []).map((r) => `${LEVEL_WORD[r.level]} ${formatSpan(r.from, r.to)}`);
  return parts.length ? parts.join(' · ') : 'Not yet written';
}
