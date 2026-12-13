<script lang="ts">
  /**
   * Coverage view (PLAN.md 11.4; DECISIONS.md 2026-12-13): how deeply each lane is written in
   * each time slice. Rows are lanes, columns are slices; a cell shows the lane's depth there
   * (full, partial, brief or planned, with the shares as a small bar). Gaps are shown, never hidden.
   */
  import { app } from '../state/app.svelte';
  import { data, spanOf } from '../data/store.svelte';
  import { openEntry } from '../state/nav.svelte';
  import { formatRange, typeLabel, COMPLETENESS_LABEL } from '../util/format';
  import {
    laneSliceDepth,
    sliceBounds,
    type Completeness,
    type DepthOver,
    type Slice,
  } from '../util/depth';
  import { depthSummary, shortYear, sliceYears } from '../story/library';
  import { tip } from '../ui/tooltip.svelte';
  import Window from '../ui/Window.svelte';
  import type { EntryIndex, Lane } from '../data/types';

  const LEVELS: Completeness[] = ['full', 'partial', 'brief', 'planned'];
  const WORD: Record<Completeness, string> = {
    full: 'Full',
    partial: 'Partial',
    brief: 'Brief',
    planned: 'Planned',
  };

  let x = $state(80);
  let y = $state(70);
  let sliceId = $state('first-cities');
  let laneId = $state<string | null>(null);

  const slice = $derived(data.slices.find((s) => s.id === sliceId) ?? data.slices[0]);

  const groups = $derived(
    data.groups
      .map((g) => ({ group: g, lanes: data.lanes.filter((l) => l.group === g.id) }))
      .filter((g) => g.lanes.length),
  );

  /** Lane × slice depth, computed once. */
  const cells = $derived.by(() => {
    const m = new Map<string, DepthOver | null>();
    for (const l of data.lanes)
      for (const s of data.slices) m.set(`${l.id}|${s.id}`, laneSliceDepth(l, s));
    return m;
  });
  const cell = (l: Lane, s: Slice) => cells.get(`${l.id}|${s.id}`) ?? null;

  function entriesIn(l: Lane, s: Slice): EntryIndex[] {
    const [a, b] = sliceBounds(s);
    return (data.entriesByLane.get(l.id) ?? []).filter((e) => {
      const [ea, eb] = spanOf(e);
      return e.type !== 'overview' && ea < b && eb > a;
    });
  }

  /** For the chosen slice: lanes by depth level. */
  const sliceSummary = $derived.by(() => {
    const by: Record<Completeness, Lane[]> = { full: [], partial: [], brief: [], planned: [] };
    if (!slice) return by;
    for (const l of data.lanes) {
      const d = cell(l, slice);
      if (d) by[d.level].push(l);
    }
    return by;
  });

  const detailLane = $derived(laneId ? data.laneById.get(laneId) : undefined);
  const detailEntries = $derived(detailLane && slice ? entriesIn(detailLane, slice) : []);

  function cellTitle(l: Lane, s: Slice, d: DepthOver): string {
    const shares = LEVELS.filter((lv) => d.share[lv] > 0.005)
      .map((lv) => `${Math.round(d.share[lv] * 100)}% ${lv}`)
      .join(', ');
    return `${l.name} in ${s.name} (${sliceYears(s)}): ${WORD[d.level].toLowerCase()} — ${shares}`;
  }

  function pick(l: Lane, s: Slice) {
    const same = laneId === l.id && sliceId === s.id;
    sliceId = s.id;
    laneId = same ? null : l.id;
  }
</script>

{#if app.coverageOpen}
  <Window
    title="Coverage"
    icon="coverage"
    bind:x
    bind:y
    width={940}
    z={53}
    onclose={() => (app.coverageOpen = false)}
    maxHeight="calc(100vh - 120px)"
  >
    <div class="cv">
      <p class="intro">
        How deeply each lane is written, period by period. <b>Full</b>: Rome-level depth.
        <b>Partial</b>: part of the period is full.
        <b>Brief</b>: short outline entries, to be expanded. <b>Planned</b>: on the timeline, not
        yet written. An empty cell means the lane does not exist in that period. Click a cell for
        its entries.
      </p>
      <div class="legend">
        {#each LEVELS as lv (lv)}<span><i class="c-{lv}"></i>{WORD[lv]}</span>{/each}
        <span class="sum">
          {data.entries.length} entries in {data.lanes.length} lanes · {data.slices.length} periods
        </span>
      </div>

      <div class="gridwrap">
        <div class="grid" style="--cols:{data.slices.length}">
          <div class="corner"></div>
          {#each data.slices as s (s.id)}
            <button
              class="head"
              class:on={s.id === sliceId}
              class:prov={s.provisional}
              onclick={() => ((sliceId = s.id), (laneId = null))}
              title="{s.name}, {sliceYears(s)}{s.provisional ? ' (provisional)' : ''}"
            >
              <span>{shortYear(s.start)}</span><span>{shortYear(s.end)}</span>
            </button>
          {/each}

          {#each groups as g (g.group.id)}
            <div class="gname" style="grid-column: 1 / -1">{g.group.name}</div>
            {#each g.lanes as l (l.id)}
              <div
                class="lname"
                title={`${depthSummary(l)}${l.completenessNote ? `\n${l.completenessNote}` : ''}`}
              >
                <span class="sw" style="background:{l.color}"></span><span class="n">{l.name}</span>
              </div>
              {#each data.slices as s (s.id)}
                {@const d = cell(l, s)}
                {#if d}
                  <button
                    class="cell c-{d.level}"
                    class:col={s.id === sliceId}
                    class:sel={s.id === sliceId && l.id === laneId}
                    onclick={() => pick(l, s)}
                    title={cellTitle(l, s, d)}
                    aria-label={cellTitle(l, s, d)}
                  >
                    {#if d.level !== 'planned' && d.share.planned > 0.02}
                      <span class="share" style="width:{(1 - d.share.planned) * 100}%"></span>
                    {/if}
                  </button>
                {:else}
                  <div class="cell none" class:col={s.id === sliceId}></div>
                {/if}
              {/each}
            {/each}
          {/each}
        </div>
      </div>

      {#if slice}
        <section class="detail">
          <h3>
            {slice.name}
            <span class="yrs">{sliceYears(slice)}{slice.provisional ? ' · provisional' : ''}</span>
          </h3>
          {#if slice.note}<p class="note">{slice.note}</p>{/if}
          {#if detailLane}
            <h4>
              <span class="sw" style="background:{detailLane.color}"></span>{detailLane.name}
              <button class="back" onclick={() => (laneId = null)}>all lanes</button>
            </h4>
            <p class="note">
              {depthSummary(detailLane)}{detailLane.completenessNote
                ? ` — ${detailLane.completenessNote}`
                : ''}
            </p>
            {#if detailEntries.length}
              <ul class="entries">
                {#each detailEntries as e (e.id)}
                  <li>
                    <span class="dot c-{e.completeness}" title={COMPLETENESS_LABEL[e.completeness]}
                    ></span>
                    <button
                      class="entry"
                      use:tip={{ kind: 'entry', id: e.id }}
                      onclick={() => openEntry(e.id, { fly: true })}
                    >
                      {e.title}
                    </button>
                    <span class="meta">{typeLabel(e.type)} · {formatRange(e.start, e.end)}</span>
                  </li>
                {/each}
              </ul>
            {:else}
              <p class="none-t">No entries in this period yet.</p>
            {/if}
          {:else}
            <dl class="levels">
              {#each LEVELS as lv (lv)}
                {#if sliceSummary[lv].length}
                  <dt><i class="c-{lv}"></i>{WORD[lv]} <b>{sliceSummary[lv].length}</b></dt>
                  <dd>
                    {#each sliceSummary[lv] as l, i (l.id)}<button
                        class="lanelink"
                        onclick={() => (laneId = l.id)}
                      >
                        {l.name}
                      </button>{i < sliceSummary[lv].length - 1 ? ' · ' : ''}{/each}
                  </dd>
                {/if}
              {/each}
            </dl>
          {/if}
        </section>
      {/if}
    </div>
  </Window>
{/if}

<style>
  .cv {
    padding: 0.6rem 0.9rem 0.9rem;
    font-size: 0.9rem;
    background: #17130e;
    display: flex;
    flex-direction: column;
    max-height: calc(100vh - 170px);
  }
  /* The grid scrolls on its own so the detail for the chosen cell stays in view. */
  .gridwrap {
    overflow-y: auto;
    min-height: 120px;
    flex: 1 1 auto;
    padding-right: 4px;
  }
  .intro {
    margin: 0 0 0.4rem;
    color: var(--text-dim);
    font-size: 0.86rem;
    line-height: 1.4;
  }
  .legend {
    display: flex;
    gap: 0.9rem;
    align-items: center;
    font-size: 0.8rem;
    margin-bottom: 0.5rem;
  }
  .legend i,
  .levels i {
    display: inline-block;
    width: 12px;
    height: 10px;
    border-radius: 2px;
    margin-right: 0.3rem;
    vertical-align: -1px;
  }
  .sum {
    margin-left: auto;
    color: var(--text-dim);
  }
  .grid {
    display: grid;
    grid-template-columns: 190px repeat(var(--cols), minmax(0, 1fr));
    gap: 2px 3px;
    align-items: stretch;
  }
  .head {
    all: unset;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    font-size: 0.68rem;
    line-height: 1.15;
    color: var(--text-dim);
    position: sticky;
    top: 0;
    background: #17130e;
    z-index: 1;
    padding: 0.15rem 0 0.25rem;
    border-bottom: 2px solid transparent;
    white-space: nowrap;
  }
  .head span:first-child::after {
    content: ' –';
  }
  .head.prov {
    font-style: italic;
    color: #8f846c;
  }
  .head.on {
    color: var(--accent);
    font-weight: 600;
    border-bottom-color: var(--accent);
  }
  .gname {
    margin-top: 0.45rem;
    font-size: 0.7rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--accent);
  }
  .lname {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.84rem;
    min-width: 0;
    cursor: default;
  }
  .lname .n {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sw {
    width: 10px;
    height: 10px;
    border-radius: 2px;
    display: inline-block;
    flex: none;
  }
  .cell {
    all: unset;
    position: relative;
    height: 16px;
    border-radius: 2px;
    cursor: pointer;
    overflow: hidden;
  }
  .cell.none {
    cursor: default;
    background: transparent;
    border: 1px dashed rgba(201, 166, 90, 0.12);
    box-sizing: border-box;
  }
  .cell.col:not(.none) {
    box-shadow: 0 0 0 1px rgba(216, 178, 92, 0.55);
  }
  .cell.sel {
    box-shadow: 0 0 0 2px var(--text) !important;
  }
  .cell:focus-visible {
    outline: 2px solid #8a6d3b;
  }
  /* Part of the cell's period is still planned: the written share is marked underneath. */
  .share {
    position: absolute;
    left: 0;
    bottom: 0;
    height: 3px;
    background: rgba(0, 0, 0, 0.45);
  }
  .c-full {
    background: #5f8f45;
  }
  .c-partial {
    background: #b8902f;
  }
  .c-brief {
    background: #cdb98a;
  }
  .c-planned {
    background: repeating-linear-gradient(
      45deg,
      rgba(216, 205, 180, 0.3) 0 3px,
      rgba(216, 205, 180, 0.08) 3px 6px
    );
  }
  .detail {
    margin-top: 0.6rem;
    border-top: 1px solid var(--frame-border);
    padding-top: 0.5rem;
    flex: 0 0 auto;
    max-height: 34vh;
    overflow-y: auto;
  }
  h3 {
    margin: 0;
    font-size: 1rem;
  }
  .yrs {
    font-weight: normal;
    font-size: 0.85rem;
    color: var(--text-dim);
  }
  h3 {
    color: var(--accent);
  }
  h4 {
    margin: 0.5rem 0 0;
    display: flex;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.95rem;
  }
  .back,
  .lanelink {
    all: unset;
    cursor: pointer;
    color: var(--link);
  }
  .back {
    font-weight: normal;
    font-size: 0.8rem;
    margin-left: auto;
  }
  .back:hover,
  .lanelink:hover {
    text-decoration: underline;
  }
  .note {
    margin: 0.2rem 0;
    font-size: 0.82rem;
    font-style: italic;
    color: var(--text-dim);
  }
  .levels {
    display: grid;
    grid-template-columns: 110px 1fr;
    gap: 0.25rem 0.6rem;
    margin: 0.5rem 0 0;
    font-size: 0.86rem;
  }
  .levels dt {
    white-space: nowrap;
  }
  .levels dd {
    margin: 0;
  }
  .entries {
    margin: 0.3rem 0 0;
    padding: 0;
    list-style: none;
    columns: 2;
    column-gap: 1.2rem;
  }
  .entries li {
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
    color: var(--link);
  }
  .entry:hover {
    text-decoration: underline;
  }
  .meta {
    font-size: 0.75rem;
    color: var(--text-dim);
  }
  .none-t {
    font-style: italic;
    color: var(--text-dim);
  }
</style>
