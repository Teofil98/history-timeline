<script lang="ts">
  import { onMount } from 'svelte';
  import { app, SPEED_RATES } from '../state/app.svelte';
  import { tToU, uToT, T_MAX } from '../timeline/scale';
  import { dateLabel } from '../timeline/view';
  import { chapterT, goToChapter, goToSubchapter } from '../state/nav.svelte';
  import { datePoint } from '../util/years';
  import { data } from '../data/store.svelte';
  import Icon from '../ui/Icon.svelte';

  const DECADE_VIEW = 15; // timeline units; playback drops to speed 1 inside this zoom

  /** Entry types that stop story playback even when they are not chapters. */
  const STOP_TYPES = new Set(['war', 'battle', 'siege', 'event']);

  type Stop = { storyId: string; index: number; t: number; sub?: number; entry?: string };

  /**
   * Where story playback stops next, if Story mode is on: the next subchapter (when that option is
   * on) or the next chapter, or an earlier war, battle, siege or event of the story's lane.
   */
  function storyStop(): Stop | null {
    if (app.mode !== 'story' || !app.storyId) return null;
    const s = data.storyById.get(app.storyId);
    if (!s) return null;
    let stop: Stop | null = null;
    const subs = app.stopAtSubchapters ? (s.chapters[app.chapter]?.subchapters ?? []) : [];
    const si = app.subchapter + 1;
    if (si < subs.length) {
      // An undated subchapter stops at once: time stands still while the episode is read.
      const d = subs[si]!.date;
      stop = { storyId: app.storyId, index: app.chapter, sub: si, t: d ? Math.max(datePoint(d), app.t) : app.t };
    } else {
      const index = app.chapter + 1;
      const ct = index < s.chapters.length ? chapterT(app.storyId, index) : null;
      // A chapter that starts before now (an era overview, a theme) does not stop time; play then
      // simply moves on to it.
      if (ct !== null) stop = { storyId: app.storyId, index, t: Math.max(ct, app.t) };
    }
    const eps = 0.5 / 365;
    const chapterEntries = new Set(s.chapters.map((c) => c.entry));
    for (const e of data.entriesByLane.get(s.lane) ?? []) {
      if (!STOP_TYPES.has(e.type) || chapterEntries.has(e.id) || e.id === app.entryId) continue;
      const t = datePoint(e.start);
      if (t > app.t + eps && (!stop || t < stop.t)) stop = { storyId: app.storyId, index: app.chapter, t, entry: e.id };
    }
    return stop;
  }

  onMount(() => {
    let last = performance.now();
    let raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (app.playing) {
        if (app.viewU1 - app.viewU0 <= DECADE_VIEW && app.speed > 1) app.speed = 1;
        const rate = SPEED_RATES[app.speed - 1] ?? 1;
        const next = uToT(tToU(app.t) + rate * dt);
        // Story mode: time runs to the next chapter's event, stops there and opens it.
        const stop = storyStop();
        if (stop && next >= stop.t) {
          app.playing = false;
          if (stop.entry) {
            // An event inside the chapter: open it where it happens; the chapter stays the same.
            const e = data.entryById.get(stop.entry)!;
            app.openEntry(e.id);
            app.setDate(e.start);
            if (e.mapView) app.requestFlyTo(e.mapView.center, e.mapView.zoom);
          } else if (stop.sub !== undefined) goToSubchapter(stop.storyId, stop.index, stop.sub);
          else goToChapter(stop.storyId, stop.index);
        } else if (next >= T_MAX - 0.01) {
          app.setT(T_MAX - 0.01);
          app.playing = false;
        } else app.setT(next);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  });
</script>

<div class="speed frame" role="group" aria-label="Play and speed">
  <button class="play" onclick={() => (app.playing = !app.playing)} title={app.playing ? 'Pause (Space)' : 'Play (Space)'} aria-pressed={app.playing}>
    <Icon name={app.playing ? 'pause' : 'play'} size={16} />
  </button>
  <div class="right">
    <div class="date display">{dateLabel()}</div>
    <div class="pips" role="radiogroup" aria-label="Speed">
      {#each [1, 2, 3, 4, 5] as s (s)}
        <button
          class:on={s <= app.speed}
          onclick={() => (app.speed = s)}
          role="radio"
          aria-checked={app.speed === s}
          title="Speed {s}: {SPEED_RATES[s - 1]} years per second (+/−)"
          aria-label="Speed {s}"
        ></button>
      {/each}
    </div>
  </div>
</div>

<style>
  .speed {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 30;
    display: flex;
    align-items: center;
    gap: 0.55rem;
    padding: 0.35rem 0.6rem 0.35rem 0.4rem;
  }
  .play {
    width: 38px;
    height: 38px;
    border-radius: 50%;
    background: radial-gradient(circle at 35% 30%, #f3d98a, #9c7429 70%);
    border: 1px solid #3a2a12;
    color: #2a1d0b;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .right {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }
  .date {
    font-size: 1rem;
    color: var(--text);
    min-width: 7.5rem;
    text-align: center;
  }
  .pips {
    display: flex;
    gap: 3px;
    justify-content: center;
  }
  .pips button {
    width: 18px;
    height: 7px;
    padding: 0;
    border: 1px solid #5c4824;
    background: #241c12;
    cursor: pointer;
    transform: skewX(-20deg);
  }
  .pips button.on {
    background: linear-gradient(180deg, #f0cf74, #a7802f);
  }
</style>
