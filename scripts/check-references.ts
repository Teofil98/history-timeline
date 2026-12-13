/*
 * npm run check:references — reports reference/fiction coverage gaps (PLAN.md 12.4).
 * A report, not a gate: always exits 0 unless the content cannot be loaded.
 */
import { loadCorpus } from './lib/content';
import type { CatalogItem, EntryFM } from './lib/types';
import { isHistYear, toAstro } from '../src/util/years';

const corpus = loadCorpus();
const refs = new Map(corpus.references.map((r) => [r.data.id, r.data]));
const fics = new Map(corpus.fiction.map((f) => [f.data.id, f.data]));
const ROME_DEEP = new Set([
  'ruler',
  'war',
  'period',
  'dynasty',
  'overview',
  'economy',
  'institution',
  'event',
  'person',
  'concept',
]);
const BATTLE = new Set(['battle', 'siege']);
// Prehistory: excavation reports and scientific papers take the place of ancient texts.
const PREHISTORY_DEEP = new Set(['overview', 'period', 'species', 'culture', 'event', 'concept']);
const PREHISTORY_SITE = new Set(['site']);

interface Counts {
  ancient: number;
  research: number;
  scholarly: number;
  popular: number;
  documentary: number;
  video: number;
  fiction: number;
  any: number;
}

function count(d: EntryFM): Counts {
  const c: Counts = {
    ancient: 0,
    research: 0,
    scholarly: 0,
    popular: 0,
    documentary: 0,
    video: 0,
    fiction: 0,
    any: 0,
  };
  for (const cite of d.references ?? []) {
    const r = refs.get(cite.ref);
    if (!r) continue;
    c.any++;
    if (r.kind === 'book') c[(r.category as 'ancient' | 'scholarly' | 'popular') ?? 'scholarly']++;
    else if (r.kind === 'article') c[r.category === 'research' ? 'research' : 'scholarly']++;
    else if (r.kind === 'documentary') c.documentary++;
    else if (r.kind === 'video') c.video++;
  }
  c.fiction = (d.fiction ?? []).filter((x) => fics.has(x.ref)).length;
  return c;
}

function overlaps(item: CatalogItem, d: EntryFM): boolean {
  const pc = item.periodCovered;
  if (!pc || !d.start || !isHistYear(d.start.year)) return false;
  const s = toAstro(d.start.year);
  const e = d.end && isHistYear(d.end.year) ? toAstro(d.end.year) : s;
  return toAstro(pc.start) <= e && toAstro(pc.end) >= s;
}

let gaps = 0;
let planned = 0;
const lines: string[] = [];
for (const e of corpus.entries) {
  const d = e.data;
  if (d.completeness === 'planned') {
    planned++;
    continue;
  }
  const c = count(d);
  const missing: string[] = [];
  const optional: string[] = [];
  if (d.lane === 'rome' && ROME_DEEP.has(d.type)) {
    if (!c.ancient) missing.push('ancient source (if one exists)');
    if (!c.scholarly) missing.push('scholarly');
    if (!c.popular) missing.push('popular');
    if (!c.documentary) optional.push('documentary');
    if (!c.video) optional.push('video/lecture/podcast');
    if (!c.fiction) optional.push('fiction');
  } else if (d.lane === 'prehistory' && PREHISTORY_DEEP.has(d.type)) {
    if (!c.research) missing.push('research article (primary evidence)');
    if (!c.scholarly) missing.push('scholarly book or review article');
    if (!c.popular) missing.push('popular');
    if (!c.documentary) optional.push('documentary');
    if (!c.video) optional.push('video/lecture/podcast');
    if (!c.fiction) optional.push('fiction');
  } else if (d.lane === 'prehistory' && PREHISTORY_SITE.has(d.type)) {
    if (!c.research) missing.push('research article (excavation or dating report)');
    if (!c.scholarly) missing.push('scholarly book or review article');
  } else if (d.lane === 'rome' && BATTLE.has(d.type)) {
    if (!c.ancient) missing.push('ancient source');
    if (!c.scholarly) missing.push('scholarly');
  } else if (!c.any) {
    missing.push('at least 1 reference of any kind');
  }
  const attached = new Set([...(d.references ?? []), ...(d.fiction ?? [])].map((x) => x.ref));
  const candidates = [...refs.values(), ...fics.values()]
    .filter((it) => !attached.has(it.id) && overlaps(it, d))
    .map((it) => it.id);
  if (missing.length || optional.length || candidates.length) {
    lines.push(`${d.id}  (${e.file})`);
    if (missing.length) {
      gaps++;
      lines.push(`  MISSING   ${missing.join(', ')}`);
    }
    if (optional.length)
      lines.push(`  none yet  ${optional.join(', ')} (add only if a good one exists)`);
    if (candidates.length)
      lines.push(
        `  consider  ${candidates.join(', ')} (period overlaps; attach only if it really covers this entry)`,
      );
  }
}
console.log(lines.join('\n') || 'No gaps.');
console.log(
  `\n${corpus.entries.length - planned} written entries checked, ${gaps} with missing required categories; ${planned} planned entries skipped.`,
);
