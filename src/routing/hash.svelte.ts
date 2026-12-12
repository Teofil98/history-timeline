/**
 * URL hash routing (PLAN.md 6.6): #year=117, #entry=rome-trajan, #story=rome&chapter=42,
 * #entry=rome-trajan&year=106, #person=rome-p-agrippa. Chapters are 1-based in the URL.
 * Entry, story and person changes push history entries; year changes only replace the URL.
 */
import { app } from '../state/app.svelte';
import { data } from '../data/store.svelte';
import { goToChapter } from '../state/nav.svelte';
import { toAstro } from '../util/years';

let applying = false;

export function parseHash(hash: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of hash.replace(/^#/, '').split('&')) {
    if (!part) continue;
    const [k, v = ''] = part.split('=');
    if (k) out[decodeURIComponent(k)] = decodeURIComponent(v);
  }
  return out;
}

export function applyHash(hash: string): void {
  const p = parseHash(hash);
  applying = true;
  try {
    if (p.story && data.storyById.has(p.story)) {
      const ch = Math.max(1, Number(p.chapter ?? 1) || 1) - 1;
      if (app.storyId !== p.story || app.chapter !== ch || app.mode !== 'story') goToChapter(p.story, ch, { showEvent: false });
    } else if (app.mode === 'story' && !p.story) {
      app.mode = 'explore';
    }
    if (p.entry && (data.entryById.has(p.entry) || data.personById.has(p.entry)) && app.entryId !== p.entry) app.openEntry(p.entry);
    if (p.year !== undefined) {
      const y = Number(p.year);
      if (Number.isInteger(y) && y !== 0) app.setT(toAstro(y) + 0.5);
    } else if (p.entry && data.entryById.has(p.entry) && !p.story) {
      app.setYear(data.entryById.get(p.entry)!.start.year);
    }
    if (p.person && data.personById.has(p.person)) app.openPerson(p.person);
  } finally {
    queueMicrotask(() => (applying = false));
  }
}

function buildHash(): string {
  const parts: string[] = [];
  if (app.mode === 'story' && app.storyId) parts.push(`story=${app.storyId}`, `chapter=${app.chapter + 1}`);
  if (app.entryId) parts.push(`entry=${app.entryId}`);
  parts.push(`year=${app.year}`);
  const top = app.windows[app.windows.length - 1];
  if (top) parts.push(`person=${top.personId}`);
  return `#${parts.join('&')}`;
}

/** Call once inside a component (needs an effect context). */
export function useHashRouting(): void {
  let lastStructural = location.hash.replace(/&?year=-?\d+/, '');
  $effect(() => {
    if (!data.ready || !app.routeReady) return; // never overwrite a deep link before it has been applied
    const hash = buildHash();
    if (applying) return;
    if (hash === location.hash) return;
    const structural = hash.replace(/&?year=-?\d+/, '');
    if (structural !== lastStructural) {
      history.pushState(null, '', hash);
      lastStructural = structural;
    } else {
      history.replaceState(null, '', hash);
    }
  });
  const onPop = () => applyHash(location.hash);
  window.addEventListener('popstate', onPop);
  $effect(() => () => window.removeEventListener('popstate', onPop));
}
