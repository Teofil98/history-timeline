/*
 * npm run build:content — compile content/ into public/data/*.json for the browser.
 * Validates first and refuses to write anything if there are errors.
 *   --if-changed   skip the build when content, schemas, geodata and build scripts are unchanged.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCorpus } from './lib/content';
import { printIssues, validateCorpus } from './lib/validate';
import { createRenderer, extractLinks, splitSections, wordCount } from './lib/markdown';
import { hashPaths, walk, writeJson } from './lib/fsutil';
import { GEO, OUT, ROOT } from './lib/paths';
import type { CatalogItem, EntryFM, PersonFM } from './lib/types';
import { formatDate } from '../src/util/years';
import { laneLevel } from '../src/util/depth';

export const CONTENT_INPUTS = [
  'content',
  'schemas',
  'geo',
  'scripts',
  'src/util/years.ts',
  'assets/portraits',
];
const MANIFEST = path.join(OUT, 'manifest.json');

function currentHash(): string {
  return hashPaths(ROOT, CONTENT_INPUTS);
}

export function contentIsStale(): boolean {
  if (!fs.existsSync(MANIFEST)) return true;
  try {
    return JSON.parse(fs.readFileSync(MANIFEST, 'utf8')).contentHash !== currentHash();
  } catch {
    return true;
  }
}

export function buildContent(): boolean {
  const started = Date.now();
  const corpus = loadCorpus();
  const result = validateCorpus(corpus);
  if (result.errors) {
    printIssues(result);
    console.error(
      `\n✗ Content has ${result.errors} error(s); nothing was written. Run "npm run validate" for details.`,
    );
    return false;
  }

  const entryById = new Map(corpus.entries.map((e) => [e.data.id, e]));
  const personById = new Map(corpus.people.map((p) => [p.data.id, p]));
  const placeById = new Map(corpus.places.map((p) => [p.data.id, p.data]));
  const termById = new Map((corpus.glossary?.data ?? []).map((g) => [g.id, g]));
  const md = createRenderer((kind, id) =>
    kind === 'p'
      ? (personById.get(id)?.data.displayName ?? personById.get(id)?.data.name)
      : kind === 'l'
        ? placeById.get(id)?.name
        : kind === 't'
          ? termById.get(id)?.term
          : entryById.get(id)?.data.title,
    formatDate,
  );
  const render = (body: string | undefined) =>
    splitSections(body ?? '').map((s) => ({
      id: s.id,
      title: s.title,
      html: md.render(s.markdown),
    }));

  const fictionById = new Map(corpus.fiction.map((f) => [f.data.id, f.data]));
  const referenceById = new Map(corpus.references.map((r) => [r.data.id, r.data]));

  // Who is mentioned where (people of every tier), in order of first appearance.
  const appearsIn = new Map<string, string[]>();
  const mentions = (body: string | undefined) => [
    ...new Set(
      extractLinks(body ?? '')
        .filter((l) => l.kind === 'p')
        .map((l) => l.id),
    ),
  ];
  const entryPeople = new Map<string, string[]>();
  for (const e of corpus.entries) {
    const ids = mentions(e.body);
    entryPeople.set(e.data.id, ids);
    for (const pid of ids) appearsIn.set(pid, [...(appearsIn.get(pid) ?? []), e.data.id]);
  }

  // ---- entries ----
  const kindsOf = (d: EntryFM) => {
    const refKinds = new Set((d.references ?? []).map((c) => referenceById.get(c.ref)?.kind));
    const ficKinds = new Set((d.fiction ?? []).map((c) => fictionById.get(c.ref)?.kind));
    return {
      hasDocumentary: refKinds.has('documentary'),
      hasVideo: refKinds.has('video'),
      hasNovel: ficKinds.has('novel'),
      hasFilm: ficKinds.has('film') || ficKinds.has('tv-series'),
      hasGame: ficKinds.has('game'),
    };
  };

  const entriesIndex = corpus.entries.map((e) => {
    const d = e.data;
    return {
      id: d.id,
      lane: d.lane,
      type: d.type,
      subtype: d.subtype,
      title: d.title,
      altNames: d.altNames ?? [],
      start: d.start,
      end: d.end,
      born: d.born,
      died: d.died,
      parent: d.parent,
      person: d.person,
      realm: d.realm,
      importance: d.importance,
      tags: d.tags,
      summary: d.summary,
      completeness: d.completeness,
      completenessNote: d.completenessNote,
      confidence: d.confidence,
      mapView: d.mapView,
      keyframe: d.keyframe,
      markers: d.markers ?? [],
      links: d.links ?? {},
      ...kindsOf(d),
    };
  });

  const byLane = new Map<string, unknown[]>();
  for (const e of corpus.entries) {
    const list = byLane.get(e.data.lane) ?? [];
    list.push({
      ...e.data,
      sections: render(e.body),
      people: entryPeople.get(e.data.id) ?? [],
      wordCount: wordCount(e.body ?? ''),
    });
    byLane.set(e.data.lane, list);
  }

  // ---- people ----
  const peopleIndex = corpus.people.map((p) => {
    const d: PersonFM = p.data;
    return {
      ...d,
      references: undefined,
      fiction: undefined,
      hasBody: Boolean(p.body?.trim()),
      appearsIn: appearsIn.get(d.id) ?? [],
    };
  });
  const peopleBodies = new Map<string, Record<string, unknown>>();
  for (const p of corpus.people) {
    if (!p.body?.trim() && !p.data.references && !p.data.fiction) continue;
    const lane = peopleBodies.get(p.data.lane) ?? {};
    lane[p.data.id] = {
      sections: render(p.body),
      references: p.data.references ?? [],
      fiction: p.data.fiction ?? [],
    };
    peopleBodies.set(p.data.lane, lane);
  }

  // ---- write ----
  fs.rmSync(OUT, { recursive: true, force: true });
  // Lanes carry their depth ranges; the overall completeness is derived here (src/util/depth.ts).
  writeJson(path.join(OUT, 'lanes.json'), {
    ...corpus.lanes!.data,
    lanes: corpus.lanes!.data.lanes.map((l) => ({ ...l, completeness: laneLevel(l) })),
  });
  writeJson(path.join(OUT, 'tags.json'), corpus.tags!.data);
  writeJson(path.join(OUT, 'roles.json'), corpus.roles!.data);
  writeJson(
    path.join(OUT, 'glossary.json'),
    (corpus.glossary?.data ?? []).map((g) => ({ ...g, html: md.renderInline(g.definition) })),
  );
  writeJson(
    path.join(OUT, 'places.json'),
    corpus.places.map((p) => ({ ...p.data, html: md.renderInline(p.data.description) })),
  );
  writeJson(
    path.join(OUT, 'offices.json'),
    corpus.offices.map((o) => o.data),
  );
  writeJson(path.join(OUT, 'entries-index.json'), entriesIndex);
  for (const [lane, list] of byLane) writeJson(path.join(OUT, 'entries', `${lane}.json`), list);
  writeJson(path.join(OUT, 'people-index.json'), peopleIndex);
  for (const [lane, bodies] of peopleBodies)
    writeJson(path.join(OUT, 'people', `${lane}.json`), bodies);
  writeJson(
    path.join(OUT, 'references.json'),
    corpus.references.map((r) => r.data as CatalogItem),
  );
  writeJson(
    path.join(OUT, 'fiction.json'),
    corpus.fiction.map((f) => f.data as CatalogItem),
  );
  writeJson(
    path.join(OUT, 'markers.json'),
    corpus.markers.map((m) => m.data),
  );
  writeJson(
    path.join(OUT, 'stories.json'),
    corpus.stories.map((s) => s.data),
  );
  writeJson(
    path.join(OUT, 'realms.json'),
    corpus.realms.map((r) => r.data),
  );
  writeJson(path.join(OUT, 'relations.json'), {
    covers: corpus.relationFiles.flatMap((f) => f.data.covers ?? []),
    relations: corpus.relationFiles.flatMap((f) => f.data.relations ?? []),
  });
  writeJson(
    path.join(OUT, 'keyframes-index.json'),
    corpus.keyframes.map((k) => ({
      lane: k.lane,
      year: k.year,
      file: `geo/keyframes/${k.lane}/${k.year}.geojson`,
      ...(k.until !== undefined ? { until: k.until } : {}),
    })),
  );

  // Geodata: copy the prepared (committed) files next to the JSON.
  for (const sub of ['base', 'historical-basemaps', 'keyframes', 'relief', 'threads', 'palaeo']) {
    const src = path.join(GEO, sub);
    for (const f of walk(src)) {
      const dest = path.join(OUT, 'geo', sub, path.relative(src, f));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(f, dest);
    }
  }
  if (corpus.laneMapping) writeJson(path.join(OUT, 'geo', 'lane-mapping.json'), corpus.laneMapping.data);
  writeJson(
    path.join(OUT, 'geo', 'snapshot-hide.json'),
    (corpus.snapshotHide?.data ?? []).map((h) => ({ snapshot: h.snapshot, name: h.name, ...(h.outsideLane ? { outsideLane: true } : {}) })),
  );
  // Portraits (downloaded, resized WebP; credits live on the person records).
  const portraits = path.join(ROOT, 'assets', 'portraits');
  for (const f of walk(portraits, (p) => p.endsWith('.webp'))) {
    const dest = path.join(OUT, 'portraits', path.relative(portraits, f));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(f, dest);
  }

  writeJson(MANIFEST, {
    builtAt: new Date().toISOString(),
    contentHash: currentHash(),
    counts: {
      lanes: corpus.lanes!.data.lanes.length,
      entries: corpus.entries.length,
      people: corpus.people.length,
      references: corpus.references.length,
      fiction: corpus.fiction.length,
      markers: corpus.markers.length,
      stories: corpus.stories.length,
      keyframes: corpus.keyframes.length,
    },
  });
  if (result.warnings) printIssues(result);
  console.log(
    `✓ Content built into public/data in ${Date.now() - started} ms (${result.warnings} warning(s)).`,
  );
  return true;
}

const isMain =
  process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv.includes('--if-changed') && !contentIsStale()) {
    console.log('✓ Content unchanged; skipping build.');
  } else if (!buildContent()) {
    process.exit(1);
  }
}
