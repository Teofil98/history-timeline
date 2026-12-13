<script lang="ts">
  import { app } from '../state/app.svelte';
  import { data } from '../data/store.svelte';
  import {
    chapterYear,
    followLane,
    goToChapter,
    goToSubchapter,
    isLastChapter,
    nextChapter,
    nextStop,
    prevChapter,
    prevStop,
    returnFromCrossover,
    takeCrossover,
  } from '../state/nav.svelte';
  import { formatYear, type HistDate } from '../util/years';
  import { formatRange, COMPLETENESS_LABEL } from '../util/format';
  import Window from '../ui/Window.svelte';

  const story = $derived(app.storyId ? data.storyById.get(app.storyId) : undefined);
  const chapter = $derived(story?.chapters[app.chapter]);
  const entry = $derived(chapter ? data.entryById.get(chapter.entry) : undefined);
  const lane = $derived(story ? data.laneById.get(story.lane) : undefined);
  const year = $derived(story ? chapterYear(story.id, app.chapter) : null);
  const last = $derived(isLastChapter());
  const successors = $derived(last ? (story?.endings?.successors ?? lane?.successors ?? []) : []);
  const ret = $derived(app.returnStack[app.returnStack.length - 1]);
  const subs = $derived(chapter?.subchapters ?? []);
  const sub = $derived(app.subchapter >= 0 ? subs[app.subchapter] : undefined);
  const nextSub = $derived(subs[app.subchapter + 1]);
  const subWhen = (sc: { date?: HistDate; when?: string }) =>
    sc.date ? formatRange(sc.date) : (sc.when ?? 'Date not recorded');

  function readPart() {
    app.storyEventOpen = false;
    app.panelCollapsed = false;
    if (chapter && sub?.section) app.openEntry(chapter.entry, { section: sub.section, find: sub.find });
  }

  function roman(n: number): string {
    const map: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    let out = '';
    for (const [v, s] of map) while (n >= v) {
      out += s;
      n -= v;
    }
    return out;
  }

  let x = $state(Math.max(20, window.innerWidth / 2 - 280));
  let y = $state(Math.max(70, window.innerHeight / 2 - 300));
</script>

{#if app.storyEventOpen && story && entry}
  <Window
    title="{lane?.name ?? story.title} · Chapter {app.chapter + 1}{sub ? `, part ${app.subchapter + 1} of ${subs.length}` : ''}"
    icon="story"
    bind:x
    bind:y
    width={560}
    z={60}
    onclose={() => (app.storyEventOpen = false)}
    variant="event"
  >
    <div class="event">
      <div class="banner" style="--lane:{lane?.color ?? '#8a6d3b'}">
        <div class="num display">{roman(app.chapter + 1)}{#if sub}<span class="subnum">·{app.subchapter + 1}</span>{/if}</div>
        <div class="when">{sub ? subWhen(sub) : year !== null ? formatYear(year) : ''}</div>
      </div>
      {#if sub}
        <div class="kicker">{entry.title}</div>
        <h2 class="display">{sub.title}</h2>
        {#if sub.text}<p class="teaser">{sub.text}</p>{/if}
        <div class="options">
          {#if sub.section}<button class="opt primary" onclick={readPart}>Read this part</button>{/if}
          {#if nextSub}
            <button class="opt" onclick={nextStop}>Next: {nextSub.title} →</button>
          {:else if !last}
            <button class="opt" onclick={nextChapter}>Continue to the next chapter →</button>
          {/if}
          {#each entry.links.crossovers ?? [] as c (c.entry)}
            <button class="opt cross" onclick={() => takeCrossover(c)}>⇄ {c.label}</button>
          {/each}
          <button class="opt minor" onclick={prevStop}>← {app.subchapter > 0 ? subs[app.subchapter - 1]!.title : 'Back to the start of the chapter'}</button>
          <button class="opt minor" onclick={() => goToChapter(story.id, app.chapter)}>↑ {entry.title}: all parts</button>
        </div>
      {:else}
        <h2 class="display">{entry.title}</h2>
        <div class="dates">{formatRange(entry.start, entry.end)}</div>
        {#if chapter?.bridge}<p class="bridge">{chapter.bridge}</p>{/if}
        {#if entry.summary}<p class="teaser">{entry.summary}</p>{/if}
        {#if entry.completeness !== 'full'}<p class="comp">{COMPLETENESS_LABEL[entry.completeness]}{entry.completenessNote ? `. ${entry.completenessNote}` : ''}</p>{/if}

        {#if subs.length}
          <div class="parts">
            <div class="partshead">In this chapter</div>
            <ol>
              {#each subs as sc, j (j)}
                <li>
                  <button onclick={() => goToSubchapter(story.id, app.chapter, j)}>
                    <span class="ptitle">{sc.title}</span>
                    <span class="pwhen">{sc.date ? formatRange(sc.date) : (sc.when ?? '')}</span>
                  </button>
                </li>
              {/each}
            </ol>
          </div>
        {/if}

        <div class="options">
          {#if subs.length}
            <button class="opt primary" onclick={nextStop}>Begin: {subs[0]!.title} →</button>
            <button class="opt" onclick={() => {
              app.storyEventOpen = false;
              app.panelCollapsed = false;
            }}>Read the full chapter</button>
          {:else}
            <button class="opt primary" onclick={() => {
              app.storyEventOpen = false;
              app.panelCollapsed = false;
            }}>Read the full chapter</button>
          {/if}
          {#if !last}
            <button class="opt" onclick={nextChapter}>{subs.length ? 'Skip to the next chapter →' : 'Continue to the next chapter →'}</button>
          {/if}
          {#each entry.links.crossovers ?? [] as c (c.entry)}
            <button class="opt cross" onclick={() => takeCrossover(c)}>⇄ {c.label}</button>
          {/each}
          {#if ret}
            <button class="opt cross" onclick={returnFromCrossover}>← Back to {data.laneById.get(data.storyById.get(ret.storyId)?.lane ?? '')?.name}, chapter {ret.chapter + 1}</button>
          {/if}
          {#if last}
            <div class="end">
              <div class="endtitle display">The story continues…</div>
              {#each successors as s (s)}
                {@const l = data.laneById.get(s)}
                {#if l}
                  <button class="opt cross" onclick={() => followLane(s)}>Follow {l.name}{data.storyByLane.has(s) ? '' : ' (overview; story not yet written)'}</button>
                {/if}
              {/each}
            </div>
          {/if}
          {#if app.chapter > 0}
            <button class="opt minor" onclick={prevChapter}>← Previous chapter</button>
          {/if}
        </div>
      {/if}
    </div>
  </Window>
{/if}

<style>
  .event {
    padding: 0 0 0.9rem;
  }
  .banner {
    height: 92px;
    background:
      radial-gradient(circle at 30% 40%, rgba(255, 230, 170, 0.18), transparent 60%),
      linear-gradient(135deg, color-mix(in srgb, var(--lane) 55%, #1a130c), #1a130c 85%);
    border-bottom: 1px solid var(--frame-border);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 1.2rem;
  }
  .num {
    font-size: 2.6rem;
    color: rgba(255, 236, 190, 0.85);
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
  }
  .when {
    font-family: var(--font-display);
    color: #f1e5c8;
    font-size: 1.1rem;
  }
  h2 {
    margin: 0.7rem 1.2rem 0;
    font-size: 1.35rem;
    color: #f1e5c8;
  }
  .dates {
    margin: 0 1.2rem;
    color: var(--text-dim);
    font-size: 0.9rem;
  }
  .bridge {
    margin: 0.6rem 1.2rem 0;
    font-style: italic;
    color: #e6d6b0;
  }
  .teaser {
    margin: 0.6rem 1.2rem 0;
  }
  .comp {
    margin: 0.5rem 1.2rem 0;
    font-size: 0.85rem;
    color: #e8a594;
  }
  .options {
    margin: 0.9rem 1.2rem 0;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }
  .opt {
    background: linear-gradient(180deg, rgba(201, 166, 90, 0.2), rgba(90, 66, 30, 0.25));
    border: 1px solid var(--frame-border);
    color: var(--text);
    font: inherit;
    padding: 0.35rem 0.7rem;
    text-align: left;
    cursor: pointer;
    border-radius: 2px;
  }
  .opt:hover {
    border-color: var(--frame-border-light);
    background: linear-gradient(180deg, rgba(201, 166, 90, 0.35), rgba(90, 66, 30, 0.35));
  }
  .opt.primary {
    border-color: var(--frame-border-light);
  }
  .opt.cross {
    color: #f0cf74;
  }
  .opt.minor {
    color: var(--text-dim);
    font-size: 0.88rem;
  }
  .end {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    margin-top: 0.3rem;
  }
  .subnum {
    font-size: 1.6rem;
    margin-left: 0.15rem;
  }
  .kicker {
    margin: 0.7rem 1.2rem 0;
    font-size: 0.8rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--accent);
  }
  .kicker + h2 {
    margin-top: 0.1rem;
  }
  .parts {
    margin: 0.8rem 1.2rem 0;
    border-top: 1px solid var(--frame-border);
    padding-top: 0.5rem;
  }
  .partshead {
    font-size: 0.8rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--accent);
    margin-bottom: 0.25rem;
  }
  .parts ol {
    margin: 0;
    padding-left: 1.4rem;
  }
  .parts button {
    background: none;
    border: none;
    color: var(--text);
    font: inherit;
    padding: 0.1rem 0;
    cursor: pointer;
    display: flex;
    gap: 0.6rem;
    justify-content: space-between;
    width: 100%;
    text-align: left;
  }
  .parts button:hover .ptitle {
    color: #f0cf74;
    text-decoration: underline;
  }
  .pwhen {
    color: var(--text-dim);
    font-size: 0.85rem;
    white-space: nowrap;
  }
  .endtitle {
    color: var(--accent);
    font-size: 0.85rem;
  }
</style>
