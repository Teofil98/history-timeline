<script lang="ts">
  import { app } from '../state/app.svelte';
  import { data, personName } from '../data/store.svelte';
  import { goToChapter, goToSubchapter, nextChapter, openEntry, openPerson, prevChapter, returnFromCrossover, startStory } from '../state/nav.svelte';
  import { formatYear } from '../util/years';
  import { tip } from '../ui/tooltip.svelte';
  import Icon from '../ui/Icon.svelte';
  import Portrait from '../people/Portrait.svelte';

  let open = $state<Record<string, boolean>>({ story: true, year: true, people: true, entries: true, filters: true });
  const toggle = (k: string) => (open[k] = !open[k]);

  const story = $derived(app.storyId ? data.storyById.get(app.storyId) : undefined);
  const chapterEntry = $derived(story ? data.entryById.get(story.chapters[app.chapter]?.entry ?? '') : undefined);
  const lastReturn = $derived(app.returnStack[app.returnStack.length - 1]);

  const readout = $derived.by(() => {
    const out: { lane: string; name: string; color: string; items: { id: string; title: string }[] }[] = [];
    for (const l of data.lanes) {
      if (app.hiddenLanes.includes(l.id)) continue;
      const rulers = data.rulersAt(l.id, app.t);
      if (rulers.length) out.push({ lane: l.id, name: l.name, color: l.color, items: rulers.slice(0, 3).map((r) => ({ id: r.id, title: r.title })) });
    }
    return out;
  });

  const officeHolders = $derived.by(() => {
    const out: { office: string; people: { id: string; name: string; suffect?: boolean }[] }[] = [];
    for (const [lane, offices] of data.offices) {
      const holders = data.holdersIn(lane, app.year);
      for (const o of offices) {
        if (!o.listed) continue;
        const ppl = holders.filter((h) => h.office === o.id).map((h) => ({ id: h.person.id, name: personName(h.person), suffect: h.suffect }));
        if (ppl.length) out.push({ office: o.name, people: ppl });
      }
    }
    return out;
  });

  const filterChips = $derived([
    ...app.filters.types.map((t) => ({ label: `Type: ${t}`, remove: () => (app.filters.types = app.filters.types.filter((x) => x !== t)) })),
    ...app.filters.tags.map((t) => ({ label: `Tag: ${data.tagById.get(t)?.label ?? t}`, remove: () => (app.filters.tags = app.filters.tags.filter((x) => x !== t)) })),
    ...(app.filters.hasDocumentary ? [{ label: 'Has a documentary', remove: () => (app.filters.hasDocumentary = false) }] : []),
    ...(app.filters.hasFilm ? [{ label: 'Has a film or series', remove: () => (app.filters.hasFilm = false) }] : []),
    ...(app.filters.hasGame ? [{ label: 'Has a video game', remove: () => (app.filters.hasGame = false) }] : []),
    ...(app.filters.hideFiction ? [{ label: 'Fiction hidden', remove: () => (app.filters.hideFiction = false) }] : []),
  ]);

  let chapterList = $state<HTMLOListElement | null>(null);
  $effect(() => {
    void app.chapter;
    void app.subchapter;
    chapterList?.querySelector('.current')?.scrollIntoView({ block: 'nearest' });
  });
</script>

{#if app.outlinerOpen}
  <aside class="outliner frame" style="bottom:{(app.drawerOpen ? app.drawerHeight : 0) + 70}px" aria-label="Outliner">
    <header>
      <span class="display">Outliner</span>
      <button class="iconbtn" onclick={() => (app.outlinerOpen = false)} title="Collapse the outliner" aria-label="Collapse the outliner"><Icon name="forward" size={14} /></button>
    </header>
    <div class="scroll">
      <!-- Story -->
      <section>
        <button class="sechead" onclick={() => toggle('story')} aria-expanded={open.story}><Icon name="story" size={13} /> Story</button>
        {#if open.story}
          {#if story}
            {#if lastReturn}
              <button class="return" onclick={returnFromCrossover}>
                ← Back to {data.laneById.get(data.storyById.get(lastReturn.storyId)?.lane ?? '')?.name}, chapter {lastReturn.chapter + 1}
              </button>
            {/if}
            <div class="storytitle">{story.title}</div>
            <div class="progress"><div style="width:{((app.chapter + 1) / story.chapters.length) * 100}%"></div></div>
            <div class="chapnav">
              <button onclick={prevChapter} disabled={app.chapter <= 0} title="Previous chapter (←)"><Icon name="back" size={13} /></button>
              <span>Chapter {app.chapter + 1} of {story.chapters.length}</span>
              <button onclick={nextChapter} disabled={app.chapter >= story.chapters.length - 1} title="Next chapter (→)"><Icon name="forward" size={13} /></button>
            </div>
            {#if chapterEntry}<button class="current-title" onclick={() => (app.storyEventOpen = true)}>{chapterEntry.title}</button>{/if}
            <ol class="chapters" bind:this={chapterList}>
              {#each story.chapters as ch, i (ch.entry)}
                {@const e = data.entryById.get(ch.entry)}
                {@const here = i === app.chapter && app.mode === 'story'}
                <li class:current={here && app.subchapter < 0} class:planned={e?.completeness === 'planned'}>
                  <button onclick={() => goToChapter(story.id, i)} use:tip={{ kind: 'entry', id: ch.entry }}>
                    <span class="n">{i + 1}</span>{e?.title}{#if ch.subchapters && !here}<span class="nsub"> · {ch.subchapters.length} parts</span>{/if}
                  </button>
                </li>
                {#if here}
                  {#each ch.subchapters ?? [] as sc, j (j)}
                    <li class="sub" class:current={app.subchapter === j}>
                      <button onclick={() => goToSubchapter(story.id, i, j)}><span class="n">{i + 1}.{j + 1}</span>{sc.title}</button>
                    </li>
                  {/each}
                {/if}
              {/each}
            </ol>
            <label class="stopsub" title="When on, Play stops at each part of a chapter (episodes such as a war or a king's death)">
              <input type="checkbox" bind:checked={app.stopAtSubchapters} /> Play stops at parts of chapters
            </label>
          {:else}
            <p class="dim">Follow a civilization chapter by chapter:</p>
            {#each data.stories as s (s.id)}
              <button class="follow" onclick={() => startStory(s.id)}>▶ {data.laneById.get(s.lane)?.name}</button>
            {/each}
          {/if}
        {/if}
      </section>

      <!-- Year readout -->
      <section>
        <button class="sechead" onclick={() => toggle('year')} aria-expanded={open.year}><Icon name="timeline" size={13} /> In {formatYear(app.year)}</button>
        {#if open.year}
          {#if !readout.length}<p class="dim">No entries for this year yet.</p>{/if}
          {#each readout as r (r.lane)}
            <div class="ro">
              <span class="sw" style="background:{r.color}"></span>
              <span class="ln">{r.name}</span>
              <span class="who">
                {#each r.items as it, i (it.id)}{#if i}, {/if}<button class="lnk" use:tip={{ kind: 'entry', id: it.id }} onclick={() => openEntry(it.id)}>{it.title}</button>{/each}
              </span>
            </div>
          {/each}
          {#if officeHolders.length}
            <div class="subhead">Who held office</div>
            {#each officeHolders as o (o.office)}
              <div class="ro">
                <span class="ln">{o.office}</span>
                <span class="who">
                  {#each o.people as p, i (p.id)}{#if i}, {/if}<button class="lnk" use:tip={{ kind: 'person', id: p.id }} onclick={(ev) => openPerson(p.id, ev)}>{p.name}{p.suffect ? ' (suff.)' : ''}</button>{/each}
                </span>
              </div>
            {/each}
          {/if}
        {/if}
      </section>

      <!-- Pinned characters -->
      <section>
        <button class="sechead" onclick={() => toggle('people')} aria-expanded={open.people}><Icon name="people" size={13} /> Pinned characters ({app.pinnedPeople.length})</button>
        {#if open.people}
          {#if !app.pinnedPeople.length}<p class="dim">Pin people from their character window.</p>{/if}
          {#each app.pinnedPeople as id (id)}
            {@const p = data.personById.get(id)}
            {#if p}
              <div class="pinrow">
                <button class="pinbtn" onclick={(ev) => openPerson(id, ev)} use:tip={{ kind: 'person', id }}>
                  <Portrait person={p} size={24} />
                  <span>{personName(p)}</span>
                </button>
                <button class="iconbtn" onclick={() => app.togglePinPerson(id)} aria-label="Unpin {personName(p)}"><Icon name="close" size={11} /></button>
              </div>
            {/if}
          {/each}
        {/if}
      </section>

      <!-- Pinned entries -->
      <section>
        <button class="sechead" onclick={() => toggle('entries')} aria-expanded={open.entries}><Icon name="pin" size={13} /> Pinned entries ({app.pinnedEntries.length})</button>
        {#if open.entries}
          {#if !app.pinnedEntries.length}<p class="dim">Pin entries from the reading panel.</p>{/if}
          {#each app.pinnedEntries as id (id)}
            <div class="pinrow">
              <button class="lnk grow" use:tip={{ kind: 'entry', id }} onclick={() => openEntry(id)}>{data.entryById.get(id)?.title ?? id}</button>
              <button class="iconbtn" onclick={() => app.togglePinEntry(id)} aria-label="Unpin"><Icon name="close" size={11} /></button>
            </div>
          {/each}
        {/if}
      </section>

      <!-- Filters -->
      {#if filterChips.length}
        <section>
          <button class="sechead" onclick={() => toggle('filters')} aria-expanded={open.filters}><Icon name="filter" size={13} /> Active filters</button>
          {#if open.filters}
            <div class="chips">
              {#each filterChips as c (c.label)}
                <button class="chip" onclick={c.remove} title="Remove this filter">{c.label} ×</button>
              {/each}
            </div>
          {/if}
        </section>
      {/if}
    </div>
  </aside>
{:else}
  <button class="opener frame" onclick={() => (app.outlinerOpen = true)} title="Open the outliner"><Icon name="back" size={13} /> Outliner</button>
{/if}

<style>
  .outliner {
    position: absolute;
    right: 8px;
    top: 64px;
    width: 270px;
    z-index: 24;
    display: flex;
    flex-direction: column;
    font-size: 0.88rem;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.3rem 0.4rem 0.3rem 0.7rem;
    border-bottom: 1px solid var(--frame-border);
    color: var(--accent);
    font-size: 0.8rem;
  }
  .scroll {
    overflow-y: auto;
    padding: 0.2rem 0.6rem 0.6rem;
    scrollbar-width: thin;
    scrollbar-color: #6b5531 transparent;
  }
  section {
    border-bottom: 1px solid rgba(138, 109, 59, 0.3);
    padding: 0.3rem 0 0.45rem;
  }
  .sechead {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    width: 100%;
    background: none;
    border: none;
    color: var(--accent);
    font-family: var(--font-display);
    font-size: 0.72rem;
    letter-spacing: 0.07em;
    padding: 0.1rem 0;
    cursor: pointer;
    text-align: left;
  }
  .storytitle {
    font-weight: 600;
    margin-top: 0.2rem;
  }
  .progress {
    height: 4px;
    background: rgba(201, 166, 90, 0.2);
    margin: 0.25rem 0;
  }
  .progress div {
    height: 100%;
    background: var(--accent);
  }
  .chapnav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    color: var(--text-dim);
  }
  .chapnav button,
  .iconbtn {
    background: none;
    border: 1px solid var(--frame-border);
    color: var(--text);
    border-radius: 2px;
    padding: 1px 5px;
    cursor: pointer;
  }
  .iconbtn {
    border-color: transparent;
    color: var(--text-dim);
  }
  .chapnav button:disabled {
    opacity: 0.3;
  }
  .current-title {
    background: none;
    border: none;
    color: #f1e5c8;
    font: inherit;
    font-weight: 600;
    padding: 0.2rem 0;
    cursor: pointer;
    text-align: left;
  }
  .chapters {
    list-style: none;
    margin: 0.2rem 0 0;
    padding: 0;
    max-height: 220px;
    overflow-y: auto;
    scrollbar-width: thin;
  }
  .chapters button {
    background: none;
    border: none;
    color: var(--text-dim);
    font: inherit;
    font-size: 0.84rem;
    padding: 0.05rem 0;
    cursor: pointer;
    text-align: left;
    width: 100%;
  }
  .chapters .n {
    display: inline-block;
    width: 1.8rem;
    color: #8f8269;
  }
  .chapters li.current button {
    color: var(--text);
    background: rgba(201, 166, 90, 0.18);
  }
  .chapters li.sub button {
    padding-left: 1rem;
    font-size: 0.8rem;
  }
  .chapters li.sub .n {
    width: 2.4rem;
  }
  .nsub {
    color: #8f8269;
    font-size: 0.75rem;
  }
  .stopsub {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    margin-top: 0.35rem;
    font-size: 0.8rem;
    color: var(--text-dim);
    cursor: pointer;
  }
  .chapters li.planned button {
    font-style: italic;
    opacity: 0.75;
  }
  .return,
  .follow {
    display: block;
    background: rgba(201, 166, 90, 0.15);
    border: 1px solid var(--frame-border);
    color: #f0cf74;
    font: inherit;
    font-size: 0.84rem;
    padding: 0.15rem 0.4rem;
    margin: 0.2rem 0;
    cursor: pointer;
    width: 100%;
    text-align: left;
  }
  .ro {
    display: grid;
    grid-template-columns: 10px 6.5rem 1fr;
    gap: 0.3rem;
    align-items: baseline;
    margin: 0.12rem 0;
  }
  .ro .ln {
    color: var(--text-dim);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .ro:not(:has(.sw)) {
    grid-template-columns: 6.5rem 1fr;
  }
  .sw {
    width: 8px;
    height: 8px;
    border-radius: 2px;
  }
  .subhead {
    margin-top: 0.4rem;
    font-size: 0.7rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-dim);
  }
  .lnk {
    background: none;
    border: none;
    color: var(--link);
    font: inherit;
    padding: 0;
    cursor: pointer;
    text-align: left;
  }
  .lnk:hover {
    text-decoration: underline;
  }
  .grow {
    flex: 1;
  }
  .pinrow {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    margin: 0.15rem 0;
  }
  .pinbtn {
    flex: 1;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    background: none;
    border: none;
    color: var(--text);
    font: inherit;
    cursor: pointer;
    text-align: left;
    padding: 0;
  }
  .pinbtn :global(.inner) {
    padding: 2px;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }
  .chip {
    background: rgba(201, 166, 90, 0.18);
    border: 1px solid var(--frame-border);
    color: var(--text);
    font: inherit;
    font-size: 0.78rem;
    padding: 0 0.4rem;
    border-radius: 9px;
    cursor: pointer;
  }
  .dim {
    color: var(--text-dim);
    margin: 0.2rem 0;
  }
  .opener {
    position: absolute;
    right: 8px;
    top: 64px;
    z-index: 24;
    color: var(--accent);
    font-size: 0.8rem;
    padding: 0.2rem 0.6rem;
    cursor: pointer;
  }
</style>
