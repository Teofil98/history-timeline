<script lang="ts">
  import { app } from '../state/app.svelte';
  import { data, personName, personSpan, spanOf } from '../data/store.svelte';
  import { openEntry, openPerson } from '../state/nav.svelte';
  import { tToX, visibleYears } from './view';
  import { uToT } from './scale';
  import { tip } from '../ui/tooltip.svelte';
  import type { EntryIndex, Lane, Person } from '../data/types';

  interface Props {
    lane: Lane;
    width: number;
  }
  let { lane, width }: Props = $props();

  const BAND_TYPES = ['overview', 'period', 'dynasty'];
  // Rulers, and in prehistory human species and archaeological cultures, which overlap in time.
  const BAR_TYPES = ['ruler', 'species', 'culture'];
  const POINT_TYPES = ['battle', 'siege', 'event', 'site'];
  // Statesmen ('person' entries) appear in the People sub-lane, not as bars (they would overlap).
  const WAR_TYPES = ['war', 'concept', 'economy', 'institution', 'city', 'work'];

  /** Level of detail: zoomed out shows only the most important entries. */
  const minImportance = $derived.by(() => {
    void app.viewU0;
    void app.viewU1;
    const span = visibleYears();
    return span > 4000 ? 5 : span > 900 ? 4 : span > 200 ? 3 : span > 60 ? 2 : 1;
  });

  function matchesFilters(e: EntryIndex): boolean {
    const f = app.filters;
    if (f.types.length && !f.types.includes(e.type)) return false;
    if (f.tags.length && !e.tags.some((t) => f.tags.includes(t))) return false;
    if (f.hasDocumentary && !e.hasDocumentary) return false;
    if (f.hasFilm && !e.hasFilm) return false;
    if (f.hasGame && !e.hasGame) return false;
    return true;
  }

  interface Item {
    e: EntryIndex;
    x0: number;
    x1: number;
    dim: boolean;
    /** Stacking row for overlapping bars, or label line for overlapping bands. */
    row: number;
  }

  /** Greedy packing of overlapping items into rows; `labelW` is the room a label needs. */
  function pack(list: Item[], labelW: (it: Item) => number): number {
    const ends: number[] = [];
    for (const it of [...list].sort((a, b) => a.x0 - b.x0)) {
      const end = Math.max(it.x1, it.x0 + labelW(it));
      let r = ends.findIndex((e) => e + 2 <= it.x0);
      if (r < 0) {
        ends.push(end);
        r = ends.length - 1;
      } else ends[r] = end;
      it.row = r;
    }
    return ends.length;
  }

  const items = $derived.by(() => {
    const out = { bands: [] as Item[], bars: [] as Item[], wars: [] as Item[], points: [] as Item[], barRows: 1, bandRows: 1 };
    const t0 = uToT(app.viewU0);
    const t1 = uToT(app.viewU1);
    for (const e of data.entriesByLane.get(lane.id) ?? []) {
      const [a, b] = spanOf(e);
      if (b < t0 || a > t1) continue;
      const isBand = BAND_TYPES.includes(e.type);
      if (e.type === 'overview' || e.type === 'person') continue;
      if (e.importance < (isBand ? minImportance - 1 : minImportance)) continue;
      const x0 = tToX(a, width);
      const x1 = tToX(b, width);
      const it = { e, x0, x1, dim: !matchesFilters(e), row: 0 };
      const point = POINT_TYPES.includes(e.type) && x1 - x0 < 10;
      if (isBand) out.bands.push(it);
      else if (BAR_TYPES.includes(e.type)) out.bars.push(it);
      else if (point) out.points.push(it);
      else if (WAR_TYPES.includes(e.type) || POINT_TYPES.includes(e.type)) out.wars.push(it);
    }
    // Band labels are small capitals (about 7 px a letter) and are clipped at the band's end.
    out.bandRows = Math.max(1, pack(out.bands, (it) => Math.min(it.x1 - it.x0, it.e.title.length * 7 + 10)));
    out.barRows = Math.max(1, Math.min(4, pack(out.bars, () => 40)));
    return out;
  });

  // ---- People sub-lane ----
  const showPeople = $derived(app.peopleLanes.includes(lane.id));
  const MAX_PEOPLE_ROWS = 5;

  const people = $derived.by(() => {
    if (!showPeople) return { rows: [] as { p: Person; x0: number; x1: number }[][], more: 0 };
    const span = visibleYears();
    const tiers = span > 300 ? ['A'] : span > 40 ? ['A', 'B'] : ['A', 'B', 'C'];
    const t0 = uToT(app.viewU0);
    const t1 = uToT(app.viewU1);
    const candidates = data.people
      .filter((p) => p.lane === lane.id && tiers.includes(p.tier) && p.confidence !== 'unverified')
      .map((p) => ({ p, s: personSpan(p) }))
      .filter((x): x is { p: Person; s: [number, number] } => !!x.s && x.s[1] >= t0 && x.s[0] <= t1)
      .sort((a, b) => b.p.importance - a.p.importance || a.s[0] - b.s[0]);
    const rows: { p: Person; x0: number; x1: number }[][] = [];
    const ends: number[] = [];
    let more = 0;
    for (const { p, s } of candidates) {
      const x0 = tToX(s[0], width);
      const x1 = Math.max(x0 + 6, tToX(s[1], width));
      const labelEnd = x0 + Math.max(x1 - x0, 8);
      let r = ends.findIndex((end) => end + 4 <= x0);
      if (r < 0 && rows.length < MAX_PEOPLE_ROWS) {
        rows.push([]);
        ends.push(-Infinity);
        r = rows.length - 1;
      }
      if (r < 0) {
        more++;
        continue;
      }
      rows[r]!.push({ p, x0, x1 });
      ends[r] = labelEnd;
    }
    return { rows, more };
  });

  /** Lane height grows with stacked bars (rulers never overlap, so Rome keeps 34 px). */
  const barTop = $derived(items.bandRows > 1 ? 6 + items.bandRows * 10 : 9);
  const mainH = $derived(Math.max(34, barTop + items.barRows * 17 + 9));
  const yearX = $derived(tToX(app.t, width));
  const clampL = (x: number) => Math.max(-2, x);
  const clampW = (x0: number, x1: number) => Math.max(2, Math.min(width + 2, x1) - clampL(x0));
</script>

<div class="track" style="--lane:{lane.color}">
  <div class="main" style="height:{mainH}px">
    {#each items.bands as it (it.e.id)}
      <button
        class="band"
        class:planned={it.e.completeness === 'planned'}
        class:dim={it.dim}
        class:active={app.entryId === it.e.id}
        style="left:{clampL(it.x0)}px; width:{clampW(it.x0, it.x1)}px; height:{mainH - 2}px; --row:{it.row}"
        use:tip={{ kind: 'entry', id: it.e.id }}
        onclick={() => openEntry(it.e.id)}
      >
        <span>{it.e.title}</span>
      </button>
    {/each}
    {#each items.bars as it (it.e.id)}
      <button
        class="bar"
        class:planned={it.e.completeness === 'planned'}
        class:dim={it.dim}
        class:active={app.entryId === it.e.id}
        style="left:{clampL(it.x0)}px; width:{clampW(it.x0, it.x1)}px; top:{barTop + Math.min(it.row, 3) * 17}px"
        use:tip={{ kind: 'entry', id: it.e.id }}
        onclick={() => openEntry(it.e.id)}
      >
        <span>{it.e.title}</span>
      </button>
    {/each}
    {#each items.wars as it (it.e.id)}
      <button
        class="war"
        class:peace={!['war', 'battle', 'siege'].includes(it.e.type)}
        class:planned={it.e.completeness === 'planned'}
        class:dim={it.dim}
        class:active={app.entryId === it.e.id}
        style="left:{clampL(it.x0)}px; width:{clampW(it.x0, it.x1)}px; top:{mainH - 9}px"
        use:tip={{ kind: 'entry', id: it.e.id }}
        onclick={() => openEntry(it.e.id)}
        aria-label={it.e.title}
      >
        <span>{it.e.title}</span>
      </button>
    {/each}
    {#each items.points as it (it.e.id)}
      <button
        class="point"
        class:planned={it.e.completeness === 'planned'}
        class:dim={it.dim}
        class:active={app.entryId === it.e.id}
        style="left:{it.x0}px; top:{mainH - 10}px"
        use:tip={{ kind: 'entry', id: it.e.id }}
        onclick={() => openEntry(it.e.id)}
        aria-label={it.e.title}
      ></button>
    {/each}
  </div>
  {#if showPeople}
    <div class="people" style="height:{Math.max(1, people.rows.length) * 16 + 4}px">
      {#each people.rows as row, r (r)}
        {#each row as it (it.p.id)}
          <button
            class="life tier-{it.p.tier}"
            style="left:{clampL(it.x0)}px; width:{clampW(it.x0, it.x1)}px; top:{r * 16 + 2}px"
            use:tip={{ kind: 'person', id: it.p.id }}
            onclick={(ev) => openPerson(it.p.id, ev)}
          >
            <span>{personName(it.p)}</span>
          </button>
        {/each}
      {/each}
      {#if !people.rows.length}<div class="none">No people with known dates in view</div>{/if}
      {#if people.more}
        <button
          class="more"
          onclick={() => {
            app.peopleQuery = { lane: lane.id, from: uToT(app.viewU0), to: uToT(app.viewU1) };
            app.peopleOpen = true;
          }}>+{people.more} more</button
        >
      {/if}
    </div>
  {/if}
  {#if yearX >= 0 && yearX <= width}<div class="yearline" style="left:{yearX}px"></div>{/if}
</div>

<style>
  .track {
    position: relative;
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }
  .main {
    position: relative;
    height: 34px;
  }
  button {
    position: absolute;
    padding: 0;
    margin: 0;
    font: inherit;
    border: none;
    cursor: pointer;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    text-align: left;
    color: var(--text);
  }
  button span {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: 0 4px;
  }
  .band {
    top: 1px;
    height: 32px;
    background: color-mix(in srgb, var(--lane) 16%, transparent);
    border-left: 1px solid color-mix(in srgb, var(--lane) 60%, transparent);
    font-size: 0.68rem;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: color-mix(in srgb, var(--lane) 50%, #e8dcc0);
    line-height: 1;
  }
  .band span {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(3px + var(--row, 0) * 10px);
  }
  .bar {
    top: 9px;
    height: 15px;
    background: color-mix(in srgb, var(--lane) 62%, #1b150f);
    border: 1px solid color-mix(in srgb, var(--lane) 80%, #000);
    border-radius: 2px;
    font-size: 0.72rem;
    line-height: 13px;
  }
  .war {
    top: 25px;
    height: 7px;
    background: color-mix(in srgb, #b5503c 70%, transparent);
    border-radius: 1px;
    font-size: 0;
  }
  /* Events, concepts and other non-military spans take the lane's colour, not war red. */
  .war.peace {
    background: color-mix(in srgb, var(--lane) 75%, #e8dcc0);
  }
  .point {
    top: 24px;
    width: 9px;
    height: 9px;
    margin-left: -4.5px;
    transform: rotate(45deg);
    background: #c8604a;
    border: 1px solid #2a120c;
  }
  .planned {
    background: transparent !important;
    border: 1px dashed color-mix(in srgb, var(--lane) 70%, #ddd) !important;
    color: var(--text-dim);
  }
  .point.planned {
    border-style: dashed;
  }
  .dim {
    opacity: 0.22;
  }
  .active {
    outline: 2px solid var(--accent);
    outline-offset: -1px;
    z-index: 2;
  }
  button:hover {
    filter: brightness(1.25);
    z-index: 3;
  }
  .people {
    position: relative;
    border-top: 1px dotted rgba(201, 166, 90, 0.25);
  }
  .life {
    height: 13px;
    font-size: 0.66rem;
    line-height: 12px;
    border-radius: 6px;
    background: rgba(220, 205, 170, 0.18);
    border: 1px solid rgba(220, 205, 170, 0.35);
  }
  .life.tier-A {
    background: color-mix(in srgb, var(--lane) 45%, #1b150f);
    border-color: color-mix(in srgb, var(--lane) 80%, #000);
  }
  .life.tier-B {
    background: rgba(220, 205, 170, 0.28);
  }
  .more {
    right: 4px;
    bottom: 2px;
    font-size: 0.68rem;
    padding: 0 6px;
    background: rgba(201, 166, 90, 0.3);
    border: 1px solid var(--frame-border);
    border-radius: 8px;
  }
  .none {
    font-size: 0.7rem;
    color: var(--text-dim);
    padding: 1px 6px;
  }
  .yearline {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 0;
    border-left: 1px solid rgba(216, 178, 92, 0.85);
    pointer-events: none;
    z-index: 4;
  }
</style>
