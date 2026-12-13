<script lang="ts">
  import Fuse from 'fuse.js';
  import { app } from '../state/app.svelte';
  import { data, personName, personSpan } from '../data/store.svelte';
  import { openEntry, openPerson, showPlace } from '../state/nav.svelte';
  import { formatRange, personDates, typeLabel } from '../util/format';
  import { formatDate } from '../util/years';
  import Icon from '../ui/Icon.svelte';

  type Kind = 'entry' | 'person' | 'place' | 'office' | 'tag' | 'term';
  interface Doc {
    kind: Kind;
    id: string;
    lane?: string;
    title: string;
    names: string[];
    sub: string;
    extra?: string;
  }

  const GROUPS: { kind: Kind; title: string; icon: string }[] = [
    { kind: 'entry', title: 'Entries', icon: 'story' },
    { kind: 'person', title: 'People', icon: 'people' },
    { kind: 'place', title: 'Places and markers', icon: 'marker' },
    { kind: 'office', title: 'Offices', icon: 'offices' },
    { kind: 'tag', title: 'Topics', icon: 'filter' },
    { kind: 'term', title: 'Terms', icon: 'book' },
  ];

  let fuse: Fuse<Doc> | null = null;
  function index(): Fuse<Doc> {
    if (fuse) return fuse;
    const docs: Doc[] = [];
    for (const e of data.entries)
      docs.push({ kind: 'entry', id: e.id, lane: e.lane, title: e.title, names: e.altNames, sub: `${typeLabel(e.type)} · ${formatRange(e.start, e.end)} · ${data.laneById.get(e.lane)?.name ?? ''}`, extra: e.summary });
    for (const p of data.people)
      docs.push({
        kind: 'person',
        id: p.id,
        lane: p.lane,
        title: personName(p),
        names: [p.name, ...(p.altNames ?? []), ...Object.values(p.nameParts ?? {}), p.disambiguation ?? ''].filter(Boolean),
        sub: `${personDates(p)} · ${data.laneById.get(p.lane)?.name ?? ''}${p.confidence === 'unverified' ? ' · unverified' : ''}`,
      });
    for (const m of data.markers)
      docs.push({ kind: 'place', id: m.id, lane: m.lane, title: m.title, names: [], sub: `${m.type}${m.date ? ` · ${formatDate(m.date)}` : ''}` });
    for (const p of data.places)
      if (p.location)
        docs.push({ kind: 'place', id: `gaz:${p.id}`, lane: p.lane, title: p.name, names: p.altNames ?? [], sub: `${p.kind} · ${p.description.replace(/\[\[\w:[^|\]]+\|?([^\]]*)\]\]/g, '$1').slice(0, 90)}` });
    for (const [lane, offices] of data.offices)
      for (const o of offices) docs.push({ kind: 'office', id: `${lane}/${o.id}`, lane, title: o.name, names: [], sub: data.laneById.get(lane)?.name ?? '' });
    for (const t of data.tags) docs.push({ kind: 'tag', id: t.id, title: t.label, names: [t.id], sub: t.description });
    for (const g of data.glossary.values()) docs.push({ kind: 'term', id: g.id, title: g.term, names: [], sub: g.definition.replace(/\[\[\w:[^|\]]+\|?([^\]]*)\]\]/g, '$1').slice(0, 120) });
    fuse = new Fuse(docs, {
      keys: [
        { name: 'title', weight: 3 },
        { name: 'names', weight: 2 },
        { name: 'extra', weight: 0.3 },
      ],
      threshold: 0.34,
      ignoreLocation: true,
      includeScore: true,
    });
    return fuse;
  }

  let query = $state('');
  let active = $state(0);

  const results = $derived.by(() => {
    const q = query.trim();
    if (q.length < 2) return [] as { kind: Kind; title: string; icon: string; docs: Doc[] }[];
    const hits = index().search(q, { limit: 80 });
    return GROUPS.map((g) => ({ ...g, docs: hits.filter((h) => h.item.kind === g.kind).slice(0, 8).map((h) => h.item) })).filter((g) => g.docs.length);
  });
  const flat = $derived(results.flatMap((g) => g.docs));

  function choose(d: Doc) {
    app.searchOpen = false;
    query = '';
    switch (d.kind) {
      case 'entry':
        openEntry(d.id, { fly: true });
        break;
      case 'person': {
        const p = data.personById.get(d.id);
        const span = p && personSpan(p);
        if (span && !(app.t >= span[0] && app.t < span[1])) app.setT((span[0] + span[1]) / 2);
        openPerson(d.id);
        break;
      }
      case 'place': {
        if (d.id.startsWith('gaz:')) {
          showPlace(d.id.slice(4));
          break;
        }
        const m = data.markerById.get(d.id);
        if (!m) break;
        const s = m.date ?? m.start ?? m.waypoints?.find((w) => w.date)?.date;
        if (s) app.setDate(s);
        const c = m.location ? ([m.location.lon, m.location.lat] as [number, number]) : m.waypoints?.[0]?.coord;
        if (c) app.requestFlyTo(c, 10);
        if (m.entry && data.entryById.get(m.entry)?.type !== 'overview') openEntry(m.entry);
        else app.markerCard = m.id;
        break;
      }
      case 'office':
        app.officesLane = d.lane ?? null;
        app.officesOpen = true;
        break;
      case 'tag':
        if (!app.filters.tags.includes(d.id)) app.filters.tags = [...app.filters.tags, d.id];
        break;
      case 'term': {
        const g = data.glossary.get(d.id);
        if (g?.entry) openEntry(g.entry);
        break;
      }
    }
  }

  function key(ev: KeyboardEvent) {
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      active = Math.min(flat.length - 1, active + 1);
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      active = Math.max(0, active - 1);
    } else if (ev.key === 'Enter') {
      const d = flat[active];
      if (d) choose(d);
    } else if (ev.key === 'Escape') {
      ev.stopPropagation();
      app.searchOpen = false;
    }
  }

  function focus(node: HTMLInputElement) {
    node.focus();
  }

  $effect(() => {
    void query;
    active = 0;
  });
</script>

{#if app.searchOpen}
  <div class="backdrop" onclick={() => (app.searchOpen = false)} role="presentation"></div>
  <div class="search frame" role="dialog" aria-label="Search">
    <div class="bar">
      <Icon name="search" size={18} />
      <input
        bind:value={query}
        use:focus
        onkeydown={key}
        placeholder="Search entries, people (any name part), places, offices, topics…"
        aria-label="Search"
        role="combobox"
        aria-expanded={flat.length > 0}
        aria-controls="search-results"
        aria-activedescendant={flat[active] ? `sr-${active}` : undefined}
      />
      <kbd>Esc</kbd>
    </div>
    <div class="results" id="search-results" role="listbox">
      {#if query.trim().length >= 2 && !flat.length}<p class="empty">No matches.</p>{/if}
      {#each results as g (g.kind)}
        <div class="group"><Icon name={g.icon} size={13} /> {g.title}</div>
        {#each g.docs as d (d.kind + d.id)}
          {@const i = flat.indexOf(d)}
          <button
            id="sr-{i}"
            class="row"
            class:active={i === active}
            role="option"
            aria-selected={i === active}
            onmouseenter={() => (active = i)}
            onclick={() => choose(d)}
          >
            {#if d.lane}<span class="sw" style="background:{data.laneColor(d.lane)}"></span>{/if}
            <span class="t">{d.title}</span>
            <span class="s">{d.sub}</span>
          </button>
        {/each}
      {/each}
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.35);
    z-index: 90;
  }
  .search {
    position: fixed;
    top: 70px;
    left: 50%;
    transform: translateX(-50%);
    width: min(680px, 90vw);
    z-index: 91;
    display: flex;
    flex-direction: column;
    max-height: 70vh;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.8rem;
    border-bottom: 1px solid var(--frame-border);
    color: var(--accent);
  }
  input {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--text);
    font: inherit;
    font-size: 1.1rem;
    outline: none;
  }
  kbd {
    font-family: inherit;
    font-size: 0.7rem;
    border: 1px solid var(--frame-border);
    padding: 0 4px;
    color: var(--text-dim);
  }
  .results {
    overflow-y: auto;
    padding: 0.3rem 0;
  }
  .group {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--accent);
    padding: 0.4rem 0.9rem 0.15rem;
  }
  .row {
    display: grid;
    grid-template-columns: 10px auto 1fr;
    gap: 0.5rem;
    align-items: baseline;
    width: 100%;
    background: none;
    border: none;
    color: var(--text);
    font: inherit;
    text-align: left;
    padding: 0.25rem 0.9rem;
    cursor: pointer;
  }
  .row.active {
    background: rgba(201, 166, 90, 0.2);
  }
  .sw {
    width: 8px;
    height: 8px;
    border-radius: 2px;
  }
  .row:not(:has(.sw)) {
    grid-template-columns: auto 1fr;
  }
  .t {
    font-weight: 600;
    white-space: nowrap;
  }
  .s {
    color: var(--text-dim);
    font-size: 0.85rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .empty {
    color: var(--text-dim);
    padding: 0.5rem 0.9rem;
  }
</style>
