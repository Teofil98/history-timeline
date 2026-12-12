<script lang="ts">
  import { app } from '../state/app.svelte';
  import { data } from '../data/store.svelte';
  import { chapterYear, followLane, isLastChapter, nextChapter, prevChapter, returnFromCrossover, takeCrossover } from '../state/nav.svelte';
  import { formatYear } from '../util/years';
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
  <Window title="{lane?.name ?? story.title} · Chapter {app.chapter + 1}" icon="story" bind:x bind:y width={560} z={60} onclose={() => (app.storyEventOpen = false)} variant="event">
    <div class="event">
      <div class="banner" style="--lane:{lane?.color ?? '#8a6d3b'}">
        <div class="num display">{roman(app.chapter + 1)}</div>
        <div class="when">{year !== null ? formatYear(year) : ''}</div>
      </div>
      <h2 class="display">{entry.title}</h2>
      <div class="dates">{formatRange(entry.start, entry.end)}</div>
      {#if chapter?.bridge}<p class="bridge">{chapter.bridge}</p>{/if}
      {#if entry.summary}<p class="teaser">{entry.summary}</p>{/if}
      {#if entry.completeness !== 'full'}<p class="comp">{COMPLETENESS_LABEL[entry.completeness]}{entry.completenessNote ? `. ${entry.completenessNote}` : ''}</p>{/if}

      <div class="options">
        <button class="opt primary" onclick={() => {
          app.storyEventOpen = false;
          app.panelCollapsed = false;
        }}>Read the full chapter</button>
        {#if !last}
          <button class="opt" onclick={nextChapter}>Continue to the next chapter →</button>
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
  .endtitle {
    color: var(--accent);
    font-size: 0.85rem;
  }
</style>
