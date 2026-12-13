/** Cross-view navigation: entries, people, stories. */
import { app } from './app.svelte';
import { data, personSpan, spanOf } from '../data/store.svelte';
import { tToU } from '../timeline/scale';
import { datePoint, toAstro } from '../util/years';
import type { Crossover } from '../data/types';

/**
 * Open an entry in the reading panel. The year stays where it is if it falls inside the
 * entry's span; otherwise it jumps to the entry's start (see DECISIONS.md).
 */
export function openEntry(id: string, opts: { fly?: boolean; section?: string } = {}): void {
  const e = data.entryById.get(id);
  if (!e) return;
  app.openEntry(id, { section: opts.section });
  const [a, b] = spanOf(e);
  if (!(app.t >= a && app.t < b)) app.setDate(e.start);
  if (opts.fly && e.mapView) app.requestFlyTo(e.mapView.center, e.mapView.zoom);
}

export function openPerson(id: string, ev?: MouseEvent): void {
  if (!data.personById.has(id)) return;
  app.openPerson(id, ev ? { x: ev.clientX, y: ev.clientY } : undefined);
}

/** Show a person's lifespan on the timeline and expand their lane's People row. */
export function showPersonOnTimeline(id: string): void {
  const p = data.personById.get(id);
  if (!p) return;
  const span = personSpan(p);
  if (!span) return;
  if (!app.peopleLanes.includes(p.lane)) app.peopleLanes = [...app.peopleLanes, p.lane];
  app.drawerOpen = true;
  const [a, b] = span;
  const pad = Math.max(10, (b - a) * 0.4);
  app.viewU0 = tToU(a - pad);
  app.viewU1 = tToU(b + pad);
  app.setT((a + b) / 2);
}

/** Fly to a person's places: birthplace, battles, else their lane's overview view. */
export function showPersonOnMap(id: string): void {
  const p = data.personById.get(id);
  if (!p) return;
  const coords: [number, number][] = [];
  if (p.places?.bornAt) coords.push(p.places.bornAt);
  if (p.places?.diedAt) coords.push(p.places.diedAt);
  for (const b of p.places?.battles ?? []) {
    const m = data.markerById.get(b) ?? data.markers.find((x) => x.entry === b);
    if (m?.location) coords.push([m.location.lon, m.location.lat]);
  }
  if (p.entry) {
    const e = data.entryById.get(p.entry);
    if (e?.mapView && !coords.length) return app.requestFlyTo(e.mapView.center, e.mapView.zoom);
  }
  if (coords.length) {
    const lon = coords.reduce((s, c) => s + c[0], 0) / coords.length;
    const lat = coords.reduce((s, c) => s + c[1], 0) / coords.length;
    const spread = Math.max(...coords.map((c) => Math.hypot(c[0] - lon, c[1] - lat)), 1);
    app.requestFlyTo([lon, lat], Math.min(24, Math.max(3, 40 / spread)));
  }
}

/** Default map zoom when showing a place, by kind (64 is the maximum). */
const PLACE_ZOOM: Record<string, number> = { hill: 64, building: 64, district: 64, site: 48, island: 64, town: 36, city: 30, lake: 30, mountain: 30, road: 16, river: 12, region: 8, people: 8 };

/** Fly the map to a place and pin it. */
export function showPlace(id: string): void {
  const p = data.placeById.get(id);
  if (!p?.location) return;
  app.placePin = id;
  app.requestFlyTo([p.location.lon, p.location.lat], p.zoom ?? PLACE_ZOOM[p.kind] ?? 24);
}

// ---------- Story mode ----------

export function chapterYear(storyId: string, index: number): number | null {
  const s = data.storyById.get(storyId);
  const ch = s?.chapters[index];
  if (!ch) return null;
  if (ch.year !== undefined) return ch.year;
  const e = data.entryById.get(ch.entry);
  return e?.start.year ?? null;
}

/** The instant a chapter happens: its own year, else its entry's start date (day precision if known). */
export function chapterT(storyId: string, index: number): number | null {
  const ch = data.storyById.get(storyId)?.chapters[index];
  if (!ch) return null;
  if (ch.year !== undefined) return toAstro(ch.year) + 0.5;
  const e = data.entryById.get(ch.entry);
  return e ? datePoint(e.start) : null;
}

export function goToChapter(storyId: string, index: number, opts: { showEvent?: boolean } = {}): void {
  const s = data.storyById.get(storyId);
  if (!s || !s.chapters.length) return;
  const i = Math.max(0, Math.min(s.chapters.length - 1, index));
  const ch = s.chapters[i]!;
  app.mode = 'story';
  app.storyId = storyId;
  app.chapter = i;
  app.subchapter = -1;
  const e = data.entryById.get(ch.entry);
  if (ch.year !== undefined) app.setYear(ch.year);
  else if (e) app.setDate(e.start);
  if (e) {
    app.openEntry(e.id);
    if (e.mapView) app.requestFlyTo(e.mapView.center, e.mapView.zoom);
  }
  app.storyEventOpen = opts.showEvent ?? true;
}

export function startStory(storyId: string): void {
  // Resume where the reader is: the chapter whose span contains the current year, else 0.
  const s = data.storyById.get(storyId);
  if (!s) return;
  let idx = 0;
  s.chapters.forEach((ch, i) => {
    const e = data.entryById.get(ch.entry);
    if (e && e.type !== 'overview') {
      const [a, b] = spanOf(e);
      if (a <= app.t && app.t < b) idx = i;
    }
  });
  app.returnStack = [];
  goToChapter(storyId, idx);
}

/**
 * Go to a subchapter: an episode inside a chapter. Time moves to its date if it has one (otherwise
 * it stays), the reading panel shows its section and paragraph, and the map flies to its place.
 */
export function goToSubchapter(storyId: string, index: number, sub: number, opts: { showEvent?: boolean } = {}): void {
  const s = data.storyById.get(storyId);
  const ch = s?.chapters[index];
  const sc = ch?.subchapters?.[sub];
  if (!s || !ch || !sc) return;
  if (app.storyId !== storyId || app.chapter !== index || app.mode !== 'story') goToChapter(storyId, index, { showEvent: false });
  app.subchapter = sub;
  if (sc.date) app.setDate(sc.date);
  if (sc.section) app.openEntry(ch.entry, { section: sc.section, find: sc.find });
  else app.openEntry(ch.entry);
  if (sc.place && data.placeById.get(sc.place)?.location) showPlace(sc.place);
  app.storyEventOpen = opts.showEvent ?? true;
}

/** Next stop in the story: the next subchapter of this chapter, else the next chapter. */
export function nextStop(): void {
  if (!app.storyId) return;
  const subs = data.storyById.get(app.storyId)?.chapters[app.chapter]?.subchapters ?? [];
  if (app.subchapter + 1 < subs.length) goToSubchapter(app.storyId, app.chapter, app.subchapter + 1);
  else nextChapter();
}

/** Previous stop: the previous subchapter or the chapter's start, else the previous chapter's last subchapter. */
export function prevStop(): void {
  if (!app.storyId) return;
  if (app.subchapter > 0) return goToSubchapter(app.storyId, app.chapter, app.subchapter - 1);
  if (app.subchapter === 0) return goToChapter(app.storyId, app.chapter);
  const prev = data.storyById.get(app.storyId)?.chapters[app.chapter - 1];
  if (prev?.subchapters?.length) goToSubchapter(app.storyId, app.chapter - 1, prev.subchapters.length - 1);
  else prevChapter();
}

export function nextChapter(): void {
  if (app.storyId) goToChapter(app.storyId, app.chapter + 1);
}

export function prevChapter(): void {
  if (app.storyId) goToChapter(app.storyId, app.chapter - 1);
}

export function isLastChapter(): boolean {
  const s = app.storyId ? data.storyById.get(app.storyId) : null;
  return !!s && app.chapter >= s.chapters.length - 1;
}

/** Switch to another lane's story at a crossover, remembering where to come back. */
export function takeCrossover(c: Crossover): void {
  const story = data.storyByLane.get(c.lane);
  if (!story) {
    openEntry(c.entry, { fly: true });
    return;
  }
  let idx = story.chapters.findIndex((ch) => ch.entry === c.entry);
  if (idx < 0) {
    const t = toAstro(c.year);
    idx = Math.max(0, story.chapters.findIndex((ch) => {
      const e = data.entryById.get(ch.entry);
      if (!e) return false;
      const [a, b] = spanOf(e);
      return a <= t && t < b;
    }));
  }
  if (app.storyId) app.returnStack = [...app.returnStack, { storyId: app.storyId, chapter: app.chapter }];
  goToChapter(story.id, idx);
}

export function returnFromCrossover(): void {
  const last = app.returnStack[app.returnStack.length - 1];
  if (!last) return;
  app.returnStack = app.returnStack.slice(0, -1);
  goToChapter(last.storyId, last.chapter);
}

/** Successor offers at the end of a story: lane ids → their story or overview. */
export function followLane(laneId: string): void {
  const story = data.storyByLane.get(laneId);
  if (story) {
    if (app.storyId) app.returnStack = [...app.returnStack, { storyId: app.storyId, chapter: app.chapter }];
    goToChapter(story.id, 0);
    return;
  }
  const lane = data.laneById.get(laneId);
  if (lane?.overviewEntry) openEntry(lane.overviewEntry, { fly: true });
  else if (lane) app.setYear(lane.start.year);
}

export function exitStory(): void {
  app.mode = 'explore';
  app.storyEventOpen = false;
}

/** Previous/next entry in the current entry's lane (Explore mode ← / →). */
export function stepEntry(dir: 1 | -1): void {
  const cur = app.entryId ? data.entryById.get(app.entryId) : null;
  const lane = cur?.lane ?? 'rome';
  const list = (data.entriesByLane.get(lane) ?? []).filter((e) => e.type !== 'overview');
  if (!list.length) return;
  if (!cur) {
    openEntry(list[0]!.id, { fly: true });
    return;
  }
  const i = list.findIndex((e) => e.id === cur.id);
  const next = list[i + dir];
  if (next) openEntry(next.id, { fly: true });
}

/** Jump to the previous/next point event (battle, siege, event, war start) in a lane. */
export function jumpToEvent(dir: 1 | -1): void {
  const cur = app.entryId ? data.entryById.get(app.entryId) : null;
  const lane = cur?.lane ?? 'rome';
  const starts = (data.entriesByLane.get(lane) ?? [])
    .filter((e) => ['battle', 'siege', 'event', 'war', 'ruler'].includes(e.type))
    .map((e) => ({ t: datePoint(e.start), d: e.start }))
    .sort((a, b) => a.t - b.t);
  const t = app.t;
  const eps = 0.5 / 365;
  const target = dir > 0 ? starts.find((s) => s.t > t + eps) : [...starts].reverse().find((s) => s.t < t - eps);
  if (target) app.setDate(target.d);
}
