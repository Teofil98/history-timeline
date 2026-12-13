<script lang="ts">
  import { safeHtml } from '../util/sanitize';
  import { tick } from 'svelte';
  import { app } from '../state/app.svelte';
  import { data, personName, spanOf } from '../data/store.svelte';
  import { openEntry, openPerson, takeCrossover, goToChapter } from '../state/nav.svelte';
  import { tToU } from '../timeline/scale';
  import { setView } from '../timeline/view';
  import { formatRange, typeLabel, COMPLETENESS_LABEL } from '../util/format';
  import { richLinks, tip } from '../ui/tooltip.svelte';
  import { groupPeople } from '../people/groups';
  import Icon from '../ui/Icon.svelte';
  import Portrait from '../people/Portrait.svelte';
  import WorksBlocks from './WorksBlocks.svelte';
  import type { EntryFull, Person, PersonBody } from '../data/types';
  import { personDates } from '../util/format';

  let full = $state<EntryFull | null>(null);
  let loading = $state(false);
  let scroller = $state<HTMLDivElement | null>(null);
  let panelWidth = $derived(app.readingMode ? Math.min(1100, Math.round(window.innerWidth * 0.72)) : app.panelWidth);

  let personBody = $state<PersonBody | null>(null);

  $effect(() => {
    const id = app.entryId;
    if (!id) {
      full = null;
      return;
    }
    loading = true;
    if (!data.entryById.has(id) && data.personById.has(id)) {
      // A person biography (Tier B/C) shown as a document.
      full = null;
      data.personBody(id).then(async (b) => {
        if (app.entryId !== id) return;
        personBody = b;
        loading = false;
        await tick();
        if (scroller) scroller.scrollTop = 0;
      });
      return;
    }
    data.entry(id).then(async (e) => {
      if (app.entryId !== id) return;
      full = e;
      loading = false;
      await tick();
      // A requested section is scrolled to by the effect below.
      if (!app.pendingSection && scroller) scroller.scrollTop = 0;
    });
  });

  // Scroll to a requested section (and paragraph), also when the entry is already open.
  $effect(() => {
    const sec = app.pendingSection;
    const find = app.pendingFind;
    if (!sec || !full || full.id !== app.entryId || !scroller) return;
    const root = scroller;
    void tick().then(() => {
      const el = root.querySelector<HTMLElement>(`#sec-${CSS.escape(sec)}`);
      let target: HTMLElement | null | undefined = el;
      if (el && find) {
        target = [...el.querySelectorAll<HTMLElement>('p, li')].find((p) => (p.textContent ?? '').replace(/\s+/g, ' ').trim().startsWith(find)) ?? el;
      }
      target?.scrollIntoView({ block: target === el ? 'start' : 'center' });
      if (target && target !== el) {
        target.classList.remove('flash');
        void target.offsetWidth; // restart the animation
        target.classList.add('flash');
      }
      app.pendingSection = null;
      app.pendingFind = null;
    });
  });

  const idx = $derived(app.entryId ? data.entryById.get(app.entryId) : undefined);
  const personDoc = $derived(!idx && app.entryId ? data.personById.get(app.entryId) : undefined);
  const lane = $derived(idx ? data.laneById.get(idx.lane) : undefined);
  const subject = $derived(full?.person ? data.personById.get(full.person) : undefined);
  const peopleGroups = $derived.by(() => {
    if (!full) return [];
    const list = full.people.map((id) => data.personById.get(id)).filter((p): p is Person => !!p && p.id !== full?.person);
    return groupPeople(list, subject);
  });
  const children = $derived(idx ? (data.childrenOf.get(idx.id) ?? []) : []);
  const meanwhile = $derived(idx ? data.meanwhile(idx) : []);
  const inStory = $derived.by(() => {
    if (!idx) return null;
    for (const s of data.stories) {
      const i = s.chapters.findIndex((c) => c.entry === idx.id);
      if (i >= 0) return { story: s, index: i };
    }
    return null;
  });
  const sections = $derived((full?.sections ?? []).filter((s) => s.title));

  function zoomToEntry() {
    if (!idx) return;
    const [a, b] = spanOf(idx);
    const pad = Math.max(5, (b - a) * 0.15);
    setView(tToU(a - pad), tToU(b + pad));
    app.drawerOpen = true;
  }

  function flyToEntry() {
    if (idx?.mapView) app.requestFlyTo(idx.mapView.center, idx.mapView.zoom);
  }

  // Resize by dragging the right edge.
  let resizing = false;
  function down(ev: PointerEvent) {
    resizing = true;
    (ev.currentTarget as Element).setPointerCapture(ev.pointerId);
  }
  function move(ev: PointerEvent) {
    if (!resizing || app.readingMode) return;
    app.panelWidth = Math.max(380, Math.min(window.innerWidth - 420, ev.clientX - 8));
  }

  const handlers = { person: (id: string, ev: MouseEvent) => openPerson(id, ev), entry: (id: string) => openEntry(id) };
  const bottom = $derived((app.drawerOpen ? app.drawerHeight : 0) + 70);
</script>

{#if app.panelCollapsed || !app.entryId}
  {#if app.entryId}
    <button class="tab frame" onclick={() => (app.panelCollapsed = false)} title="Open the reading panel">
      <Icon name="story" size={16} />
      <span>{idx?.title ?? (personDoc ? personName(personDoc) : '')}</span>
    </button>
  {/if}
{:else}
  <aside class="panel frame" style="width:{panelWidth}px; bottom:{bottom}px" aria-label="Reading panel">
    <header class="head">
      <div class="nav">
        <button onclick={() => app.panelBack()} disabled={app.panelIndex <= 0} title="Back" aria-label="Back"><Icon name="back" size={14} /></button>
        <button onclick={() => app.panelForward()} disabled={app.panelIndex >= app.panelHistory.length - 1} title="Forward" aria-label="Forward"><Icon name="forward" size={14} /></button>
        <span class="spacer"></span>
        <button onclick={zoomToEntry} title="Zoom the timeline to this entry"><Icon name="timeline" size={15} /></button>
        <button onclick={flyToEntry} disabled={!idx?.mapView} title="Show on the map"><Icon name="map" size={15} /></button>
        <button class:on={idx && app.pinnedEntries.includes(idx.id)} onclick={() => idx && app.togglePinEntry(idx.id)} title="Pin to the outliner"><Icon name="pin" size={15} /></button>
        <button class:on={app.readingMode} onclick={() => (app.readingMode = !app.readingMode)} title="Reading mode (wider, dims the map)"><Icon name="expand" size={15} /></button>
        <button onclick={() => (app.panelCollapsed = true)} title="Collapse the panel" aria-label="Collapse"><Icon name="close" size={14} /></button>
      </div>
      {#if idx}
        <div class="kicker">
          {typeLabel(idx.type, idx.subtype)} · {formatRange(idx.start, idx.end)}
          {#if lane}· <button class="lanelink" use:tip={{ kind: 'lane', id: lane.id }} onclick={() => lane.overviewEntry && openEntry(lane.overviewEntry)}>{lane.name}</button>{/if}
        </div>
        <h1 class="display">{idx.title}</h1>
        {#if idx.altNames.length}<div class="alt">{idx.altNames.join(' / ')}</div>{/if}
        <div class="badges">
          {#if idx.completeness !== 'full'}
            <span class="badge comp-{idx.completeness}">{COMPLETENESS_LABEL[idx.completeness]}</span>
          {/if}
          {#if idx.confidence === 'legendary'}<span class="badge legendary" use:tip={{ kind: 'text', body: 'Known only from later tradition. Treat names, dates and deeds as legend shaped by later writers, not as documented fact.' }}>Legendary / traditional</span>{/if}
          {#if idx.confidence === 'low'}<span class="badge low">Low confidence</span>{/if}
          {#each idx.tags as t (t)}<span class="tag" use:tip={{ kind: 'tag', id: t }}>{data.tagById.get(t)?.label ?? t}</span>{/each}
        </div>
        {#if sections.length > 1}
          <nav class="secnav" aria-label="Sections">
            {#each sections as s (s.id)}
              <button onclick={() => scroller?.querySelector(`#sec-${CSS.escape(s.id)}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>{s.title}</button>
            {/each}
          </nav>
        {/if}
      {:else if personDoc}
        <div class="kicker">Person · {personDates(personDoc)} · {data.laneById.get(personDoc.lane)?.name}</div>
        <h1 class="display">{personName(personDoc)}</h1>
        {#if personDoc.name !== personName(personDoc)}<div class="alt">{personDoc.name}</div>{/if}
        <div class="badges">
          <span class="badge">Tier {personDoc.tier}</span>
          {#if personDoc.completeness && personDoc.completeness !== 'full'}<span class="badge comp-{personDoc.completeness}">{COMPLETENESS_LABEL[personDoc.completeness]}</span>{/if}
          {#if personDoc.confidence === 'legendary'}<span class="badge legendary">Legendary / traditional</span>{/if}
        </div>
      {/if}
    </header>

    <div class="scroll" bind:this={scroller}>
      {#if loading && !full && !personDoc}
        <p class="dim">Loading…</p>
      {:else if personDoc}
        <button class="subject" onclick={(ev) => openPerson(personDoc.id, ev)}>
          <Portrait person={personDoc} size={64} />
          <span>Open the character window for <b>{personName(personDoc)}</b></span>
        </button>
        <article class="body" use:richLinks={handlers}>
          {#each personBody?.sections ?? [] as s (s.id)}
            <section id="sec-{s.id}">
              {#if s.title}<h2>{s.title}</h2>{/if}
              <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by safeHtml (DOMPurify) -->
              {@html safeHtml(s.html)}
            </section>
          {/each}
          {#if !personBody?.sections.length && personDoc.summary}<p>{personDoc.summary}</p>{/if}
        </article>
        {#if personDoc.appearsIn.length}
          <section class="block">
            <h3 class="display">Appears in</h3>
            <ul class="links">
              {#each personDoc.appearsIn as eid (eid)}
                <li><button class="entrylink" use:tip={{ kind: 'entry', id: eid }} onclick={() => openEntry(eid)}>{data.entryById.get(eid)?.title}</button></li>
              {/each}
            </ul>
          </section>
        {/if}
        <section class="block">
          <WorksBlocks references={personBody?.references} fiction={personBody?.fiction} wide={panelWidth >= 900} />
        </section>
      {:else if full && idx}
        {#if idx.completeness === 'planned'}
          <div class="planned">
            <h2>Not yet written</h2>
            <p>This entry is part of the plan but has no text yet. It appears on the timeline so the gap is visible.{idx.completenessNote ? ` ${idx.completenessNote}` : ''}</p>
            {#if idx.summary}<p>{idx.summary}</p>{/if}
          </div>
        {:else if idx.completenessNote}
          <p class="compnote">{idx.completenessNote}</p>
        {/if}

        {#if subject}
          <button class="subject" onclick={(ev) => openPerson(subject.id, ev)} use:tip={{ kind: 'person', id: subject.id }}>
            <Portrait person={subject} size={64} />
            <span>Open the character window for <b>{personName(subject)}</b></span>
          </button>
        {/if}

        <article class="body" use:richLinks={handlers}>
          {#each full.sections as s (s.id)}
            <section id="sec-{s.id}">
              {#if s.title}<h2>{s.title}</h2>{/if}
              <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by safeHtml (DOMPurify) -->
              {@html safeHtml(s.html)}
            </section>
          {/each}
        </article>

        {#if children.length}
          <section class="block">
            <h3 class="display">In this {idx.type === 'war' ? 'war' : 'period'}</h3>
            <ul class="links">
              {#each children as c (c.id)}
                <li>
                  <button class="entrylink" class:planned={c.completeness === 'planned'} use:tip={{ kind: 'entry', id: c.id }} onclick={() => openEntry(c.id)}>{c.title}</button>
                  <span class="dim">{formatRange(c.start, c.end)}</span>
                </li>
              {/each}
            </ul>
          </section>
        {/if}

        {#if peopleGroups.length}
          <section class="block">
            <h3 class="display">People in this entry</h3>
            {#each peopleGroups as g (g.title)}
              <h4>{g.title}</h4>
              <div class="people">
                {#each g.people as p (p.id)}
                  <button class="person" onclick={(ev) => openPerson(p.id, ev)} use:tip={{ kind: 'person', id: p.id }}>
                    <Portrait person={p} size={28} />
                    <span>{personName(p)}</span>
                  </button>
                {/each}
              </div>
            {/each}
          </section>
        {/if}

        <section class="block">
          <WorksBlocks references={full.references} fiction={full.fiction} wide={panelWidth >= 900} />
        </section>

        {#if idx.links.predecessor || idx.links.successor || idx.links.crossovers?.length || idx.links.related?.length || inStory}
          <section class="block">
            <h3 class="display">Links</h3>
            <ul class="links">
              {#if idx.links.predecessor}
                {@const p = data.entryById.get(idx.links.predecessor)}
                <li><span class="dim">Preceded by</span> <button class="entrylink" use:tip={{ kind: 'entry', id: idx.links.predecessor }} onclick={() => openEntry(idx.links.predecessor!)}>{p?.title}</button></li>
              {/if}
              {#if idx.links.successor}
                {@const s = data.entryById.get(idx.links.successor)}
                <li><span class="dim">Followed by</span> <button class="entrylink" use:tip={{ kind: 'entry', id: idx.links.successor }} onclick={() => openEntry(idx.links.successor!)}>{s?.title}</button></li>
              {/if}
              {#each idx.links.crossovers ?? [] as c (c.entry)}
                <li><button class="crossover" onclick={() => takeCrossover(c)}>⇄ {c.label}</button></li>
              {/each}
              {#each idx.links.related ?? [] as r (r)}
                <li><span class="dim">Related</span> <button class="entrylink" use:tip={{ kind: 'entry', id: r }} onclick={() => openEntry(r)}>{data.entryById.get(r)?.title}</button></li>
              {/each}
              {#if inStory && app.mode !== 'story'}
                <li><button class="crossover" onclick={() => goToChapter(inStory.story.id, inStory.index)}>▶ Follow the story from here (chapter {inStory.index + 1})</button></li>
              {/if}
            </ul>
          </section>
        {/if}

        {#if meanwhile.length}
          <section class="block meanwhile">
            <h3 class="display">Meanwhile elsewhere</h3>
            <div class="mw">
              {#each meanwhile as m (m.id)}
                <button class="mwcard" style="--lane:{data.laneColor(m.lane)}" use:tip={{ kind: 'entry', id: m.id }} onclick={() => openEntry(m.id)}>
                  <span class="mwlane">{data.laneById.get(m.lane)?.name}</span>
                  <span class="mwtitle">{m.title}</span>
                  <span class="dim small">{formatRange(m.start, m.end)}</span>
                </button>
              {/each}
            </div>
          </section>
        {/if}
      {/if}
    </div>
    <div class="resize" onpointerdown={down} onpointermove={move} onpointerup={() => (resizing = false)} role="separator" aria-orientation="vertical" aria-label="Resize the reading panel"></div>
  </aside>
{/if}

<style>
  .panel {
    position: absolute;
    left: 8px;
    top: 62px;
    z-index: 25;
    display: flex;
    flex-direction: column;
    min-height: 200px;
  }
  .head {
    padding: 0.4rem 0.9rem 0.3rem;
    border-bottom: 1px solid var(--frame-border);
    background: linear-gradient(180deg, rgba(138, 109, 59, 0.22), transparent);
  }
  .nav {
    display: flex;
    gap: 0.2rem;
    align-items: center;
  }
  .nav button {
    background: none;
    border: 1px solid transparent;
    color: var(--text-dim);
    padding: 2px 5px;
    border-radius: 2px;
    cursor: pointer;
  }
  .nav button:hover:not(:disabled),
  .nav button.on {
    color: var(--text);
    border-color: var(--frame-border);
  }
  .nav button:disabled {
    opacity: 0.3;
    cursor: default;
  }
  .spacer {
    flex: 1;
  }
  .kicker {
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent);
    margin-top: 0.2rem;
  }
  .lanelink {
    background: none;
    border: none;
    padding: 0;
    color: inherit;
    font: inherit;
    text-transform: inherit;
    letter-spacing: inherit;
    cursor: pointer;
    text-decoration: underline dotted;
  }
  h1 {
    margin: 0.1rem 0 0;
    font-size: 1.6rem;
    line-height: 1.2;
    color: #f1e5c8;
  }
  .alt {
    color: var(--text-dim);
    font-style: italic;
    font-size: 0.92rem;
  }
  .badges {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    margin: 0.35rem 0 0.2rem;
  }
  .badge,
  .tag {
    font-size: 0.72rem;
    padding: 0 0.4rem;
    border-radius: 2px;
  }
  .badge {
    border: 1px dashed var(--text-dim);
    color: var(--text-dim);
  }
  .badge.comp-planned {
    border-color: #c98a7a;
    color: #e8a594;
  }
  .badge.legendary {
    border-style: solid;
    border-color: #a78bd0;
    color: #c8b2ec;
    cursor: help;
  }
  .tag {
    background: rgba(201, 166, 90, 0.14);
    color: var(--text-dim);
    cursor: help;
  }
  .secnav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.15rem 0.5rem;
    margin-top: 0.3rem;
    max-height: 4.2em;
    overflow-y: auto;
  }
  .secnav button {
    background: none;
    border: none;
    padding: 0;
    color: var(--link);
    font-size: 0.82rem;
    cursor: pointer;
  }
  .secnav button:hover {
    text-decoration: underline;
  }
  .scroll {
    overflow-y: auto;
    padding: 0.6rem 1.2rem 1.5rem;
    flex: 1;
    scrollbar-width: thin;
    scrollbar-color: #6b5531 transparent;
  }
  .body {
    max-width: 70ch;
    font-size: 1.06rem;
    line-height: 1.62;
    background: #f3ead6;
    color: #2a2218;
    padding: 0.2rem 1.4rem 0.8rem;
    border-radius: 2px;
    box-shadow: inset 0 0 0 1px rgba(80, 60, 30, 0.25);
  }
  .body:empty {
    display: none;
  }
  .body :global(.flash) {
    animation: flash 2.8s ease-out;
    border-radius: 2px;
  }
  @keyframes flash {
    0%,
    30% {
      background: rgba(240, 207, 116, 0.22);
      box-shadow: 0 0 0 6px rgba(240, 207, 116, 0.22);
    }
    100% {
      background: transparent;
      box-shadow: 0 0 0 6px transparent;
    }
  }
  .body :global(h2) {
    font-family: var(--font-display);
    font-size: 1.05rem;
    letter-spacing: 0.05em;
    color: #5a3e17;
    border-bottom: 1px solid rgba(90, 62, 23, 0.3);
    padding-bottom: 0.15rem;
    margin: 1.4rem 0 0.5rem;
  }
  .body :global(section:first-child h2) {
    margin-top: 0.9rem;
  }
  .body :global(p) {
    margin: 0 0 0.75rem;
  }
  .body :global(a) {
    color: #7a3b12;
    text-decoration: none;
    border-bottom: 1px solid rgba(122, 59, 18, 0.35);
  }
  .body :global(a.person-link) {
    color: #2f4f7a;
    border-bottom-color: rgba(47, 79, 122, 0.45);
  }
  .body :global(a.place-link) {
    color: #3d5a2a;
    border-bottom: 1px dashed rgba(61, 90, 42, 0.55);
  }
  .body :global(a.term-link) {
    color: inherit;
    font-style: italic;
    border-bottom: 1px dotted rgba(42, 34, 24, 0.6);
    cursor: help;
  }
  .body :global(blockquote) {
    margin: 0.6rem 0 0.8rem;
    padding: 0.2rem 0 0.2rem 0.9rem;
    border-left: 3px solid rgba(90, 62, 23, 0.4);
    font-style: italic;
  }
  .body :global(ul),
  .body :global(ol) {
    margin: 0 0 0.75rem;
    padding-left: 1.3rem;
  }
  .body :global(table) {
    border-collapse: collapse;
    margin: 0.5rem 0 0.9rem;
    font-size: 0.92rem;
  }
  .body :global(th),
  .body :global(td) {
    border: 1px solid rgba(90, 62, 23, 0.3);
    padding: 0.2rem 0.5rem;
    text-align: left;
  }
  .planned {
    border: 1px dashed #c98a7a;
    padding: 0.4rem 0.9rem;
    margin-bottom: 0.8rem;
  }
  .planned h2 {
    font-family: var(--font-display);
    font-size: 1rem;
    color: #e8a594;
    margin: 0.3rem 0;
  }
  .compnote {
    font-style: italic;
    color: var(--text-dim);
  }
  .subject {
    display: flex;
    align-items: center;
    gap: 0.8rem;
    background: rgba(201, 166, 90, 0.08);
    border: 1px solid rgba(138, 109, 59, 0.5);
    color: var(--text);
    padding: 0.4rem;
    width: 100%;
    margin-bottom: 0.8rem;
    cursor: pointer;
    text-align: left;
    font: inherit;
  }
  .block {
    margin-top: 1.3rem;
  }
  .block h3 {
    font-size: 0.95rem;
    color: var(--accent);
    margin: 0 0 0.4rem;
  }
  .block h4 {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--text-dim);
    margin: 0.5rem 0 0.2rem;
  }
  .people {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
  }
  .person {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    background: rgba(201, 166, 90, 0.08);
    border: 1px solid rgba(138, 109, 59, 0.45);
    border-radius: 2px;
    color: var(--text);
    padding: 1px 6px 1px 1px;
    cursor: pointer;
    font-size: 0.88rem;
  }
  .person :global(figure .inner) {
    padding: 2px;
  }
  .links {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .links li {
    margin: 0.2rem 0;
  }
  .entrylink,
  .crossover {
    background: none;
    border: none;
    color: var(--link);
    font: inherit;
    padding: 0;
    cursor: pointer;
    text-align: left;
  }
  .entrylink.planned {
    color: var(--text-dim);
    font-style: italic;
  }
  .crossover {
    color: #f0cf74;
  }
  .entrylink:hover,
  .crossover:hover {
    text-decoration: underline;
  }
  .mw {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
    gap: 0.4rem;
  }
  .mwcard {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    text-align: left;
    gap: 0.1rem;
    background: rgba(20, 16, 12, 0.6);
    border: 1px solid rgba(138, 109, 59, 0.4);
    border-left: 3px solid var(--lane);
    color: var(--text);
    padding: 0.3rem 0.5rem;
    cursor: pointer;
    font: inherit;
  }
  .mwlane {
    font-size: 0.68rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-dim);
  }
  .mwtitle {
    font-size: 0.92rem;
  }
  .dim {
    color: var(--text-dim);
  }
  .small {
    font-size: 0.78rem;
  }
  .resize {
    position: absolute;
    top: 0;
    right: -4px;
    width: 8px;
    bottom: 0;
    cursor: ew-resize;
  }
  .tab {
    position: absolute;
    left: 8px;
    top: 62px;
    z-index: 25;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    padding: 0.4rem 0.6rem;
    color: var(--text);
    cursor: pointer;
    max-width: 260px;
  }
  .tab span {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
</style>
