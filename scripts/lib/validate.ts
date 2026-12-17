import fs from 'node:fs';
import path from 'node:path';
import Ajv2020, { type ErrorObject, type ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { GEO, ROOT, SCHEMAS } from './paths';
import { walk } from './fsutil';
import type { Corpus, Issue } from './content';
import type { Completeness, EntryFM, PersonFM } from './types';
import { DATE_LINK_RE, extractDateLinks, extractLinks, splitSections, wordCount } from './markdown';
import { isHistYear, toAstro, type HistDate } from '../../src/util/years';
import { LEVEL_RANK, laneBounds } from '../../src/util/depth';

/** Required "## " headings per entry type (PLAN.md 11.2), enforced for full/partial entries. */
export const REQUIRED_SECTIONS: Record<string, string[]> = {
  ruler: [
    'Overview',
    'Background and rise to power',
    'Reign and domestic politics',
    'Wars and foreign policy',
    'Economy, finance and coinage',
    'Law and administration',
    'Building and culture',
    'Religion',
    'Family and succession',
    'Death',
    'Legacy and historiography',
    'Sources and reliability',
  ],
  war: [
    'Overview',
    'Causes',
    'Belligerents and leaders',
    'Course of the war',
    'Economy of the war',
    'Outcome and treaty',
    'Consequences',
    'Sources and reliability',
  ],
  battle: ['Overview', 'Context', 'Forces', 'The battle', 'Aftermath', 'Sources and reliability'],
  siege: ['Overview', 'Context', 'Forces', 'The siege', 'Aftermath', 'Sources and reliability'],
  period: [
    'Overview',
    'Political developments',
    'Society and economy',
    'Culture and religion',
    'Key figures',
    'End of the period',
    'Sources and reliability',
  ],
};
REQUIRED_SECTIONS.dynasty = REQUIRED_SECTIONS.period!;
// Key Republic statesmen are treated as rulers (PLAN.md 11.2).
REQUIRED_SECTIONS.person = REQUIRED_SECTIONS.ruler!;
REQUIRED_SECTIONS.overview = REQUIRED_SECTIONS.period!;

// Prehistory (owner, 2026-12-13): no rulers or written sources, so its own section lists.
REQUIRED_SECTIONS.species = [
  'Overview',
  'Discovery',
  'Anatomy',
  'Time and range',
  'Way of life',
  'Relations to other humans',
  'Sources and reliability',
];
REQUIRED_SECTIONS.culture = [
  'Overview',
  'Time and place',
  'The evidence',
  'Way of life and economy',
  'Technology',
  'Art and belief',
  'End and legacy',
  'Sources and reliability',
];
REQUIRED_SECTIONS.site = ['Overview', 'Discovery and excavation', 'The finds', 'Dating', 'Interpretation', 'Sources and reliability'];

/** Per-lane overrides of REQUIRED_SECTIONS (lane → type → headings). */
export const LANE_SECTIONS: Record<string, Record<string, string[]>> = {
  prehistory: {
    period: [
      'Overview',
      'Climate and environment',
      'Humans and their world',
      'Way of life and economy',
      'Technology',
      'Art and belief',
      'Key sites',
      'End of the period',
      'Sources and reliability',
    ],
  },
};
LANE_SECTIONS.prehistory!.overview = LANE_SECTIONS.prehistory!.period!;

export function requiredSections(lane: string, type: string): string[] | undefined {
  return LANE_SECTIONS[lane]?.[type] ?? REQUIRED_SECTIONS[type];
}

/** Tier B person entries (PLAN.md 20.2). */
export const PERSON_B_SECTIONS = [
  'Overview',
  'Life and career',
  'Role in events',
  'Offices held',
  'Death',
  'Legacy',
  'Sources and reliability',
];

const PLACEHOLDER_RE = /\b(TODO|TBD|FIXME|XXX|lorem ipsum)\b/i;

function compareDates(a: HistDate, b: HistDate): number {
  const d = toAstro(a.year) - toAstro(b.year);
  if (d !== 0) return d;
  return (a.month ?? 0) * 40 + (a.day ?? 0) - ((b.month ?? 0) * 40 + (b.day ?? 0));
}

function formatAjvError(e: ErrorObject): string {
  const where = e.instancePath || '(root)';
  if (e.keyword === 'additionalProperties')
    return `${where}: unknown field "${(e.params as { additionalProperty: string }).additionalProperty}"`;
  if (e.keyword === 'enum')
    return `${where}: must be one of ${(e.params as { allowedValues: unknown[] }).allowedValues.join(', ')}`;
  return `${where}: ${e.message}`;
}

export function createAjv(schemaDir = SCHEMAS): { get: (name: string) => ValidateFunction } {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  for (const f of walk(schemaDir, (p) => p.endsWith('.schema.json'))) {
    ajv.addSchema(JSON.parse(fs.readFileSync(f, 'utf8')));
  }
  return {
    get(name: string) {
      const fn = ajv.getSchema(`https://history-timeline.local/schemas/${name}.schema.json`);
      if (!fn) throw new Error(`Schema not found: ${name}`);
      return fn;
    },
  };
}

export interface ValidationResult {
  issues: Issue[];
  errors: number;
  warnings: number;
}

export function validateCorpus(
  corpus: Corpus,
  opts: { root?: string; schemaDir?: string } = {},
): ValidationResult {
  const root = opts.root ?? ROOT;
  const issues: Issue[] = [...corpus.issues];
  const err = (file: string, message: string) => issues.push({ level: 'error', file, message });
  const warn = (file: string, message: string) => issues.push({ level: 'warning', file, message });
  const ajv = createAjv(opts.schemaDir);

  const check = (schema: string, file: string, data: unknown): boolean => {
    const fn = ajv.get(schema);
    if (fn(data)) return true;
    // oneOf errors are noisy: report the most specific ones.
    const errs = (fn.errors ?? []).filter((e) => e.keyword !== 'oneOf' && e.keyword !== 'if');
    for (const e of errs.slice(0, 8)) err(file, `schema: ${formatAjvError(e)}`);
    if (errs.length === 0) err(file, 'schema: does not match any allowed shape');
    return false;
  };

  // ---------- schema validation ----------
  if (corpus.lanes) check('lanes', corpus.lanes.file, corpus.lanes.data);
  if (corpus.tags) check('vocabulary', corpus.tags.file, corpus.tags.data);
  if (corpus.roles) check('vocabulary', corpus.roles.file, corpus.roles.data);
  if (corpus.glossary) check('glossary', corpus.glossary.file, corpus.glossary.data);
  for (const o of corpus.offices) check('offices', o.file, o.data);
  for (const e of corpus.entries) check('entry', e.file, e.data);
  for (const p of corpus.people) check('person', p.file, p.data);
  for (const r of corpus.references) check('reference', r.file, r.data);
  for (const f of corpus.fiction) check('fiction', f.file, f.data);
  for (const mf of corpus.markerFiles) check('markers', mf.file, mf.data);
  for (const pf of corpus.placeFiles) check('places', pf.file, pf.data);
  for (const s of corpus.stories) check('story', s.file, s.data);
  for (const k of corpus.keyframes) check('keyframe', k.file, k.data);
  for (const rf of corpus.realmFiles) check('realms', rf.file, rf.data);
  for (const rf of corpus.relationFiles) check('relations', rf.file, rf.data);

  // ---------- id registries ----------
  const registry = <I extends { file: string; data: { id?: unknown } }>(
    items: I[],
    what: string,
  ) => {
    const map = new Map<string, I>();
    for (const it of items) {
      const id = it.data?.id;
      if (typeof id !== 'string') continue;
      const prev = map.get(id);
      if (prev) err(it.file, `Duplicate ${what} id "${id}" (also in ${prev.file})`);
      else map.set(id, it);
    }
    return map;
  };

  const lanesData = corpus.lanes?.data;
  const groups = new Set((lanesData?.groups ?? []).map((g) => g.id));
  const lanes = registry(
    (lanesData?.lanes ?? []).map((l) => ({ file: corpus.lanes!.file, data: l })),
    'lane',
  );
  const tags = new Set((corpus.tags?.data ?? []).map((t) => t.id));
  const roles = new Set((corpus.roles?.data ?? []).map((r) => r.id));
  const terms = new Set<string>();
  for (const g of corpus.glossary?.data ?? []) {
    if (terms.has(g.id)) err(corpus.glossary!.file, `Duplicate glossary id "${g.id}"`);
    terms.add(g.id);
  }
  const entries = registry(corpus.entries, 'entry');
  const people = registry(corpus.people, 'person');
  const references = registry(corpus.references, 'reference');
  const fiction = registry(corpus.fiction, 'fiction');
  const markers = registry(corpus.markers, 'marker');
  const places = registry(corpus.places, 'place');
  registry(corpus.stories, 'story');
  // References and fiction share one namespace so an id can never be ambiguous.
  for (const [id, f] of fiction)
    if (references.has(id)) err(f.file, `Id "${id}" is used in both references and fiction.`);
  // Entries and people are linked by different syntaxes, but a shared id would confuse search and deep links.
  for (const [id, p] of people)
    if (entries.has(id)) err(p.file, `Person id "${id}" is also an entry id.`);

  const offices = new Map<string, string>(); // "lane/office" → file
  for (const of of corpus.offices) {
    if (of.data?.lane && !lanes.has(of.data.lane)) err(of.file, `Unknown lane "${of.data.lane}"`);
    for (const o of of.data?.offices ?? []) {
      const key = `${of.data.lane}/${o.id}`;
      if (offices.has(key)) err(of.file, `Duplicate office "${key}"`);
      offices.set(key, of.file);
    }
  }

  const keyframeSet = new Set(corpus.keyframes.map((k) => `${k.lane}/${k.year}`));

  // ---------- lanes ----------
  for (const [id, l] of lanes) {
    const lane = l.data;
    if (!groups.has(lane.group)) err(l.file, `Lane "${id}": unknown group "${lane.group}"`);
    if (lane.overviewEntry && !entries.has(lane.overviewEntry))
      err(l.file, `Lane "${id}": overviewEntry "${lane.overviewEntry}" not found`);
    for (const s of lane.successors ?? [])
      if (!lanes.has(s)) err(l.file, `Lane "${id}": successor lane "${s}" not found`);
    if (
      lane.end &&
      isHistYear(lane.start?.year) &&
      isHistYear(lane.end.year) &&
      compareDates(lane.start, lane.end) > 0
    )
      err(l.file, `Lane "${id}": start is after end`);
    // Depth ranges: in order, not overlapping, at least partly inside the lane.
    const [la, lb] = laneBounds(lane);
    let prevTo = -Infinity;
    for (const r of lane.depth ?? []) {
      const a = toAstro(r.from);
      const b = toAstro(r.to);
      if (b <= a) err(l.file, `Lane "${id}": depth range ${r.from}…${r.to} ends before it starts`);
      if (a < prevTo) err(l.file, `Lane "${id}": depth ranges overlap or are out of order at ${r.from}`);
      if (b <= la || a >= lb) warn(l.file, `Lane "${id}": depth range ${r.from}…${r.to} lies outside the lane's span`);
      prevTo = b;
    }
  }

  // ---------- slices ----------
  {
    const slices = lanesData?.slices ?? [];
    const seen = new Set<string>();
    for (const [i, s] of slices.entries()) {
      if (seen.has(s.id)) err(corpus.lanes!.file, `Slice "${s.id}" is listed twice`);
      seen.add(s.id);
      if (s.end !== undefined && toAstro(s.end) <= toAstro(s.start)) err(corpus.lanes!.file, `Slice "${s.id}": ends before it starts`);
      const next = slices[i + 1];
      if (next && s.end !== next.start) warn(corpus.lanes!.file, `Slice "${s.id}" ends at ${s.end} but the next starts at ${next.start} (gap or overlap)`);
      if (s.end === undefined && next) err(corpus.lanes!.file, `Slice "${s.id}" runs to the present but is not the last slice`);
    }
  }

  // ---------- shared reference/fiction citation checks ----------
  const checkCites = (
    file: string,
    refs: { ref: string }[] | undefined,
    fic: { ref: string }[] | undefined,
  ) => {
    for (const c of refs ?? []) {
      if (references.has(c.ref)) continue;
      if (fiction.has(c.ref))
        err(
          file,
          `references: "${c.ref}" is a FICTION item; list it under fiction:, never references:`,
        );
      else err(file, `references: "${c.ref}" not found in content/references/`);
    }
    for (const c of fic ?? []) {
      if (fiction.has(c.ref)) continue;
      if (references.has(c.ref))
        err(
          file,
          `fiction: "${c.ref}" is a REFERENCE item; list it under references:, not fiction:`,
        );
      else err(file, `fiction: "${c.ref}" not found in content/fiction/`);
    }
  };

  /** Astronomical end year of a lane, for spotting date links to modern discovery dates. */
  const laneEnd = (lane: string | undefined): number | undefined => {
    const end = lane ? lanes.get(lane)?.data.end?.year : undefined;
    return end !== undefined && isHistYear(end) ? toAstro(end) : undefined;
  };

  const checkBodyText = (
    file: string,
    body: string | undefined,
    completeness: Completeness | undefined,
    lane?: string,
  ) => {
    const text = (body ?? '').trim();
    if (completeness === 'planned' && text)
      err(
        file,
        'completeness is "planned" but the file has body text. Set completeness to brief/partial/full.',
      );
    if (text && PLACEHOLDER_RE.test(text))
      err(
        file,
        `Placeholder text found (${PLACEHOLDER_RE.exec(text)![0]}). Write "Little is known." with a reason instead.`,
      );
    for (const link of extractLinks(text)) {
      if (link.kind === 'p' && !people.has(link.id))
        err(file, `[[p:${link.id}]] does not resolve to a person`);
      if (link.kind === 'e' && !entries.has(link.id))
        err(file, `[[e:${link.id}]] does not resolve to an entry`);
      if (link.kind === 't' && !terms.has(link.id))
        err(file, `[[t:${link.id}]] does not resolve to a glossary term`);
      if (link.kind === 'l' && !places.has(link.id))
        err(file, `[[l:${link.id}]] does not resolve to a place`);
    }
    for (const d of extractDateLinks(text)) {
      const dim = d.month ? new Date(Date.UTC(2001, d.month, 0)).getUTCDate() : 31;
      if (d.year === 0) err(file, `${d.raw}: there is no year 0 (use -1 for 1 BC)`);
      else if (d.month !== undefined && (d.month < 1 || d.month > 12)) err(file, `${d.raw}: month must be 1–12`);
      else if (d.day !== undefined && (d.day < 1 || d.day > dim)) err(file, `${d.raw}: invalid day`);
      // Date links are for the events of the lane; a modern discovery or publication date is text.
      const end = laneEnd(lane);
      if (d.year !== 0 && end !== undefined && toAstro(d.year) > end + 500)
        warn(file, `${d.raw}: date link long after the lane ends; discovery and publication dates should be plain text`);
    }
    if (text && /\[\[d:/.test(text.replace(DATE_LINK_RE, '')))
      err(file, 'Malformed date link: use [[d:YEAR]], [[d:YEAR-MM]] or [[d:YEAR-MM-DD]], with an optional |text');
  };

  const checkSections = (file: string, body: string | undefined, required: string[]) => {
    const present = new Set(splitSections(body ?? '').map((s) => s.title.trim().toLowerCase()));
    const missing = required.filter((h) => !present.has(h.toLowerCase()));
    if (missing.length)
      err(file, `Missing required sections: ${missing.map((m) => `"## ${m}"`).join(', ')}`);
  };

  // ---------- entries ----------
  for (const [id, e] of entries) {
    const d: EntryFM = e.data;
    const f = e.file;
    if (!lanes.has(d.lane)) err(f, `Unknown lane "${d.lane}"`);
    const dir = path.basename(path.dirname(f));
    if (dir !== d.lane && dir !== 'threads')
      warn(f, `Entry is in folder "${dir}" but its lane is "${d.lane}"`);
    for (const t of d.tags ?? [])
      if (!tags.has(t)) err(f, `Unknown tag "${t}" (add it to content/tags.yaml first)`);

    if (
      d.start &&
      d.end &&
      isHistYear(d.start.year) &&
      isHistYear(d.end.year) &&
      compareDates(d.start, d.end) > 0
    )
      err(f, 'start is after end');
    if (
      d.born &&
      d.died &&
      isHistYear(d.born.year) &&
      isHistYear(d.died.year) &&
      compareDates(d.born, d.died) > 0
    )
      err(f, 'born is after died');

    if (d.parent) {
      const p = entries.get(d.parent);
      if (!p) err(f, `parent "${d.parent}" not found`);
      else {
        if (p.data.lane !== d.lane) err(f, `parent "${d.parent}" is in another lane`);
        const ps = p.data.start,
          pe = p.data.end;
        if (
          ps &&
          d.start &&
          isHistYear(ps.year) &&
          isHistYear(d.start.year) &&
          compareDates(d.start, ps) < 0
        )
          warn(f, `starts before its parent "${d.parent}"`);
        if (
          pe &&
          d.end &&
          isHistYear(pe.year) &&
          isHistYear(d.end.year) &&
          compareDates(d.end, pe) > 0
        )
          warn(f, `ends after its parent "${d.parent}"`);
      }
    }

    if (d.person) {
      const p = people.get(d.person);
      if (!p) err(f, `person "${d.person}" not found`);
      else if (p.data.entry !== id)
        warn(f, `person "${d.person}" does not point back to this entry (entry: ${id})`);
    }

    const l = d.links;
    for (const k of ['predecessor', 'successor'] as const)
      if (l?.[k] && !entries.has(l[k]!)) err(f, `links.${k} "${l[k]}" not found`);
    for (const r of l?.related ?? []) if (!entries.has(r)) err(f, `links.related "${r}" not found`);
    for (const c of l?.crossovers ?? []) {
      if (!lanes.has(c.lane)) err(f, `crossover lane "${c.lane}" not found`);
      const ce = entries.get(c.entry);
      if (!ce) err(f, `crossover entry "${c.entry}" not found`);
      else if (ce.data.lane !== c.lane)
        err(f, `crossover entry "${c.entry}" is not in lane "${c.lane}"`);
    }
    for (const m of d.markers ?? []) if (!markers.has(m)) err(f, `marker "${m}" not found`);
    if (d.keyframe !== undefined && !keyframeSet.has(`${d.lane}/${d.keyframe}`))
      err(
        f,
        `keyframe ${d.keyframe} not found (expected geo/keyframes/${d.lane}/${d.keyframe}.geojson)`,
      );

    checkCites(f, d.references, d.fiction);
    checkBodyText(f, e.body, d.completeness, d.lane);
    if (d.summary && PLACEHOLDER_RE.test(d.summary)) err(f, 'Placeholder text in summary');

    const required = requiredSections(d.lane, d.type);
    if (d.completeness === 'full' || d.completeness === 'partial') {
      if (required) checkSections(f, e.body, required);
      else checkSections(f, e.body, ['Overview', 'Sources and reliability']);
    } else if (d.completeness === 'brief') {
      checkSections(f, e.body, ['Overview']);
      const wc = wordCount(e.body ?? '');
      if (wc < 150 || wc > 400) warn(f, `brief entry has ${wc} words (target 150–400)`);
    }

    // The lane's depth ranges must not claim more than the entries deliver: an entry lying wholly
    // inside a range must be written at least to that range's level (overviews span the whole lane).
    const laneDepth = lanes.get(d.lane)?.data.depth;
    if (laneDepth && d.type !== 'overview' && isHistYear(d.start?.year)) {
      const a = toAstro(d.start.year);
      const b = d.end && isHistYear(d.end.year) ? toAstro(d.end.year) : a;
      for (const r of laneDepth)
        if (a >= toAstro(r.from) && b <= toAstro(r.to) && LEVEL_RANK[d.completeness] < LEVEL_RANK[r.level])
          warn(f, `lane "${d.lane}" is marked ${r.level} for ${r.from}…${r.to}, but this entry is ${d.completeness}`);
    }
  }

  // ---------- people ----------
  const personIds = (p: PersonFM) =>
    [
      p.family?.father,
      p.family?.mother,
      p.family?.adoptiveFather,
      ...(p.family?.spouses ?? []),
      ...(p.family?.children ?? []),
      ...(p.family?.siblings ?? []),
      ...(p.family?.adoptedChildren ?? []),
      ...(p.relations ?? []).map((r) => r.person),
      ...(p.offices ?? []).map((o) => o.colleague),
    ].filter((x): x is string => typeof x === 'string');

  for (const [id, pr] of people) {
    const p = pr.data;
    const f = pr.file;
    if (!lanes.has(p.lane)) err(f, `Unknown lane "${p.lane}"`);
    for (const r of p.roles ?? [])
      if (!roles.has(r)) err(f, `Unknown role "${r}" (add it to content/roles.yaml first)`);
    for (const t of p.tags ?? []) if (!tags.has(t)) err(f, `Unknown tag "${t}"`);
    if (
      p.born &&
      p.died &&
      isHistYear(p.born.year) &&
      isHistYear(p.died.year) &&
      compareDates(p.born, p.died) > 0
    )
      err(f, 'born is after died');
    for (const ref of personIds(p))
      if (!people.has(ref)) err(f, `person "${ref}" (family/relations/colleague) not found`);
    for (const o of p.offices ?? []) {
      if (!lanes.has(o.lane)) err(f, `office lane "${o.lane}" not found`);
      if (!offices.has(`${o.lane}/${o.office}`))
        err(f, `office "${o.office}" is not defined in content/offices/${o.lane}.yaml`);
      if (
        o.end !== undefined &&
        isHistYear(o.start) &&
        isHistYear(o.end) &&
        toAstro(o.start) > toAstro(o.end)
      )
        err(f, `office "${o.office}": start after end`);
    }
    for (const d of p.deeds ?? [])
      if (d.entry && !entries.has(d.entry)) err(f, `deed entry "${d.entry}" not found`);
    for (const b of p.places?.battles ?? [])
      if (!entries.has(b) && !markers.has(b))
        err(f, `places.battles "${b}" is neither an entry nor a marker`);
    if (p.image?.file && !fs.existsSync(path.join(root, p.image.file)))
      err(f, `image file "${p.image.file}" not found`);
    checkCites(f, p.references, p.fiction);

    const isIndex = f.includes('#');
    if (p.tier === 'D' && !isIndex)
      err(f, 'Tier D records belong in content/people/<lane>/index-*.yaml');
    if (p.tier !== 'D' && isIndex) err(f, `Tier ${p.tier} people need their own Markdown file`);
    if (p.tier === 'A') {
      if (!p.entry) err(f, 'Tier A person needs "entry:" pointing to their full entry');
      else if (!entries.has(p.entry)) err(f, `entry "${p.entry}" not found`);
      else if (entries.get(p.entry)!.data.person !== id)
        warn(f, `entry "${p.entry}" does not point back (person: ${id})`);
    }
    if (p.summary && PLACEHOLDER_RE.test(p.summary)) err(f, 'Placeholder text in summary');
    if (!isIndex) {
      checkBodyText(f, pr.body, p.completeness, p.lane);
      if (p.completeness !== 'planned') {
        const wc = wordCount(pr.body ?? '');
        if (p.tier === 'B') {
          if (p.completeness === 'full' || p.completeness === 'partial')
            checkSections(f, pr.body, PERSON_B_SECTIONS);
          if (wc < 400 || wc > 1500)
            warn(f, `Tier B person entry has ${wc} words (target 400–1500)`);
        }
        if (p.tier === 'C' && (wc < 50 || wc > 250))
          warn(f, `Tier C card has ${wc} words (target 50–250)`);
      }
    }
  }

  // ---------- catalogs ----------
  for (const [, it] of fiction) {
    if (it.data.content?.pornographic !== false)
      err(it.file, 'Fiction item must have content.pornographic: false (PLAN.md 12.2)');
  }
  for (const [, it] of [...references, ...fiction]) {
    const pc = it.data.periodCovered;
    if (pc && isHistYear(pc.start) && isHistYear(pc.end) && toAstro(pc.start) > toAstro(pc.end))
      err(it.file, 'periodCovered: start after end');
  }

  // ---------- markers ----------
  for (const [, m] of markers) {
    const d = m.data;
    if (d.lane && !lanes.has(d.lane)) err(m.file, `Unknown lane "${d.lane}"`);
    if (d.entry && !entries.has(d.entry)) err(m.file, `entry "${d.entry}" not found`);
    for (const t of d.tags ?? []) if (!tags.has(t)) err(m.file, `Unknown tag "${t}"`);
    for (const [side, ids] of Object.entries(d.commanders ?? {}))
      for (const pid of ids)
        if (!people.has(pid)) err(m.file, `commander "${pid}" (${side}) not found`);
    for (const c of d.capitalOf ?? [])
      if (!lanes.has(c.lane)) err(m.file, `capitalOf lane "${c.lane}" not found`);
    if (
      d.start &&
      d.end &&
      isHistYear(d.start.year) &&
      isHistYear(d.end.year) &&
      compareDates(d.start, d.end) > 0
    )
      err(m.file, 'start is after end');
  }

  // ---------- stories ----------
  for (const s of corpus.stories) {
    const d = s.data;
    if (!lanes.has(d.lane)) err(s.file, `Unknown lane "${d.lane}"`);
    const seen = new Set<string>();
    for (const c of d.chapters ?? []) {
      if (!entries.has(c.entry)) err(s.file, `chapter entry "${c.entry}" not found`);
      if (seen.has(c.entry)) warn(s.file, `chapter entry "${c.entry}" appears twice`);
      seen.add(c.entry);
    }
    for (const x of d.endings?.successors ?? [])
      if (!lanes.has(x)) err(s.file, `successor lane "${x}" not found`);
  }

  // ---------- keyframes ----------
  for (const k of corpus.keyframes) {
    if (!lanes.has(k.lane)) err(k.file, `Keyframe folder "${k.lane}" is not a lane id`);
    const feats =
      (k.data as { features?: { properties?: { year?: number; lane?: string } }[] }).features ?? [];
    for (const ft of feats) {
      if (ft.properties?.year !== undefined && ft.properties.year !== k.year)
        err(k.file, `feature year ${ft.properties.year} does not match file name ${k.year}`);
    }
    if (k.until !== undefined) {
      if (k.until <= k.year) err(k.file, `until ${k.until} must be after the keyframe year ${k.year}`);
      const next = corpus.keyframes.filter((o) => o.lane === k.lane && o.year > k.year).sort((a, b) => a.year - b.year)[0];
      if (next && next.year < k.until)
        err(k.file, `until ${k.until} is after the next keyframe (${next.year}); a keyframe already ends where the next begins`);
    }
  }

  // ---------- realms and relations (country windows) ----------
  const realms = registry(corpus.realms, 'realm');
  /** Astronomical [start, end) of a realm; an open end runs to the far future. */
  const realmSpan = (id: string): [number, number] | null => {
    const r = realms.get(id)?.data;
    if (!r || !isHistYear(r.start?.year)) return null;
    const end = r.end && isHistYear(r.end.year) ? toAstro(r.end.year) + 1 : Infinity;
    return [toAstro(r.start.year), end];
  };
  const realmAt = (id: string, year: number) => {
    const sp = realmSpan(id);
    return !sp || (toAstro(year) >= sp[0] - 1 && toAstro(year) < sp[1] + 1);
  };
  for (const [id, r] of realms) {
    const d = r.data;
    if (d.lane && !lanes.has(d.lane)) err(r.file, `realm "${id}": unknown lane "${d.lane}"`);
    if (d.entry && !entries.has(d.entry)) err(r.file, `realm "${id}": entry "${d.entry}" not found`);
    for (const m of d.members ?? []) if (!realms.has(m)) err(r.file, `realm "${id}": member "${m}" is not a realm`);
    if (d.members?.length && d.kind !== 'group' && d.kind !== 'league')
      warn(r.file, `realm "${id}": members are listed but kind is "${d.kind}" (use group or league)`);
    for (const c of d.capitals ?? []) if (!markers.has(c.marker)) err(r.file, `realm "${id}": capital marker "${c.marker}" not found`);
    for (const o of d.leaderOffices ?? [])
      if (!d.lane || !offices.has(`${d.lane}/${o}`)) err(r.file, `realm "${id}": leader office "${o}" is not an office of lane "${d.lane}"`);
    for (const n of d.mapNames ?? [])
      if (corpus.basemapNames && !corpus.basemapNames.has(n)) err(r.file, `realm "${id}": "${n}" is not a historical-basemaps polygon name`);
    if (d.start && d.end && isHistYear(d.start.year) && isHistYear(d.end.year) && compareDates(d.start, d.end) > 0)
      err(r.file, `realm "${id}": start is after end`);
  }
  for (const [id, e] of entries) {
    const realm = e.data.realm;
    if (!realm) continue;
    if (!realms.has(realm)) err(e.file, `realm "${realm}" not found in content/realms/`);
    else if (e.data.start && isHistYear(e.data.start.year) && !realmAt(realm, e.data.start.year))
      warn(e.file, `${id}: realm "${realm}" does not exist in ${e.data.start.year}`);
  }
  for (const [id, p] of people)
    for (const rg of p.data.reigns ?? []) {
      if (!realms.has(rg.realm)) err(p.file, `${id}: reign realm "${rg.realm}" not found in content/realms/`);
      else if (rg.start && isHistYear(rg.start.year) && !realmAt(rg.realm, rg.start.year))
        warn(p.file, `${id}: realm "${rg.realm}" does not exist in ${rg.start.year}`);
      if (rg.start && rg.end && isHistYear(rg.start.year) && isHistYear(rg.end.year) && compareDates(rg.start, rg.end) > 0)
        err(p.file, `${id}: reign of ${rg.realm} starts after it ends`);
    }
  const relationIds = new Map<string, string>();
  const relations: { file: string; r: import('./types').Relation }[] = [];
  const covered: { lane: string; from: number; to: number }[] = [];
  for (const rf of corpus.relationFiles) {
    for (const c of rf.data?.covers ?? []) {
      if (!lanes.has(c.lane)) err(rf.file, `covers: unknown lane "${c.lane}"`);
      if (isHistYear(c.from) && isHistYear(c.to) && toAstro(c.from) >= toAstro(c.to)) err(rf.file, `covers ${c.lane}: from must be before to`);
      covered.push(c);
    }
    for (const r of rf.data?.relations ?? []) {
      const where = `${rf.file} (${r.id})`;
      if (relationIds.has(r.id)) err(where, `Duplicate relation id "${r.id}" (also in ${relationIds.get(r.id)})`);
      relationIds.set(r.id, rf.file);
      relations.push({ file: where, r });
      for (const pid of r.parties ?? []) {
        if (!realms.has(pid)) err(where, `party "${pid}" is not a realm (content/realms/)`);
        else if (r.start && isHistYear(r.start.year) && r.end && isHistYear(r.end.year)) {
          const sp = realmSpan(pid);
          if (sp && (toAstro(r.end.year) + 1 < sp[0] - 1 || toAstro(r.start.year) > sp[1] + 1))
            warn(where, `party "${pid}" does not exist during ${r.start.year}…${r.end.year}`);
        }
      }
      if (r.type === 'subject' && r.parties?.length !== 2) err(where, 'a subject relation has exactly two parties: [overlord, subject]');
      if (r.start && r.end && isHistYear(r.start.year) && isHistYear(r.end.year) && compareDates(r.start, r.end) > 0)
        err(where, 'start is after end');
      if (r.entry && !entries.has(r.entry)) err(where, `entry "${r.entry}" not found`);
      for (const pid of r.people ?? []) if (!people.has(pid)) err(where, `person "${pid}" not found`);
      checkCites(where, r.references, undefined);
    }
  }
  /** Is there a subject or alliance relation tying realm to overlord in the given year? */
  const tiedIn = (overlord: string, realm: string, year: number) =>
    relations.some(
      ({ r }) =>
        (r.type === 'subject' ? r.parties[0] === overlord && r.parties[1] === realm : r.type !== 'war' && r.parties.includes(overlord) && r.parties.includes(realm)) &&
        toAstro(r.start.year) <= toAstro(year) + 25 &&
        toAstro(year) <= toAstro(r.end.year) + 25,
    );
  for (const k of corpus.keyframes) {
    const feats = (k.data as { features?: { properties?: { realm?: string; of?: string; status?: string } }[] }).features ?? [];
    for (const ft of feats) {
      const pr = ft.properties ?? {};
      if (pr.realm && !realms.has(pr.realm)) err(k.file, `feature realm "${pr.realm}" not found in content/realms/`);
      else if (pr.realm && !realmAt(pr.realm, k.year)) warn(k.file, `feature realm "${pr.realm}" does not exist in ${k.year}`);
      if (pr.of && !realms.has(pr.of)) err(k.file, `feature of "${pr.of}" not found in content/realms/`);
      if (pr.of && pr.status === 'core') warn(k.file, `feature with of "${pr.of}" has status core`);
      const laneCovered = covered.some((c) => c.lane === k.lane && toAstro(c.from) <= toAstro(k.year) && toAstro(k.year) <= toAstro(c.to));
      if (pr.of && pr.realm && laneCovered && realms.has(pr.of) && !tiedIn(pr.of, pr.realm, k.year))
        warn(k.file, `${pr.realm} is drawn as ${pr.status} of ${pr.of} in ${k.year}, but no relation between them covers that year`);
    }
  }

  // ---------- places ----------
  for (const [, pl] of places) {
    const d = pl.data;
    if (d.lane && !lanes.has(d.lane)) err(pl.file, `Unknown lane "${d.lane}"`);
    if (d.marker && !markers.has(d.marker)) err(pl.file, `marker "${d.marker}" not found`);
    if (d.entry && !entries.has(d.entry)) err(pl.file, `entry "${d.entry}" not found`);
    checkBodyText(pl.file, d.description, 'full');
  }

  // ---------- glossary ----------
  for (const g of corpus.glossary?.data ?? []) {
    if (g.entry && !entries.has(g.entry)) err(corpus.glossary!.file, `"${g.id}": entry "${g.entry}" not found`);
    if (PLACEHOLDER_RE.test(g.definition ?? '')) err(corpus.glossary!.file, `"${g.id}": placeholder text`);
    else checkBodyText(`${corpus.glossary!.file} (${g.id})`, g.definition, 'full');
  }

  // ---------- snapshot-border lane mapping ----------
  if (corpus.laneMapping) {
    const lmFile = corpus.laneMapping.file;
    const seenNames = new Map<string, string>();
    for (const [lane, names] of Object.entries(corpus.laneMapping.data ?? {})) {
      if (!lanes.has(lane)) err(lmFile, `Unknown lane "${lane}"`);
      if (!Array.isArray(names)) {
        err(lmFile, `"${lane}" must be a list of polygon names`);
        continue;
      }
      for (const n of names) {
        if (corpus.basemapNames && !corpus.basemapNames.has(n))
          err(lmFile, `"${n}" (${lane}) is not a historical-basemaps polygon name`);
        const prev = seenNames.get(n);
        if (prev) err(lmFile, `"${n}" is mapped to both "${prev}" and "${lane}"`);
        seenNames.set(n, lane);
      }
    }
  }

  // ---------- hidden snapshot polygons ----------
  if (corpus.snapshotHide) {
    const shFile = corpus.snapshotHide.file;
    const idxPath = path.join(GEO, 'historical-basemaps', 'index.json');
    const idx = fs.existsSync(idxPath)
      ? (JSON.parse(fs.readFileSync(idxPath, 'utf8')) as { years: { year: number; file: string; names: string[] }[] })
      : null;
    // The dataset's own name list leaves out a few polygons (e.g. "Italy" in 300 BC): read the file.
    const topoNames = (file: string): Set<string> => {
      const f = path.join(GEO, 'historical-basemaps', file);
      if (!fs.existsSync(f)) return new Set();
      const topo = JSON.parse(fs.readFileSync(f, 'utf8')) as {
        objects: Record<string, { geometries?: { properties?: { NAME?: string | null } }[] }>;
      };
      return new Set(
        Object.values(topo.objects).flatMap((o) => (o.geometries ?? []).map((g) => g.properties?.NAME ?? '')),
      );
    };
    const list = corpus.snapshotHide.data;
    if (!Array.isArray(list)) err(shFile, 'must be a list of { snapshot, name, reason }');
    else
      for (const h of list) {
        if (!h || typeof h.snapshot !== 'number' || typeof h.name !== 'string' || !h.reason?.trim()) {
          err(shFile, `each entry needs snapshot (a year), name and reason: ${JSON.stringify(h)}`);
          continue;
        }
        const y = idx?.years.find((x) => x.year === h.snapshot);
        if (idx && !y) err(shFile, `there is no ${h.snapshot} snapshot`);
        else if (y && !y.names.includes(h.name) && !topoNames(y.file).has(h.name))
          err(shFile, `the ${h.snapshot} snapshot has no polygon "${h.name}"`);
        if (h.outsideLane !== undefined && typeof h.outsideLane !== 'boolean')
          err(shFile, `${h.snapshot} "${h.name}": outsideLane must be true or false`);
        if (!h.outsideLane) continue;
        // Hidden only outside its lane's years: it needs a lane, and the lane must begin or end while
        // the snapshot is shown (until the next snapshot), or the entry does nothing.
        const laneId = Object.entries(corpus.laneMapping?.data ?? {}).find(([, ns]) => ns.includes(h.name))?.[0];
        const lane = laneId ? lanes.get(laneId)?.data : undefined;
        if (!lane) {
          err(shFile, `${h.snapshot} "${h.name}": outsideLane needs a polygon mapped to a lane in geo/lane-mapping.yaml`);
          continue;
        }
        const next = idx?.years.map((x) => x.year).filter((x) => x > h.snapshot).sort((a, b) => a - b)[0];
        const from = toAstro(h.snapshot);
        const to = next !== undefined ? toAstro(next) : Infinity;
        const a = lane.start ? toAstro(lane.start.year) : -Infinity;
        const b = lane.end ? toAstro(lane.end.year) + 1 : Infinity;
        if (a <= from && to <= b)
          warn(shFile, `${h.snapshot} "${h.name}": outsideLane has no effect, the ${laneId} lane exists for all the years this snapshot is shown`);
      }
  }

  const errors = issues.filter((i) => i.level === 'error').length;
  return { issues, errors, warnings: issues.length - errors };
}

export function printIssues(
  result: ValidationResult,
  out: (s: string) => void = console.log,
): void {
  const byFile = new Map<string, Issue[]>();
  for (const i of result.issues) byFile.set(i.file, [...(byFile.get(i.file) ?? []), i]);
  for (const [file, list] of [...byFile].sort(([a], [b]) => a.localeCompare(b))) {
    out(file);
    for (const i of list) out(`  ${i.level === 'error' ? 'ERROR  ' : 'warning'} ${i.message}`);
  }
}
