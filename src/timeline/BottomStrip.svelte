<script lang="ts">
  import { untrack } from 'svelte';
  import { app } from '../state/app.svelte';
  import { data } from '../data/store.svelte';
  import { jumpToEvent } from '../state/nav.svelte';
  import { BREAKPOINTS, ticks, tToU } from './scale';
  import { dateLabel, GUTTER_LEFT, GUTTER_RIGHT, panBy, tToX, uToX, xToT, xToU, zoomAround } from './view';
  import { datePoint, formatYear, parseYear } from '../util/years';
  import { tip } from '../ui/tooltip.svelte';
  import Icon from '../ui/Icon.svelte';

  let track: HTMLDivElement;
  let width = $state(800);
  let editing = $state(false);
  let input = $state('');
  let parseError = $state<string | null>(null);

  const tickList = $derived(ticks(app.viewU0, app.viewU1, width));
  const handleX = $derived(tToX(app.t, width));
  const eventTicks = $derived.by(() => {
    const span = app.viewU1 - app.viewU0;
    const minImp = span > 3000 ? 5 : span > 600 ? 4 : 3;
    return data.entries
      .filter((e) => ['battle', 'siege', 'event', 'war'].includes(e.type) && e.importance >= minImp && !app.hiddenLanes.includes(e.lane))
      .map((e) => ({ e, x: tToX(datePoint(e.start), width) }))
      .filter((p) => p.x >= 0 && p.x <= width);
  });

  type Drag = { mode: 'scrub' | 'maybe' | 'pan'; startX: number; lastX: number } | null;
  let drag: Drag = null;

  function localX(ev: PointerEvent | WheelEvent | MouseEvent) {
    return ev.clientX - track.getBoundingClientRect().left;
  }

  function down(ev: PointerEvent) {
    if (ev.button !== 0) return;
    const x = localX(ev);
    const onHandle = Math.abs(x - handleX) < 10 || (ev.target as Element).closest('.handle');
    drag = { mode: onHandle ? 'scrub' : 'maybe', startX: x, lastX: x };
    track.setPointerCapture(ev.pointerId);
    if (onHandle) app.playing = false;
  }

  function move(ev: PointerEvent) {
    if (!drag) return;
    const x = localX(ev);
    if (drag.mode === 'scrub') {
      app.setT(xToT(Math.max(0, Math.min(width, x)), width));
    } else {
      if (drag.mode === 'maybe' && Math.abs(x - drag.startX) > 4) drag.mode = 'pan';
      if (drag.mode === 'pan') panBy(xToU(drag.lastX, width) - xToU(x, width));
    }
    drag.lastX = x;
  }

  function up(ev: PointerEvent) {
    if (drag?.mode === 'maybe') app.setT(xToT(localX(ev), width));
    drag = null;
  }

  function wheel(ev: WheelEvent) {
    ev.preventDefault();
    const u = xToU(localX(ev), width);
    const delta = ev.deltaMode === 1 ? ev.deltaY * 16 : ev.deltaY;
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) panBy(((app.viewU1 - app.viewU0) * ev.deltaX) / width);
    else zoomAround(u, Math.exp(delta * 0.0015));
  }

  function key(ev: KeyboardEvent) {
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, PageDown: -100, PageUp: 100 };
    const s = steps[ev.key];
    if (s !== undefined) {
      ev.preventDefault();
      ev.stopPropagation();
      app.stepYears(ev.shiftKey ? s * 10 : s);
    }
  }

  function startEdit() {
    input = formatYear(app.year);
    parseError = null;
    editing = true;
  }

  function commit() {
    const r = parseYear(input);
    if (!r.ok) {
      parseError = r.error;
      return;
    }
    app.setYear(r.year);
    editing = false;
    parseError = null;
  }

  function focusInput(node: HTMLInputElement) {
    node.focus();
    node.select();
  }

  // Follow the current time. While playing, keep it near the left of the window. When the time
  // jumps out of view (a story chapter, a date link, a search, a typed year), centre the window on
  // it at the same zoom. Only a change of time triggers this, so panning away by hand is left alone;
  // nor does it move the window while the handle is being dragged.
  $effect(() => {
    const t = app.t;
    untrack(() => {
      const u = tToU(t);
      const span = app.viewU1 - app.viewU0;
      if (app.playing) {
        if (u > app.viewU1 - span * 0.04 || u < app.viewU0) panBy(u - (app.viewU0 + span * 0.2));
      } else if (drag?.mode !== 'scrub' && (u < app.viewU0 + span * 0.01 || u > app.viewU1 - span * 0.01)) {
        panBy(u - (app.viewU0 + app.viewU1) / 2);
      }
    });
  });
</script>

<footer class="strip frame" aria-label="Timeline">
  <div class="left" style="width:{GUTTER_LEFT}px">
    {#if editing}
      <form
        onsubmit={(e) => {
          e.preventDefault();
          commit();
        }}
      >
        <input
          class="yearinput"
          bind:value={input}
          use:focusInput
          onkeydown={(e) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              editing = false;
            }
          }}
          onblur={() => {
            if (!parseError) editing = false;
          }}
          aria-label="Type a year, e.g. 44 BC or AD 117"
          aria-invalid={parseError ? 'true' : 'false'}
        />
        {#if parseError}<div class="error" role="alert">{parseError}</div>{/if}
      </form>
    {:else}
      <button class="year display" onclick={startEdit} title="Click to type a year">{dateLabel()}</button>
    {/if}
    <div class="steps" role="group" aria-label="Step through time">
      <button onclick={() => jumpToEvent(-1)} title="Previous event in the selected lane"><Icon name="stepBack" size={13} /></button>
      <button onclick={() => app.stepYears(-100)} title="Back 100 years">−100</button>
      <button onclick={() => app.stepYears(-10)} title="Back 10 years (Shift+←)">−10</button>
      <button onclick={() => app.stepYears(-1)} title="Back 1 year (←)">−1</button>
      <button onclick={() => app.stepYears(1)} title="Forward 1 year (→)">+1</button>
      <button onclick={() => app.stepYears(10)} title="Forward 10 years (Shift+→)">+10</button>
      <button onclick={() => app.stepYears(100)} title="Forward 100 years">+100</button>
      <button onclick={() => jumpToEvent(1)} title="Next event in the selected lane"><Icon name="stepForward" size={13} /></button>
    </div>
  </div>

  <div
    class="track"
    bind:this={track}
    bind:clientWidth={width}
    style="margin-right:{GUTTER_RIGHT}px"
    onpointerdown={down}
    onpointermove={move}
    onpointerup={up}
    onpointercancel={() => (drag = null)}
    onwheel={wheel}
    role="presentation"
  >
    <div class="axis"></div>
    {#each tickList as tk (tk.u)}
      {@const tx = uToX(tk.u, width)}
      <div class="tick" class:major={tk.major} class:minor={tk.minor} style="left:{tx}px">
        <!-- Labels near the ends are aligned inwards so they are not cut off. -->
        <span class:start={tx < 45} class:end={tx > width - 45}>{tk.label}</span>
      </div>
    {/each}
    {#each BREAKPOINTS as bp (bp.u)}
      {@const x = uToX(bp.u, width)}
      {#if x > 0 && x < width}
        <div class="breakpoint" style="left:{x}px" use:tip={{ kind: 'text', body: bp.label }}>
          <span>≈</span>
        </div>
      {/if}
    {/each}
    {#each eventTicks as ev (ev.e.id)}
      <div class="event" style="left:{ev.x}px" use:tip={{ kind: 'entry', id: ev.e.id }}></div>
    {/each}
    {#if handleX >= -2 && handleX <= width + 2}
      <div
        class="handle"
        style="left:{handleX}px"
        role="slider"
        tabindex="0"
        aria-label="Current year"
        aria-valuemin={-7000000}
        aria-valuemax={2030}
        aria-valuenow={app.year}
        aria-valuetext={formatYear(app.year)}
        onkeydown={key}
      >
        <div class="diamond"></div>
      </div>
    {:else}
      <button
        class="offscreen"
        style={handleX < 0 ? 'left:4px' : 'right:4px'}
        onclick={() => {
          const span = app.viewU1 - app.viewU0;
          const u = tToU(app.t);
          app.viewU0 = u - span / 2;
          app.viewU1 = u + span / 2;
        }}
        title="Bring the current year into view">{handleX < 0 ? '◂' : '▸'} {formatYear(app.year)}</button
      >
    {/if}
  </div>
</footer>


<style>
  .strip {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 62px;
    display: flex;
    align-items: stretch;
    z-index: 20;
    border-radius: 0;
    border-left: none;
    border-right: none;
    border-bottom: none;
  }
  .left {
    flex: none;
    box-sizing: border-box;
    padding: 0 12px;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 2px;
  }
  .year {
    background: none;
    border: none;
    color: var(--accent);
    font-size: 1.15rem;
    text-align: left;
    padding: 0;
    cursor: text;
  }
  .yearinput {
    width: 100%;
    font: inherit;
    font-size: 1rem;
    background: #120f0c;
    color: var(--text);
    border: 1px solid var(--frame-border);
    padding: 0 0.3rem;
  }
  .error {
    position: absolute;
    bottom: 64px;
    left: 12px;
    background: #4a1c16;
    border: 1px solid #a3473a;
    padding: 0.2rem 0.5rem;
    font-size: 0.85rem;
    max-width: 320px;
  }
  .steps {
    display: flex;
    gap: 2px;
  }
  .steps button {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 0.66rem;
    letter-spacing: -0.02em;
    padding: 1px 0;
    background: rgba(201, 166, 90, 0.1);
    border: 1px solid rgba(138, 109, 59, 0.6);
    border-radius: 2px;
    color: var(--text-dim);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .tick.minor {
    height: 7px;
    top: 28px;
    background: rgba(201, 166, 90, 0.3);
  }
  .tick.minor span {
    top: 12px;
    font-size: 0.65rem;
    opacity: 0.8;
  }
  .steps button:hover {
    color: var(--text);
    border-color: var(--frame-border-light);
  }
  .track {
    position: relative;
    flex: 1;
    cursor: grab;
    touch-action: none;
    overflow: hidden;
  }
  .axis {
    position: absolute;
    left: 0;
    right: 0;
    top: 30px;
    height: 3px;
    background: linear-gradient(90deg, rgba(201, 166, 90, 0.2), rgba(201, 166, 90, 0.5), rgba(201, 166, 90, 0.2));
  }
  .tick {
    position: absolute;
    top: 26px;
    width: 1px;
    height: 11px;
    background: rgba(201, 166, 90, 0.45);
    pointer-events: none;
  }
  .tick.major {
    height: 14px;
    top: 24px;
    background: rgba(201, 166, 90, 0.8);
  }
  .tick span {
    position: absolute;
    top: 16px;
    left: 0;
    transform: translateX(-50%);
    font-size: 0.72rem;
    color: var(--text-dim);
    white-space: nowrap;
  }
  .tick span.start {
    transform: translateX(-2px);
  }
  .tick span.end {
    transform: translateX(calc(-100% + 2px));
  }
  .breakpoint {
    position: absolute;
    top: 4px;
    bottom: 4px;
    width: 0;
    border-left: 1px dashed #c86d52;
  }
  .breakpoint span {
    position: absolute;
    top: -2px;
    left: 2px;
    color: #e0896d;
    font-size: 0.8rem;
  }
  .event {
    position: absolute;
    top: 21px;
    width: 3px;
    height: 7px;
    margin-left: -1px;
    background: #b5503c;
    border-radius: 1px;
  }
  .handle {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 0;
    border-left: 2px solid var(--accent);
    cursor: ew-resize;
    outline: none;
  }
  .handle:focus-visible .diamond {
    box-shadow: 0 0 0 3px rgba(216, 178, 92, 0.5);
  }
  .diamond {
    position: absolute;
    top: 23px;
    left: -9px;
    width: 16px;
    height: 16px;
    transform: rotate(45deg);
    background: linear-gradient(135deg, #f6dc92, #a98232);
    border: 1px solid #3a2a12;
  }
  .offscreen {
    position: absolute;
    top: 4px;
    font-size: 0.75rem;
    background: rgba(201, 166, 90, 0.18);
    border: 1px solid var(--frame-border);
    color: var(--text);
    cursor: pointer;
    padding: 0 0.4rem;
  }
</style>
