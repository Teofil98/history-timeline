<script lang="ts">
  import { app } from '../state/app.svelte';
  import { data } from '../data/store.svelte';
  import { exitStory, startStory } from '../state/nav.svelte';
  import Icon from '../ui/Icon.svelte';

  const activeFilters = $derived(
    app.filters.types.length +
      app.filters.tags.length +
      Number(app.filters.hasDocumentary) +
      Number(app.filters.hasFilm) +
      Number(app.filters.hasGame),
  );

  function chooseStory(id: string) {
    if (id) startStory(id);
  }
</script>

<header class="topbar frame">
  <span class="brand display">History Timeline</span>
  <div class="seg" role="radiogroup" aria-label="Mode">
    <button role="radio" aria-checked={app.mode === 'explore'} class:on={app.mode === 'explore'} onclick={exitStory}>Explore</button>
    <button
      role="radio"
      aria-checked={app.mode === 'story'}
      class:on={app.mode === 'story'}
      onclick={() => startStory(app.storyId ?? data.stories[0]?.id ?? '')}
      disabled={!data.stories.length}>Story</button
    >
  </div>
  <label class="follow">
    <span>Follow:</span>
    <select value={app.storyId ?? ''} onchange={(e) => chooseStory((e.currentTarget as HTMLSelectElement).value)}>
      <option value="" disabled>Choose a story…</option>
      {#each data.stories as s (s.id)}
        <option value={s.id}>{data.laneById.get(s.lane)?.name ?? s.title}</option>
      {/each}
    </select>
  </label>
  <div class="spacer"></div>
  <button class="tb" class:on={app.peopleOpen} onclick={() => (app.peopleOpen = !app.peopleOpen)} title="People browser (P)">
    <Icon name="people" size={16} /> <span class="lbl">People</span>
  </button>
  <button class="tb" class:on={app.officesOpen} onclick={() => (app.officesOpen = !app.officesOpen)} title="Offices (O)">
    <Icon name="offices" size={16} /> <span class="lbl">Offices</span>
  </button>
  <button class="tb" class:on={app.coverageOpen} onclick={() => (app.coverageOpen = !app.coverageOpen)} title="Coverage: what is written in full depth (C)">
    <Icon name="coverage" size={16} /> <span class="lbl">Coverage</span>
  </button>
  <button class="tb" class:on={app.filtersOpen} onclick={() => (app.filtersOpen = !app.filtersOpen)} title="Filters">
    <Icon name="filter" size={16} /> <span class="lbl">Filters</span>{#if activeFilters}<span class="badge">{activeFilters}</span>{/if}
  </button>
  <button class="search" onclick={() => (app.searchOpen = true)} title="Search (Ctrl+K)">
    <Icon name="search" size={15} /> <span class="long">Search people, places, events…</span><span class="short">Search…</span> <kbd>Ctrl K</kbd>
  </button>
  <button class="tb" onclick={() => (app.helpOpen = true)} title="Keyboard shortcuts (?)" aria-label="Help">
    <Icon name="help" size={16} />
  </button>
</header>

<style>
  .topbar {
    position: absolute;
    top: 8px;
    left: 8px;
    right: 220px;
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.3rem 0.6rem;
    height: 46px;
    box-sizing: border-box;
  }
  /* Everything but the search box keeps its size; the search box gives way first. */
  .brand,
  .seg,
  .follow,
  .tb {
    flex-shrink: 0;
  }
  .brand {
    color: var(--accent);
    font-size: 0.95rem;
    margin-right: 0.4rem;
    white-space: nowrap;
  }
  .seg {
    display: flex;
    border: 1px solid var(--frame-border);
    border-radius: 3px;
    overflow: hidden;
  }
  .seg button {
    background: transparent;
    border: none;
    color: var(--text-dim);
    padding: 0.15rem 0.7rem;
    cursor: pointer;
    font-size: 0.88rem;
    white-space: nowrap;
  }
  .seg button.on {
    background: rgba(201, 166, 90, 0.25);
    color: var(--text);
  }
  .seg button:disabled {
    opacity: 0.4;
    cursor: default;
  }
  .follow {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.85rem;
    color: var(--text-dim);
  }
  select {
    background: #16120e;
    color: var(--text);
    border: 1px solid var(--frame-border);
    font: inherit;
    font-size: 0.88rem;
    padding: 0.1rem 0.3rem;
    max-width: 210px;
    text-overflow: ellipsis;
  }
  .spacer {
    flex: 1;
  }
  .tb {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    background: transparent;
    border: 1px solid transparent;
    color: var(--text-dim);
    padding: 0.15rem 0.45rem;
    border-radius: 3px;
    cursor: pointer;
    font-size: 0.88rem;
    white-space: nowrap;
  }
  .tb:hover,
  .tb.on {
    color: var(--text);
    border-color: var(--frame-border);
  }
  .tb.on {
    background: rgba(201, 166, 90, 0.15);
  }
  .badge {
    background: var(--accent);
    color: #1c140a;
    border-radius: 8px;
    font-size: 0.7rem;
    padding: 0 5px;
    margin-left: 2px;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    background: #120f0c;
    border: 1px solid var(--frame-border);
    color: var(--text-dim);
    padding: 0.2rem 0.5rem;
    border-radius: 3px;
    cursor: text;
    font-size: 0.85rem;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
  }
  kbd {
    font-family: inherit;
    font-size: 0.7rem;
    border: 1px solid var(--frame-border);
    border-radius: 2px;
    padding: 0 3px;
  }
  .search .short {
    display: none;
  }
  @media (max-width: 1500px) {
    .search .long {
      display: none;
    }
    .search .short {
      display: inline;
    }
  }
  @media (max-width: 1360px) {
    .tb .lbl {
      display: none;
    }
    .search .short {
      display: none;
    }
    .search {
      flex-shrink: 0;
    }
  }
</style>
