<script lang="ts">
  import { app } from '../state/app.svelte';
  import { data, personName } from '../data/store.svelte';
  import { openPerson } from '../state/nav.svelte';
  import { formatYear, toAstro, fromAstro, spanLength } from '../util/years';
  import { COMPLETENESS_LABEL } from '../util/format';
  import { tip } from '../ui/tooltip.svelte';
  import Window from '../ui/Window.svelte';
  import Portrait from './Portrait.svelte';
  import type { Person } from '../data/types';

  const lanes = $derived([...data.offices.keys()].filter((l) => data.offices.get(l)!.length));
  let lane = $state('');
  let officeId = $state('');
  let showEmpty = $state(false);
  let order = $state<1 | -1>(1);

  $effect(() => {
    if (app.officesLane && lanes.includes(app.officesLane)) {
      lane = app.officesLane;
      app.officesLane = null;
    }
    if (!lane && lanes.length) lane = lanes.includes('rome') ? 'rome' : lanes[0]!;
  });
  const offices = $derived(data.offices.get(lane) ?? []);
  $effect(() => {
    if (offices.length && !offices.some((o) => o.id === officeId)) officeId = offices.find((o) => o.listed)?.id ?? offices[0]!.id;
  });
  const office = $derived(offices.find((o) => o.id === officeId));

  interface Holding {
    person: Person;
    start: number;
    end: number;
    suffect?: boolean;
    province?: string;
    note?: string;
    approx?: boolean;
  }
  const holdings = $derived.by(() => {
    const out: Holding[] = [];
    for (const p of data.people)
      for (const o of p.offices ?? [])
        if (o.lane === lane && o.office === officeId)
          out.push({ person: p, start: o.start, end: o.end ?? o.start, suffect: o.suffect, province: o.province, note: o.note, approx: o.approx });
    return out.sort((a, b) => (toAstro(a.start) - toAstro(b.start)) * order);
  });

  /** Year-by-year rows for listed offices (holders per historical year). */
  const years = $derived.by(() => {
    if (!office?.listed || !office.period) return null;
    const byYear = new Map<number, Holding[]>();
    for (const h of holdings)
      for (let a = toAstro(h.start); a <= toAstro(h.end); a++) {
        const y = fromAstro(a);
        byYear.set(y, [...(byYear.get(y) ?? []), h]);
      }
    const all: { year: number; holders: Holding[] }[] = [];
    const a0 = toAstro(office.period.start);
    const a1 = toAstro(office.period.end);
    for (let a = a0; a <= a1; a++) {
      const y = fromAstro(a);
      const h = byYear.get(y) ?? [];
      if (h.length || showEmpty) all.push({ year: y, holders: h });
    }
    return order === 1 ? all : all.reverse();
  });

  const coverage = $derived.by(() => {
    if (!office?.period || !office.holdersPerYear) return null;
    const expected = spanLength(office.period.start, office.period.end) * office.holdersPerYear;
    const entered = holdings.reduce((s, h) => s + spanLength(h.start, h.end), 0);
    return { entered, expected };
  });

  let x = $state(Math.max(20, window.innerWidth / 2 - 380));
  let y = $state(80);
</script>

{#if app.officesOpen}
  <Window title="Offices" icon="offices" bind:x bind:y width={760} z={53} onclose={() => (app.officesOpen = false)} maxHeight="calc(100vh - 150px)">
    <div class="ov">
      <div class="controls">
        <select bind:value={lane} aria-label="Lane">
          {#each lanes as l (l)}<option value={l}>{data.laneById.get(l)?.name ?? l}</option>{/each}
        </select>
        <div class="tabs" role="tablist">
          {#each offices as o (o.id)}
            <button role="tab" aria-selected={o.id === officeId} class:on={o.id === officeId} onclick={() => (officeId = o.id)} use:tip={{ kind: 'office', lane, id: o.id }}>{o.name}</button>
          {/each}
        </div>
      </div>
      {#if office}
        <p class="desc">{office.description}</p>
        <div class="cov">
          {#if office.completeness !== 'full'}<span class="badge">{COMPLETENESS_LABEL[office.completeness]}</span>{/if}
          {#if coverage}
            <span>{coverage.entered} of ~{coverage.expected.toLocaleString('en')} holder-years entered{office.period ? ` (${formatYear(office.period.start)} – ${formatYear(office.period.end)})` : ''}</span>
          {:else}
            <span>{holdings.length} holders entered</span>
          {/if}
          {#if office.completenessNote}<span class="note">{office.completenessNote}</span>{/if}
        </div>
        <div class="opts">
          <button onclick={() => (order = order === 1 ? -1 : 1)}>{order === 1 ? 'Oldest first ▲' : 'Newest first ▼'}</button>
          {#if years}<label><input type="checkbox" bind:checked={showEmpty} /> Show years with no holder entered yet</label>{/if}
        </div>
        {#if years}
          <table>
            <thead><tr><th>Year</th><th>Holders</th></tr></thead>
            <tbody>
              {#each years as row (row.year)}
                <tr class:empty={!row.holders.length}>
                  <td class="yr">{formatYear(row.year)}</td>
                  <td>
                    {#if row.holders.length}
                      {#each row.holders as h (h.person.id + h.start)}
                        <button class="holder" onclick={(ev) => openPerson(h.person.id, ev)} use:tip={{ kind: 'person', id: h.person.id }}>
                          <Portrait person={h.person} size={20} />
                          {personName(h.person)}{h.suffect ? ' (suffect)' : ''}{h.approx ? ' (date uncertain)' : ''}
                        </button>
                      {/each}
                    {:else}
                      <span class="missing">not yet entered</span>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
          {#if !years.length}<p class="dim">No holders entered yet.</p>{/if}
        {:else}
          <table>
            <thead><tr><th>Years</th><th>Holder</th><th>Notes</th></tr></thead>
            <tbody>
              {#each holdings as h (h.person.id + h.start)}
                <tr>
                  <td class="yr">{h.start === h.end ? formatYear(h.start) : `${formatYear(h.start)} – ${formatYear(h.end)}`}</td>
                  <td><button class="holder" onclick={(ev) => openPerson(h.person.id, ev)} use:tip={{ kind: 'person', id: h.person.id }}><Portrait person={h.person} size={20} />{personName(h.person)}</button></td>
                  <td class="dim">{[h.province, h.note].filter(Boolean).join(' · ')}</td>
                </tr>
              {/each}
            </tbody>
          </table>
          {#if !holdings.length}<p class="dim">No holders entered yet.</p>{/if}
        {/if}
      {/if}
    </div>
  </Window>
{/if}

<style>
  .ov {
    padding: 0.5rem 0.85rem 0.8rem;
    font-size: 0.9rem;
  }
  .controls {
    display: flex;
    gap: 0.6rem;
    align-items: center;
    flex-wrap: wrap;
  }
  select {
    background: #16120e;
    color: var(--text);
    border: 1px solid var(--frame-border);
    font: inherit;
    padding: 0.1rem 0.3rem;
  }
  .tabs {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem;
  }
  .tabs button {
    background: none;
    border: 1px solid transparent;
    color: var(--text-dim);
    font: inherit;
    font-size: 0.86rem;
    padding: 0.05rem 0.5rem;
    cursor: pointer;
    border-radius: 2px;
  }
  .tabs button.on {
    color: var(--text);
    border-color: var(--frame-border-light);
    background: rgba(201, 166, 90, 0.18);
  }
  .desc {
    margin: 0.5rem 0 0.3rem;
  }
  .cov {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: baseline;
    color: var(--text-dim);
    font-size: 0.84rem;
  }
  .badge {
    border: 1px dashed #c98a7a;
    color: #e8a594;
    padding: 0 0.35rem;
    font-size: 0.75rem;
  }
  .note {
    font-style: italic;
  }
  .opts {
    display: flex;
    gap: 0.8rem;
    align-items: center;
    margin: 0.4rem 0;
    font-size: 0.84rem;
  }
  .opts button {
    background: rgba(201, 166, 90, 0.15);
    border: 1px solid var(--frame-border);
    color: var(--text);
    font: inherit;
    font-size: 0.82rem;
    padding: 0 0.5rem;
    cursor: pointer;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th {
    text-align: left;
    font-weight: normal;
    color: var(--accent);
    font-size: 0.76rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    border-bottom: 1px solid var(--frame-border);
  }
  td {
    padding: 0.15rem 0.4rem 0.15rem 0;
    border-bottom: 1px solid rgba(138, 109, 59, 0.18);
  }
  .yr {
    white-space: nowrap;
    width: 7rem;
  }
  .holder {
    display: inline-flex;
    align-items: center;
    gap: 0.3rem;
    background: none;
    border: none;
    color: var(--text);
    font: inherit;
    padding: 0 0.6rem 0 0;
    cursor: pointer;
  }
  .holder :global(.inner) {
    padding: 1px;
  }
  .holder:hover {
    color: var(--link);
  }
  tr.empty td {
    opacity: 0.6;
  }
  .missing {
    font-style: italic;
    color: var(--text-dim);
  }
  .dim {
    color: var(--text-dim);
  }
</style>
