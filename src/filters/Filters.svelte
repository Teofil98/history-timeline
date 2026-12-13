<script lang="ts">
  import { app } from '../state/app.svelte';
  import { data } from '../data/store.svelte';
  import { tip } from '../ui/tooltip.svelte';
  import Window from '../ui/Window.svelte';

  const TYPES = ['ruler', 'period', 'dynasty', 'war', 'battle', 'siege', 'event', 'person', 'city', 'work', 'concept', 'economy', 'institution', 'species', 'culture', 'site'];
  const counts = $derived.by(() => {
    const c = new Map<string, number>();
    for (const e of data.entries) for (const t of e.tags) c.set(t, (c.get(t) ?? 0) + 1);
    return c;
  });

  function toggle(list: 'types' | 'tags', v: string) {
    const cur = app.filters[list];
    app.filters[list] = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
  }

  function toggleLane(id: string) {
    app.hiddenLanes = app.hiddenLanes.includes(id) ? app.hiddenLanes.filter((x) => x !== id) : [...app.hiddenLanes, id];
  }

  function clearAll() {
    app.filters = { ...app.filters, types: [], tags: [], hasDocumentary: false, hasFilm: false, hasGame: false, hideFiction: false };
  }

  let x = $state(Math.max(20, window.innerWidth - 820));
  let y = $state(70);
</script>

{#if app.filtersOpen}
  <Window title="Filters" icon="filter" bind:x bind:y width={520} z={55} onclose={() => (app.filtersOpen = false)}>
    <div class="f">
      <p class="hint">Entries that don't match are dimmed on the timeline; markers on the map follow the topic filter.</p>
      <h3>Topics</h3>
      <div class="chips">
        {#each data.tags as t (t.id)}
          <button class="chip" class:on={app.filters.tags.includes(t.id)} onclick={() => toggle('tags', t.id)} use:tip={{ kind: 'tag', id: t.id }}>
            {t.label}<span class="n">{counts.get(t.id) ?? 0}</span>
          </button>
        {/each}
      </div>
      <h3>Entry types</h3>
      <div class="chips">
        {#each TYPES as t (t)}
          <button class="chip" class:on={app.filters.types.includes(t)} onclick={() => toggle('types', t)}>{t}</button>
        {/each}
      </div>
      <h3>Works</h3>
      <label><input type="checkbox" bind:checked={app.filters.hasDocumentary} /> Only entries with a documentary</label>
      <label><input type="checkbox" bind:checked={app.filters.hasFilm} /> Only entries with a movie or TV series</label>
      <label><input type="checkbox" bind:checked={app.filters.hasGame} /> Only entries with a video game</label>
      <label><input type="checkbox" bind:checked={app.filters.hideFiction} /> Hide the Fiction block</label>
      <h3>Map markers</h3>
      <label class="range">
        Battles and sieges stay visible ±{app.filters.markerWindow} years around their date
        <input type="range" min="0" max="50" step="1" bind:value={app.filters.markerWindow} />
      </label>
      <h3>Lanes</h3>
      <div class="lanes">
        {#each data.lanes as l (l.id)}
          <label><input type="checkbox" checked={!app.hiddenLanes.includes(l.id)} onchange={() => toggleLane(l.id)} /> <span class="sw" style="background:{l.color}"></span>{l.name}</label>
        {/each}
      </div>
      <div class="foot"><button onclick={clearAll}>Clear filters</button></div>
    </div>
  </Window>
{/if}

<style>
  .f {
    padding: 0.5rem 0.9rem 0.8rem;
    font-size: 0.9rem;
  }
  .hint {
    color: var(--text-dim);
    margin: 0 0 0.3rem;
    font-size: 0.84rem;
  }
  h3 {
    font-family: var(--font-display);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    color: var(--accent);
    margin: 0.8rem 0 0.3rem;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }
  .chip {
    background: rgba(201, 166, 90, 0.08);
    border: 1px solid rgba(138, 109, 59, 0.5);
    color: var(--text-dim);
    font: inherit;
    font-size: 0.82rem;
    padding: 0 0.45rem;
    border-radius: 9px;
    cursor: pointer;
  }
  .chip.on {
    background: rgba(201, 166, 90, 0.35);
    color: var(--text);
    border-color: var(--frame-border-light);
  }
  .n {
    margin-left: 0.3rem;
    font-size: 0.7rem;
    opacity: 0.7;
  }
  label {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    margin: 0.15rem 0;
  }
  .range {
    flex-direction: column;
    align-items: stretch;
  }
  .lanes {
    columns: 2;
    font-size: 0.85rem;
  }
  .sw {
    width: 8px;
    height: 8px;
    border-radius: 2px;
    display: inline-block;
  }
  .foot {
    margin-top: 0.8rem;
    text-align: right;
  }
  .foot button {
    background: rgba(201, 166, 90, 0.2);
    border: 1px solid var(--frame-border);
    color: var(--text);
    font: inherit;
    padding: 0.1rem 0.6rem;
    cursor: pointer;
  }
</style>
