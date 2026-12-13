<script lang="ts">
  import { safeHtml } from '../util/sanitize';
  import { tooltips, richLinks, LOCK_MS, type Tip } from './tooltip.svelte';
  import { data, personName } from '../data/store.svelte';
  import { app } from '../state/app.svelte';
  import { openEntry, openPerson, showDate, showPlace } from '../state/nav.svelte';
  import { formatRange, personDates, typeLabel, COMPLETENESS_LABEL } from '../util/format';
  import { formatDate } from '../util/years';
  import Portrait from '../people/Portrait.svelte';

  const handlers = { person: (id: string, ev: MouseEvent) => openPerson(id, ev), entry: (id: string) => openEntry(id) };

  function place(node: HTMLElement, t: Tip) {
    const position = () => {
      const w = node.offsetWidth;
      const h = node.offsetHeight;
      const r = t.rect;
      let left = Math.min(Math.max(8, r.left), window.innerWidth - w - 8);
      let top = r.bottom + 6;
      if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 6);
      node.style.left = `${left}px`;
      node.style.top = `${top}px`;
    };
    position();
    const ro = new ResizeObserver(position);
    ro.observe(node);
    return { destroy: () => ro.disconnect() };
  }

  function mainTitle(id: string): string {
    const p = data.personById.get(id);
    if (!p) return '';
    if (p.entry) {
      const e = data.entryById.get(p.entry);
      if (e?.type === 'ruler') return `${e.subtype ? e.subtype[0]!.toUpperCase() + e.subtype.slice(1) : 'Ruler'} of ${data.laneById.get(e.lane)?.name ?? e.lane}, ${formatRange(e.start, e.end)}`;
    }
    const o = p.offices?.[0];
    if (o) {
      const office = data.offices.get(o.lane)?.find((x) => x.id === o.office);
      return `${office?.name ?? o.office} ${formatRange({ year: o.start }, o.end && o.end !== o.start ? { year: o.end } : undefined)}`;
    }
    return (p.roles ?? []).map((r) => data.roleById.get(r)?.label ?? r).slice(0, 3).join(' · ');
  }
</script>

{#each tooltips.stack as t, level (t.uid)}
  <div
    class="tooltip frame"
    class:locked={t.locked}
    data-tip-level={level}
    style="z-index:{1000 + level}"
    role="tooltip"
    use:place={t}
    onmouseenter={() => tooltips.tipEnter(level)}
    onmouseleave={() => tooltips.tipLeave(level)}
    use:richLinks={handlers}
  >
    {#if !t.locked}<div class="lockbar" style="animation-duration:{LOCK_MS}ms"></div>{/if}
    {#if t.content.kind === 'person'}
      {@const p = data.personById.get(t.content.id)}
      {#if p}
        <div class="person">
          <Portrait person={p} size={56} />
          <div>
            <div class="name">{personName(p)}</div>
            {#if p.displayName && p.displayName !== p.name}<div class="dim small">{p.name}</div>{/if}
            <div class="dim small">{personDates(p)}{#if p.epithet} · {p.epithet}{/if}</div>
            <div class="small">{mainTitle(p.id)}</div>
            {#if p.summary}<div class="small summary">{p.summary}</div>{/if}
          </div>
        </div>
      {/if}
    {:else if t.content.kind === 'entry'}
      {@const e = data.entryById.get(t.content.id)}
      {#if e}
        <div class="kicker">{typeLabel(e.type, e.subtype)} · {formatRange(e.start, e.end)}</div>
        <div class="name">{e.title}</div>
        {#if e.summary}<p class="small">{e.summary}</p>{/if}
        {#if e.completeness !== 'full'}<div class="badge {e.completeness}">{COMPLETENESS_LABEL[e.completeness]}</div>{/if}
      {/if}
    {:else if t.content.kind === 'term'}
      {@const g = data.glossary.get(t.content.id)}
      {#if g}
        <div class="name"><i>{g.term}</i>{#if g.language && g.language !== 'english'}<span class="dim small"> ({g.language})</span>{/if}</div>
        <p class="small">
          <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by safeHtml (DOMPurify) -->
          {@html safeHtml(g.html ?? g.definition)}
        </p>
      {/if}
    {:else if t.content.kind === 'tag'}
      {@const tg = data.tagById.get(t.content.id)}
      <div class="name">{tg?.label ?? t.content.id}</div>
      <p class="small">{tg?.description}</p>
    {:else if t.content.kind === 'role'}
      {@const r = data.roleById.get(t.content.id)}
      <div class="name">{r?.label ?? t.content.id}</div>
      <p class="small">{r?.description}</p>
    {:else if t.content.kind === 'office'}
      {@const c = t.content}
      {@const o = data.offices.get(c.lane)?.find((x) => x.id === c.id)}
      <div class="name">{o?.name ?? c.id}</div>
      <p class="small">{o?.description}</p>
    {:else if t.content.kind === 'ref'}
      {@const it = data.references.get(t.content.id) ?? data.fiction.get(t.content.id)}
      {#if it}
        <div class="name"><i>{it.title}</i></div>
        <div class="dim small">{(it.authors ?? []).join(', ') || it.director || it.creator || it.broadcaster || it.developer} · {it.year}</div>
        <p class="small">{it.note}</p>
      {/if}
    {:else if t.content.kind === 'marker'}
      {@const m = data.markerById.get(t.content.id)}
      {#if m}
        <div class="kicker">{m.type}{#if m.date} · {formatDate(m.date)}{/if}</div>
        <div class="name">{m.title}</div>
        {#if m.sides}<div class="small">{m.sides.join(' vs. ')}</div>{/if}
        {#if m.outcome}<div class="small">{m.outcome}</div>{/if}
      {/if}
    {:else if t.content.kind === 'place'}
      {@const pl = data.placeById.get(t.content.id)}
      {#if pl}
        <div class="kicker">{pl.kind}{#if pl.location?.confidence === 'low'} · location uncertain{:else if !pl.location} · location unknown{/if}</div>
        <div class="name">{pl.name}</div>
        {#if pl.altNames?.length}<div class="dim small">{pl.altNames.join(' · ')}</div>{/if}
        <p class="small">
          <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by safeHtml (DOMPurify) -->
          {@html safeHtml(pl.html ?? pl.description)}
        </p>
        {#if pl.location}
          {#if t.locked}<button class="maplink" onclick={() => showPlace(pl.id)}>Show on the map</button>{:else}<div class="dim small hint">Click to show on the map</div>{/if}
        {/if}
      {/if}
    {:else if t.content.kind === 'date'}
      {@const d = t.content.date}
      <div class="kicker">Date</div>
      <div class="name">{formatDate(d)}</div>
      {#if t.locked}
        <button class="maplink" onclick={() => showDate(d)}>Go to this date</button>
      {:else}
        <div class="dim small hint">Click to move the timeline here and see the world at this date</div>
      {/if}
    {:else if t.content.kind === 'lane'}
      {@const lane = data.laneById.get(t.content.id)}
      {#if lane}
        {@const rulers = data.rulersAt(lane.id, app.t)}
        <div class="name">{lane.name}</div>
        <div class="dim small">{formatRange(lane.start, lane.end) || ''}{lane.end ? '' : ' – today'}</div>
        {#if rulers.length}<div class="small">In {formatDate({ year: app.year })}: {rulers.map((r) => r.title).join(', ')}</div>{/if}
        {#if lane.completeness !== 'full'}<div class="badge {lane.completeness}">{COMPLETENESS_LABEL[lane.completeness]}{lane.completenessNote ? `. ${lane.completenessNote}` : ''}</div>{/if}
      {/if}
    {:else if t.content.kind === 'text'}
      {#if t.content.title}<div class="name">{t.content.title}</div>{/if}
      <p class="small pre">{t.content.body}</p>
    {/if}
  </div>
{/each}

<style>
  .tooltip {
    position: fixed;
    max-width: 360px;
    padding: 0.55rem 0.75rem;
    font-size: 0.92rem;
    pointer-events: none;
    overflow: hidden;
  }
  .tooltip.locked {
    pointer-events: auto;
    border-color: var(--frame-border-light);
  }
  .lockbar {
    position: absolute;
    left: 0;
    top: 0;
    height: 2px;
    width: 100%;
    background: var(--accent);
    transform-origin: left;
    animation: fill linear forwards;
    opacity: 0.7;
  }
  @keyframes fill {
    from {
      transform: scaleX(0);
    }
    to {
      transform: scaleX(1);
    }
  }
  .person {
    display: flex;
    gap: 0.6rem;
  }
  .name {
    font-weight: 600;
    color: var(--text);
  }
  .kicker {
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--accent);
  }
  .small {
    font-size: 0.85rem;
  }
  .summary {
    margin-top: 0.25rem;
  }
  .dim {
    color: var(--text-dim);
  }
  p {
    margin: 0.3rem 0 0;
  }
  .pre {
    white-space: pre-line;
    word-break: break-word;
  }
  .badge {
    display: inline-block;
    margin-top: 0.35rem;
    font-size: 0.75rem;
    padding: 0.05rem 0.4rem;
    border: 1px dashed var(--text-dim);
    color: var(--text-dim);
    border-radius: 2px;
  }
  .hint {
    margin-top: 0.3rem;
    font-style: italic;
  }
  .maplink {
    margin-top: 0.4rem;
    font: inherit;
    font-size: 0.82rem;
    background: rgba(201, 166, 90, 0.2);
    border: 1px solid var(--frame-border);
    color: var(--text);
    padding: 0.1rem 0.5rem;
    cursor: pointer;
  }
  .tooltip :global(a) {
    color: var(--link);
  }
</style>
