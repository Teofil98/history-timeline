<script lang="ts">
  /** Compact card for a map marker that has no full entry of its own (PLAN.md 7.4). */
  import { app } from '../state/app.svelte';
  import { data, personName } from '../data/store.svelte';
  import { openEntry, openPerson } from '../state/nav.svelte';
  import { formatDate } from '../util/years';
  import { formatRange } from '../util/format';
  import { tip } from '../ui/tooltip.svelte';
  import Window from '../ui/Window.svelte';

  const m = $derived(app.markerCard ? data.markerById.get(app.markerCard) : undefined);
  const listedIn = $derived(m ? (data.markerEntries.get(m.id) ?? []) : []);
  let x = $state(Math.max(20, window.innerWidth / 2 + 60));
  let y = $state(120);
</script>

{#if m}
  <Window title={m.title} icon="marker" bind:x bind:y width={380} z={56} onclose={() => (app.markerCard = null)}>
    <div class="mc">
      <div class="kicker">{m.type === 'site' ? 'archaeological site' : m.type}{m.date ? ` · ${formatDate(m.date)}` : m.start ? ` · ${formatRange(m.start, m.end)}` : ''}</div>
      {#if m.sides}<p><b>Sides:</b> {m.sides.join(' vs. ')}</p>{/if}
      {#if m.commanders}
        {#each Object.entries(m.commanders) as [side, ids] (side)}
          <p>
            <b>{side}:</b>
            {#each ids as id, i (id)}{#if i}, {/if}<button class="lnk" use:tip={{ kind: 'person', id }} onclick={(ev) => openPerson(id, ev)}>{personName(data.personById.get(id))}</button>{/each}
          </p>
        {/each}
      {/if}
      {#if m.strength}<p><b>Strength:</b> {Object.entries(m.strength).map(([k, v]) => `${k}: ${v}`).join('; ')}</p>{/if}
      {#if m.outcome}<p><b>Outcome:</b> {m.outcome}</p>{/if}
      {#if m.duration}<p><b>Duration:</b> {m.duration}</p>{/if}
      {#if m.capitalOf?.length}<p><b>Capital of:</b> {m.capitalOf.map((c) => data.laneById.get(c.lane)?.name).join(', ')}</p>{/if}
      {#if m.location}
        <p class="dim">
          Location confidence: {m.location.confidence}{m.location.note ? `. ${m.location.note}` : ''}
          {#if m.location.pleiades}· <a href="https://pleiades.stoa.org/places/{m.location.pleiades}" target="_blank" rel="noopener noreferrer">Pleiades {m.location.pleiades}</a>{/if}
        </p>
      {/if}
      <p class="dim">Source: {m.source}</p>
      {#if m.entry || listedIn.length}
        <div class="entries">
          {#each [...new Set([m.entry, ...listedIn].filter((e): e is string => !!e))] as id (id)}
            <button class="lnk" use:tip={{ kind: 'entry', id }} onclick={() => openEntry(id)}>Read: {data.entryById.get(id)?.title}</button>
          {/each}
        </div>
      {/if}
    </div>
  </Window>
{/if}

<style>
  .mc {
    padding: 0.5rem 0.85rem 0.8rem;
    font-size: 0.92rem;
  }
  .kicker {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent);
  }
  p {
    margin: 0.3rem 0;
  }
  .dim {
    color: var(--text-dim);
    font-size: 0.85rem;
  }
  a,
  .lnk {
    color: var(--link);
  }
  .lnk {
    background: none;
    border: none;
    font: inherit;
    padding: 0;
    cursor: pointer;
  }
  .entries {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.2rem;
    margin-top: 0.4rem;
  }
</style>
