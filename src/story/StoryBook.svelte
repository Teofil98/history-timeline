<script lang="ts">
  /**
   * The story book: choose a story by region of the world or by time slice. The left page holds
   * the choice of region or period, the right page the stories in it (owner's request, 2026-12-13).
   */
  import { app } from '../state/app.svelte';
  import { data } from '../data/store.svelte';
  import { goToChapter, startStory } from '../state/nav.svelte';
  import { laneSliceDepth, laneLevel, sliceBounds, type Completeness } from '../util/depth';
  import { chaptersInSlice, depthSummary, sliceYears, storyYears } from './library';
  import type { Story } from '../data/types';
  import Icon from '../ui/Icon.svelte';

  type Tab = 'region' | 'time';

  const LEVEL_TEXT: Record<Completeness, string> = {
    full: 'Full depth',
    partial: 'Partly full depth',
    brief: 'Brief entries',
    planned: 'Not yet written',
  };

  // The choice survives closing and reopening the book.
  let tab = $state<Tab>('time');
  let region = $state<string>('all');
  let sliceId = $state<string>('');

  // Open on the period being looked at and the region of the story being followed.
  let wasOpen = false;
  $effect(() => {
    const open = app.storyBookOpen;
    if (open && !wasOpen) {
      if (!sliceId) {
        const cur = data.slices.find((s) => {
          const [a, b] = sliceBounds(s);
          return app.t >= a && app.t < b;
        });
        sliceId = cur?.id ?? data.slices[0]?.id ?? '';
      }
      const lane = app.storyId
        ? data.laneById.get(data.storyById.get(app.storyId)?.lane ?? '')
        : undefined;
      if (region === 'all' && lane) region = lane.group;
    }
    wasOpen = open;
  });

  const laneOf = (s: Story) => data.laneById.get(s.lane);

  const storiesByGroup = $derived.by(() => {
    const m = new Map<string, Story[]>();
    for (const s of data.stories) {
      const g = laneOf(s)?.group;
      if (!g) continue;
      m.set(g, [...(m.get(g) ?? []), s]);
    }
    return m;
  });

  const slice = $derived(data.slices.find((s) => s.id === sliceId));

  function storiesInSlice(id: string): { story: Story; chapters: number[] }[] {
    const sl = data.slices.find((s) => s.id === id);
    if (!sl) return [];
    return data.stories
      .map((story) => ({ story, chapters: chaptersInSlice(story, sl) }))
      .filter((x) => x.chapters.length);
  }

  /**
   * Where a story chosen for a period starts: its first chapter in the period, or chapter 1 when only
   * overview chapters (which have no span of their own) come before that, so the introduction is read.
   */
  function firstChapter(story: Story, inPeriod: number): number {
    const before = story.chapters.slice(0, inPeriod);
    return before.every((c) => data.entryById.get(c.entry)?.type === 'overview') ? 0 : inPeriod;
  }

  const laneOrder = (s: Story) => {
    const l = laneOf(s);
    const g = data.groups.find((x) => x.id === l?.group);
    return (g?.order ?? 0) * 1000 + (l?.order ?? 0);
  };

  interface Card {
    story: Story;
    /** Chapter to start at when chosen here; null = resume or chapter 1. */
    startAt: number | null;
    inPeriod?: number;
    level: Completeness;
    depthText: string;
  }

  const cards = $derived.by((): Card[] => {
    if (tab === 'time') {
      if (!slice) return [];
      return storiesInSlice(slice.id)
        .sort((a, b) => laneOrder(a.story) - laneOrder(b.story))
        .map(({ story, chapters }) => {
          const lane = laneOf(story);
          const d = lane ? laneSliceDepth(lane, slice) : null;
          const level = d?.level ?? 'planned';
          return {
            story,
            startAt: firstChapter(story, chapters[0] ?? 0),
            inPeriod: chapters.length,
            level,
            depthText: LEVEL_TEXT[level],
          };
        });
    }
    const list = region === 'all' ? data.stories : (storiesByGroup.get(region) ?? []);
    return [...list]
      .sort((a, b) => laneOrder(a) - laneOrder(b))
      .map((story) => {
        const lane = laneOf(story);
        return {
          story,
          startAt: null,
          level: lane ? laneLevel(lane) : 'planned',
          depthText: lane ? depthSummary(lane) : '',
        };
      });
  });

  /** Lanes in the selection that have no story yet: the gaps, shown rather than hidden. */
  const untold = $derived.by(() => {
    const told = new Set(cards.map((c) => c.story.lane));
    if (tab === 'time') {
      if (!slice) return [];
      return data.lanes.filter((l) => !told.has(l.id) && laneSliceDepth(l, slice) !== null);
    }
    return data.lanes.filter((l) => !told.has(l.id) && (region === 'all' || l.group === region));
  });

  const heading = $derived(
    tab === 'time'
      ? {
          title: slice?.name ?? '',
          sub: slice ? sliceYears(slice) : '',
          note:
            slice?.note ??
            (slice?.provisional
              ? 'Provisional period: its boundaries may change when it is written.'
              : ''),
        }
      : region === 'all'
        ? { title: 'All regions', sub: `${data.stories.length} stories`, note: '' }
        : { title: data.groups.find((g) => g.id === region)?.name ?? '', sub: '', note: '' },
  );

  const current = $derived(app.storyId ? data.storyById.get(app.storyId) : undefined);

  function meta(c: Card): string {
    const parts = [
      laneOf(c.story)?.name ?? '',
      storyYears(c.story),
      `${c.story.chapters.length} chapters`,
    ].filter(Boolean);
    const inP =
      c.inPeriod !== undefined && c.inPeriod !== c.story.chapters.length
        ? ` (${c.inPeriod} in this period)`
        : '';
    return parts.join(' · ') + inP;
  }

  function choose(c: Card) {
    if (c.startAt === null || (app.storyId === c.story.id && tab === 'region'))
      startStory(c.story.id);
    else {
      app.returnStack = [];
      goToChapter(c.story.id, c.startAt);
    }
    app.storyBookOpen = false;
  }

  function resume() {
    if (current) startStory(current.id);
    app.storyBookOpen = false;
  }
</script>

{#if app.storyBookOpen}
  <div class="backdrop" role="presentation" onclick={() => (app.storyBookOpen = false)}></div>
  <div class="book" role="dialog" aria-modal="true" aria-label="Stories">
    <section class="page left">
      <header>
        <h2 class="display">Stories</h2>
        <p class="lead">
          Follow the history of a civilization chapter by chapter. Choose a region of the world or a
          period of time.
        </p>
      </header>
      <div class="tabs" role="tablist">
        <button
          role="tab"
          aria-selected={tab === 'time'}
          class:on={tab === 'time'}
          onclick={() => (tab = 'time')}
        >
          By period
        </button>
        <button
          role="tab"
          aria-selected={tab === 'region'}
          class:on={tab === 'region'}
          onclick={() => (tab = 'region')}
        >
          By region
        </button>
      </div>
      <ol class="toc">
        {#if tab === 'time'}
          {#each data.slices as s (s.id)}
            {@const n = storiesInSlice(s.id).length}
            <li>
              <button class:on={sliceId === s.id} class:empty={!n} onclick={() => (sliceId = s.id)}>
                <span class="nm">
                  {s.name}{#if s.provisional}<span
                      class="prov"
                      title="Provisional period: its boundaries may change"
                    >
                      *
                    </span>{/if}
                </span>
                <span class="dots"></span>
                <span class="yr">{sliceYears(s)}</span>
                <span class="ct">{n || '–'}</span>
              </button>
            </li>
          {/each}
        {:else}
          <li>
            <button class:on={region === 'all'} onclick={() => (region = 'all')}>
              <span class="nm">All regions</span><span class="dots"></span><span class="ct">
                {data.stories.length}
              </span>
            </button>
          </li>
          {#each data.groups as g (g.id)}
            {@const n = storiesByGroup.get(g.id)?.length ?? 0}
            <li>
              <button class:on={region === g.id} class:empty={!n} onclick={() => (region = g.id)}>
                <span class="nm">{g.name}</span><span class="dots"></span><span class="ct">
                  {n || '–'}
                </span>
              </button>
            </li>
          {/each}
        {/if}
      </ol>
      {#if tab === 'time' && data.slices.some((s) => s.provisional)}
        <p class="foot">* Provisional period: its boundaries may change when it is written.</p>
      {/if}
      {#if current}
        <div class="now">
          <span>
            Now following <b>{current.title}</b>, chapter {app.chapter + 1} of {current.chapters
              .length}.
          </span>
          <button onclick={resume}>Continue <Icon name="stepForward" size={13} /></button>
        </div>
      {/if}
    </section>

    <div class="spine" aria-hidden="true"></div>

    <section class="page right">
      <button
        class="close"
        onclick={() => (app.storyBookOpen = false)}
        aria-label="Close"
        title="Close (Esc)"
      >
        <Icon name="close" size={16} />
      </button>
      <header>
        <h3 class="display">{heading.title}</h3>
        {#if heading.sub}<p class="sub">{heading.sub}</p>{/if}
        {#if heading.note}<p class="note">{heading.note}</p>{/if}
      </header>
      <div class="scroll">
        {#if cards.length}
          <ul class="stories">
            {#each cards as c (c.story.id)}
              {@const lane = laneOf(c.story)}
              <li>
                <button
                  class="card"
                  class:current={app.storyId === c.story.id}
                  onclick={() => choose(c)}
                  style="--lane:{lane?.color ?? '#888'}"
                >
                  <span class="ribbon"></span>
                  <span class="body">
                    <span class="t">{c.story.title}</span>
                    <span class="m">{meta(c)}</span>
                    <span class="d lv-{c.level}">{c.depthText}</span>
                  </span>
                  <span class="go">
                    {#if app.storyId === c.story.id}<span class="reading">Reading</span>{/if}
                    <Icon name="stepForward" size={14} />
                  </span>
                </button>
              </li>
            {/each}
          </ul>
        {:else}
          <p class="nothing">
            No stories are written for this {tab === 'time' ? 'period' : 'region'} yet.
          </p>
        {/if}
        {#if untold.length}
          <div class="untold">
            <h4>Not yet told {tab === 'time' ? 'in this period' : 'here'}</h4>
            <p>
              {#each untold as l, i (l.id)}<span class="ul" style="--lane:{l.color}">
                  {l.name}
                </span>{i < untold.length - 1 ? ' · ' : ''}{/each}
            </p>
          </div>
        {/if}
      </div>
    </section>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 70;
    background: rgba(8, 6, 4, 0.55);
  }
  .book {
    --paper: #efe4c6;
    --paper-dark: #e2d3ad;
    --ink: #2e2416;
    --ink-soft: #6b5a40;
    --rule: rgba(110, 84, 44, 0.28);
    position: fixed;
    z-index: 71;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%);
    width: min(1080px, calc(100vw - 40px));
    height: min(690px, calc(100vh - 80px));
    display: grid;
    grid-template-columns: 5fr 18px 7fr;
    padding: 12px;
    border-radius: 6px;
    /* Leather cover with a gilt edge. */
    background: linear-gradient(135deg, #4a2f1c, #2d1b10 60%, #3c2515);
    border: 1px solid #8a6d3b;
    box-shadow:
      inset 0 0 0 3px rgba(201, 166, 90, 0.35),
      0 20px 60px rgba(0, 0, 0, 0.7);
    color: var(--ink);
  }
  .page {
    position: relative;
    min-height: 0;
    display: flex;
    flex-direction: column;
    padding: 1.4rem 1.6rem 1.1rem;
    background: var(--paper);
  }
  .left {
    border-radius: 3px 0 0 3px;
    background: linear-gradient(
      to right,
      var(--paper-dark),
      var(--paper) 8%,
      var(--paper) 88%,
      #d9c89f
    );
  }
  .right {
    border-radius: 0 3px 3px 0;
    background: linear-gradient(
      to left,
      var(--paper-dark),
      var(--paper) 6%,
      var(--paper) 90%,
      #d9c89f
    );
  }
  .spine {
    background: linear-gradient(to right, #c7b48a, #8d7650 45%, #6f5a3a 50%, #8d7650 55%, #c7b48a);
    box-shadow: inset 0 0 6px rgba(0, 0, 0, 0.35);
  }
  h2 {
    margin: 0;
    font-size: 1.5rem;
    color: #5a3b17;
    text-align: center;
  }
  h2::after {
    content: '';
    display: block;
    margin: 0.4rem auto 0;
    width: 60%;
    height: 7px;
    background:
      linear-gradient(var(--rule), var(--rule)) center / 100% 1px no-repeat,
      radial-gradient(circle, #8a6d3b 2px, transparent 2.5px) center / 7px 7px no-repeat;
  }
  .lead {
    margin: 0.6rem 0 0.8rem;
    font-size: 0.92rem;
    color: var(--ink-soft);
    text-align: center;
    font-style: italic;
  }
  .tabs {
    display: flex;
    justify-content: center;
    gap: 0.4rem;
    margin-bottom: 0.6rem;
  }
  .tabs button {
    background: transparent;
    border: 1px solid var(--rule);
    border-radius: 2px;
    padding: 0.15rem 0.9rem;
    color: var(--ink-soft);
    cursor: pointer;
    font-family: var(--font-display);
    font-size: 0.78rem;
    letter-spacing: 0.08em;
  }
  .tabs button.on {
    background: #5a3b17;
    border-color: #5a3b17;
    color: #f3e7c9;
  }
  .toc {
    list-style: none;
    margin: 0;
    padding: 0 0.2rem;
    overflow-y: auto;
    flex: 1;
    min-height: 0;
  }
  .toc button {
    all: unset;
    box-sizing: border-box;
    width: 100%;
    display: flex;
    align-items: baseline;
    gap: 0.4rem;
    padding: 0.32rem 0.5rem;
    cursor: pointer;
    border-radius: 2px;
    font-size: 0.98rem;
  }
  .toc button:hover {
    background: rgba(138, 109, 59, 0.12);
  }
  .toc button.on {
    background: rgba(138, 109, 59, 0.22);
    font-weight: 600;
  }
  .toc button.empty {
    color: #9a8a6c;
  }
  .toc .nm {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .prov {
    color: #9a8a6c;
    margin-left: 1px;
  }
  .toc .dots {
    flex: 1;
    min-width: 0.8rem;
    border-bottom: 1px dotted rgba(110, 84, 44, 0.45);
    transform: translateY(-3px);
  }
  .toc .yr {
    font-size: 0.8rem;
    color: var(--ink-soft);
    white-space: nowrap;
  }
  .toc .ct {
    min-width: 1.4rem;
    text-align: right;
    font-variant-numeric: oldstyle-nums;
    color: var(--ink-soft);
  }
  .foot {
    margin: 0.4rem 0 0;
    font-size: 0.75rem;
    color: #8a7a5c;
    font-style: italic;
  }
  .now {
    margin-top: 0.6rem;
    padding-top: 0.6rem;
    border-top: 1px solid var(--rule);
    display: flex;
    align-items: center;
    gap: 0.6rem;
    font-size: 0.85rem;
    color: var(--ink-soft);
  }
  .now button,
  .close {
    background: transparent;
    border: 1px solid var(--rule);
    border-radius: 2px;
    color: #5a3b17;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    white-space: nowrap;
    padding: 0.1rem 0.5rem;
  }
  .now button:hover,
  .close:hover {
    background: rgba(138, 109, 59, 0.15);
  }
  .close {
    position: absolute;
    top: 0.6rem;
    right: 0.6rem;
    padding: 0.2rem;
    border: none;
  }
  h3 {
    margin: 0;
    font-size: 1.2rem;
    color: #5a3b17;
    padding-right: 1.5rem;
  }
  .sub {
    margin: 0.1rem 0 0;
    color: var(--ink-soft);
    font-size: 0.9rem;
  }
  .note {
    margin: 0.3rem 0 0;
    font-size: 0.82rem;
    font-style: italic;
    color: #7a6a4c;
  }
  .right header {
    padding-bottom: 0.6rem;
    border-bottom: 1px solid var(--rule);
  }
  .scroll {
    overflow-y: auto;
    flex: 1;
    min-height: 0;
    padding: 0.7rem 0.2rem 0.2rem;
  }
  .stories {
    list-style: none;
    margin: 0;
    padding: 0;
    display: grid;
    gap: 0.45rem;
  }
  .card {
    all: unset;
    box-sizing: border-box;
    width: 100%;
    display: flex;
    align-items: stretch;
    gap: 0.7rem;
    cursor: pointer;
    background: rgba(255, 251, 238, 0.55);
    border: 1px solid rgba(110, 84, 44, 0.22);
    border-radius: 3px;
    padding: 0.45rem 0.6rem 0.45rem 0;
  }
  .card:hover {
    background: rgba(255, 251, 238, 0.95);
    border-color: rgba(110, 84, 44, 0.5);
  }
  .card:focus-visible {
    outline: 2px solid #8a6d3b;
  }
  .card.current {
    border-color: #8a6d3b;
    box-shadow: inset 0 0 0 1px #8a6d3b;
  }
  .ribbon {
    width: 6px;
    flex: none;
    background: var(--lane);
    border-radius: 0 2px 2px 0;
  }
  .body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .t {
    font-size: 1.02rem;
    font-weight: 600;
    line-height: 1.3;
  }
  .m {
    font-size: 0.82rem;
    color: var(--ink-soft);
  }
  .d {
    align-self: flex-start;
    margin-top: 0.2rem;
    font-size: 0.7rem;
    letter-spacing: 0.03em;
    padding: 0 0.35rem;
    border-radius: 2px;
  }
  .lv-full {
    background: #4f7a3a;
    color: #fff;
  }
  .lv-partial {
    background: #a8862e;
    color: #fff;
  }
  .lv-brief {
    background: #c9b27a;
    color: #2a2010;
  }
  .lv-planned {
    background: repeating-linear-gradient(45deg, #d8cdb4 0 3px, #efe6d0 3px 6px);
    color: #4a3d28;
  }
  .go {
    display: flex;
    align-items: center;
    gap: 0.4rem;
    color: #8a6d3b;
  }
  .reading {
    font-size: 0.72rem;
    font-style: italic;
  }
  .nothing {
    font-style: italic;
    color: var(--ink-soft);
  }
  .untold {
    margin-top: 1rem;
  }
  .untold h4 {
    margin: 0 0 0.2rem;
    font-family: var(--font-display);
    font-size: 0.72rem;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: #8a7a5c;
    font-weight: normal;
  }
  .untold p {
    margin: 0;
    font-size: 0.85rem;
    color: #7a6a4c;
  }
  .ul {
    white-space: nowrap;
  }
  .ul::before {
    content: '';
    display: inline-block;
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--lane);
    margin-right: 0.3rem;
    opacity: 0.8;
  }
</style>
