<script lang="ts">
  /**
   * Coverage view (PLAN.md 11.4): how much of each lane is written in full depth, partially,
   * briefly or only planned. Gaps are listed, never hidden.
   */
  import { app } from '../state/app.svelte';
  import { data } from '../data/store.svelte';
  import { openEntry } from '../state/nav.svelte';
  import { formatRange, typeLabel, COMPLETENESS_LABEL } from '../util/format';
  import { toAstro } from '../util/years';
  import { tip } from '../ui/tooltip.svelte';
  import Window from '../ui/Window.svelte';
  import type { Completeness, EntryIndex } from '../data/types';

  const LEVELS: Completeness[] = ['full', 'partial', 'brief', 'planned'];
  const SHORT: Record<Completeness, string> = { full: 'Full', partial: 'Partial', brief: 'Brief', planned: 'Planned' };

  let x = $state(120);
  let y = $state(90);
  let open = $state<string | null>(null);
  let only = $state<Completeness | 'all'>('all');

  interface Row {
    laneId: string;
    name: string;
    color: string;
    status: Completeness;
    note?: string;
    counts: Record<Completeness, number>;
    total: number;
    people: { B: number; C: number; D: number };
    entries: EntryIndex[];
  }

  const groups = $derived.by(() => {
    const peopleByLane = new Map<string, { B: number; C: number; D: number }>();
    for (const p of data.people) {
      const c = peopleByLane.get(p.lane) ?? { B: 0, C: 0, D: 0 };
      if (p.tier === 'A' || p.tier === 'B') c.B++;
      else c[p.tier]++;
      peopleByLane.set(p.lane, c);
    }
    return [...data.groups]
      .sort((a, b) => a.order - b.order)
      .map((g) => ({
        group: g,
        rows: data.lanes
          .filter((l) => l.group === g.id)
          .sort((a, b) => a.order - b.order)
          .map((l): Row => {
            const entries = [...(data.entriesByLane.get(l.id) ?? [])].sort((a, b) => toAstro(a.start.year) - toAstro(b.start.year));
            const counts = { full: 0, partial: 0, brief: 0, planned: 0 };
            for (const e of entries) counts[e.completeness]++;
            return {
              laneId: l.id,
              name: l.name,
              color: l.color,
              status: l.completeness,
              note: l.completenessNote,
              counts,
              total: entries.length,
              people: peopleByLane.get(l.id) ?? { B: 0, C: 0, D: 0 },
              entries,
            };
          }),
      }));
  });

  const totals = $derived.by(() => {
    const t = { full: 0, partial: 0, brief: 0, planned: 0 };
    for (const e of data.entries) t[e.completeness]++;
    return t;
  });
</script>

{#if app.coverageOpen}
  <Window title="Coverage" icon="coverage" bind:x bind:y width={720} z={53} onclose={() => (app.coverageOpen = false)} maxHeight="calc(100vh - 150px)">
    <div class="cv">
      <p class="intro">
        How far each lane is written. <b>Full</b>: Rome-level depth. <b>Partial</b>: some sections still short. <b>Brief</b>: a short
        outline entry, to be expanded. <b>Planned</b>: on the timeline, not yet written.
      </p>
      <div class="totals">
        {#each LEVELS as lv (lv)}
          <button class="chip c-{lv}" class:on={only === lv} onclick={() => (only = only === lv ? 'all' : lv)} title={COMPLETENESS_LABEL[lv]}>
            {SHORT[lv]} <b>{totals[lv]}</b>
          </button>
        {/each}
        <span class="sum">{data.entries.length} entries in {data.lanes.length} lanes</span>
      </div>
      {#each groups as g (g.group.id)}
        <h3>{g.group.name}</h3>
        <table>
          <tbody>
            {#each g.rows as r (r.laneId)}
              <tr class="lane" class:open={open === r.laneId}>
                <td class="name">
                  <button onclick={() => (open = open === r.laneId ? null : r.laneId)} disabled={!r.total} aria-expanded={open === r.laneId}>
                    <span class="sw" style="background:{r.color}"></span>{r.name}
                  </button>
                </td>
                <td class="status"><span class="badge c-{r.status}" title={r.note}>{SHORT[r.status]}</span></td>
                <td class="bar">
                  {#if r.total}
                    <div class="stack" title="{r.counts.full} full · {r.counts.partial} partial · {r.counts.brief} brief · {r.counts.planned} planned">
                      {#each LEVELS as lv (lv)}
                        {#if r.counts[lv]}<span class="seg c-{lv}" style="flex:{r.counts[lv]}"></span>{/if}
                      {/each}
                    </div>
                  {:else}
                    <span class="none">no entries yet</span>
                  {/if}
                </td>
                <td class="num">{r.counts.full}/{r.total}</td>
                <td class="ppl" title="People: Tier A/B records, Tier C cards, Tier D records">
                  {#if r.people.B + r.people.C + r.people.D}{r.people.B + r.people.C + r.people.D} people{/if}
                </td>
              </tr>
              {#if open === r.laneId}
                <tr class="detail">
                  <td colspan="5">
                    {#if r.note}<p class="note">{r.note}</p>{/if}
                    <ul>
                      {#each r.entries.filter((e) => only === 'all' || e.completeness === only) as e (e.id)}
                        <li>
                          <span class="dot c-{e.completeness}" title={COMPLETENESS_LABEL[e.completeness]}></span>
                          <button class="entry" use:tip={{ kind: 'entry', id: e.id }} onclick={() => openEntry(e.id, { fly: true })}>{e.title}</button>
                          <span class="meta">{typeLabel(e.type)} · {formatRange(e.start, e.end)}</span>
                        </li>
                      {/each}
                    </ul>
                  </td>
                </tr>
              {/if}
            {/each}
          </tbody>
        </table>
      {/each}
    </div>
  </Window>
{/if}

<style>
  .cv {
    padding: 0.6rem 0.9rem 0.9rem;
    font-size: 0.9rem;
  }
  .intro {
    margin: 0 0 0.5rem;
    color: var(--ink-soft, #5a4a32);
  }
  .totals {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
    margin-bottom: 0.4rem;
  }
  .chip {
    border: 1px solid rgba(138, 109, 59, 0.5);
    border-radius: 3px;
    padding: 0.15rem 0.5rem;
    background: rgba(255, 250, 235, 0.6);
    cursor: pointer;
    font: inherit;
  }
  .chip.on {
    outline: 2px solid var(--accent, #8a6d3b);
  }
  .sum {
    margin-left: auto;
    color: #6b5a40;
    font-size: 0.85rem;
  }
  h3 {
    margin: 0.8rem 0 0.2rem;
    font-size: 0.8rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #6b5a40;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  td {
    padding: 0.18rem 0.3rem;
    border-bottom: 1px solid rgba(138, 109, 59, 0.15);
    vertical-align: middle;
  }
  .name {
    width: 34%;
  }
  .name button {
    all: unset;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
  }
  .name button:disabled {
    cursor: default;
    color: #7a6a52;
  }
  .sw {
    width: 10px;
    height: 10px;
    border-radius: 2px;
    display: inline-block;
  }
  .status {
    width: 70px;
  }
  .badge {
    font-size: 0.72rem;
    padding: 0.05rem 0.35rem;
    border-radius: 2px;
  }
  .stack {
    display: flex;
    height: 9px;
    border-radius: 2px;
    overflow: hidden;
    background: rgba(138, 109, 59, 0.12);
  }
  .none {
    font-size: 0.78rem;
    color: #9a8a70;
    font-style: italic;
  }
  .num,
  .ppl {
    text-align: right;
    white-space: nowrap;
    font-size: 0.8rem;
    color: #6b5a40;
    width: 64px;
  }
  .ppl {
    width: 84px;
  }
  .c-full {
    background: #4f7a3a;
    color: #fff;
  }
  .c-partial {
    background: #a8862e;
    color: #fff;
  }
  .c-brief {
    background: #c9b27a;
    color: #2a2010;
  }
  .c-planned {
    background: repeating-linear-gradient(45deg, #d8cdb4 0 3px, #efe6d0 3px 6px);
    color: #4a3d28;
  }
  .chip.c-full,
  .chip.c-partial,
  .chip.c-brief,
  .chip.c-planned {
    border-color: transparent;
  }
  .detail ul {
    margin: 0.2rem 0 0.4rem;
    padding: 0;
    list-style: none;
    columns: 2;
    column-gap: 1.2rem;
  }
  .detail li {
    break-inside: avoid;
    display: flex;
    align-items: baseline;
    gap: 0.35rem;
    padding: 0.08rem 0;
  }
  .dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex: none;
    align-self: center;
  }
  .entry {
    all: unset;
    cursor: pointer;
    color: var(--link, #6b3a12);
  }
  .entry:hover {
    text-decoration: underline;
  }
  .meta {
    font-size: 0.75rem;
    color: #8a7a60;
  }
  .note {
    margin: 0.2rem 0;
    font-size: 0.82rem;
    font-style: italic;
  }
</style>
