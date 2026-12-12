<script lang="ts">
  import { app } from '../state/app.svelte';
  import { data } from '../data/store.svelte';
  import { openEntry } from '../state/nav.svelte';
  import { GUTTER_LEFT, GUTTER_RIGHT, panBy, xToU, zoomAround } from './view';
  import { tip } from '../ui/tooltip.svelte';
  import Icon from '../ui/Icon.svelte';
  import LaneRow from './LaneRow.svelte';
  import type { Lane } from '../data/types';

  let trackWidth = $state(800);
  let draggingLane = $state<string | null>(null);

  function ordered(groupId: string): Lane[] {
    const lanes = data.lanes.filter((l) => l.group === groupId);
    const pos = (id: string) => {
      const i = app.laneOrder.indexOf(id);
      return i < 0 ? 1000 + (data.laneById.get(id)?.order ?? 0) : i;
    };
    return lanes.sort((a, b) => pos(a.id) - pos(b.id) || a.order - b.order);
  }

  function reorder(groupId: string, moving: string, before: string) {
    const ids = ordered(groupId).map((l) => l.id).filter((id) => id !== moving);
    const i = ids.indexOf(before);
    ids.splice(i < 0 ? ids.length : i, 0, moving);
    const others = app.laneOrder.filter((id) => !ids.includes(id));
    app.laneOrder = [...others, ...ids];
  }

  function toggleGroup(id: string) {
    app.collapsedGroups = app.collapsedGroups.includes(id)
      ? app.collapsedGroups.filter((g) => g !== id)
      : [...app.collapsedGroups, id];
  }

  function togglePeople(id: string) {
    app.peopleLanes = app.peopleLanes.includes(id) ? app.peopleLanes.filter((l) => l !== id) : [...app.peopleLanes, id];
  }

  // Resize by dragging the top edge.
  let resizing = false;
  let startY = 0;
  let startH = 0;
  function resizeDown(ev: PointerEvent) {
    resizing = true;
    startY = ev.clientY;
    startH = app.drawerHeight;
    (ev.currentTarget as Element).setPointerCapture(ev.pointerId);
  }
  function resizeMove(ev: PointerEvent) {
    if (!resizing) return;
    app.drawerHeight = Math.max(90, Math.min(window.innerHeight - 220, startH + (startY - ev.clientY)));
  }

  // Pan by dragging empty track space; Ctrl/⌘ + wheel zooms (plain wheel scrolls the lanes).
  let pan: { x: number } | null = null;
  function trackDown(ev: PointerEvent) {
    if (ev.button !== 0 || (ev.target as Element).closest('button')) return;
    pan = { x: ev.clientX };
    (ev.currentTarget as Element).setPointerCapture(ev.pointerId);
  }
  function trackMove(ev: PointerEvent) {
    if (!pan) return;
    panBy(xToU(pan.x - GUTTER_LEFT, trackWidth) - xToU(ev.clientX - GUTTER_LEFT, trackWidth));
    pan.x = ev.clientX;
  }
  function trackWheel(ev: WheelEvent) {
    if (!(ev.ctrlKey || ev.metaKey) && Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return;
    ev.preventDefault();
    const x = ev.clientX - (ev.currentTarget as Element).getBoundingClientRect().left - GUTTER_LEFT;
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) panBy(((app.viewU1 - app.viewU0) * ev.deltaX) / trackWidth);
    else zoomAround(xToU(x, trackWidth), Math.exp(ev.deltaY * 0.0015));
  }

  const hiddenCount = $derived(app.hiddenLanes.length);
</script>

{#if app.drawerOpen}
  <section class="drawer frame" style="height:{app.drawerHeight}px" aria-label="Civilization lanes">
    <div
      class="resize"
      onpointerdown={resizeDown}
      onpointermove={resizeMove}
      onpointerup={() => (resizing = false)}
      role="separator"
      aria-orientation="horizontal"
      aria-label="Resize the lanes drawer"
    ></div>
    <header>
      <span class="display title">Civilizations</span>
      <span class="hint">Click a bar to read it · drag empty space to pan · Ctrl+wheel to zoom</span>
      {#if hiddenCount}
        <button class="link" onclick={() => (app.hiddenLanes = [])}>Show {hiddenCount} hidden</button>
      {/if}
      <button class="iconbtn" onclick={() => (app.drawerOpen = false)} title="Collapse lanes (L)">
        <Icon name="down" size={14} />
      </button>
    </header>
    <div
      class="body"
      onpointerdown={trackDown}
      onpointermove={trackMove}
      onpointerup={() => (pan = null)}
      onwheel={trackWheel}
      role="presentation"
    >
      <div class="measure" style="margin-left:{GUTTER_LEFT}px; margin-right:{GUTTER_RIGHT - 8}px" bind:clientWidth={trackWidth}></div>
      {#each data.groups as g (g.id)}
        {@const lanes = ordered(g.id).filter((l) => !app.hiddenLanes.includes(l.id))}
        {#if lanes.length}
          {@const collapsed = app.collapsedGroups.includes(g.id)}
          <button class="group" onclick={() => toggleGroup(g.id)} aria-expanded={!collapsed}>
            <Icon name={collapsed ? 'forward' : 'down'} size={11} />
            {g.name}
            <span class="count">{lanes.length}</span>
          </button>
          {#if !collapsed}
            {#each lanes as lane (lane.id)}
              <div
                class="row"
                class:dragover={draggingLane && draggingLane !== lane.id}
                style="margin-right:{GUTTER_RIGHT - 8}px"
                ondragover={(e) => draggingLane && e.preventDefault()}
                ondrop={(e) => {
                  e.preventDefault();
                  if (draggingLane && draggingLane !== lane.id && data.laneById.get(draggingLane)?.group === g.id) reorder(g.id, draggingLane, lane.id);
                  draggingLane = null;
                }}
                role="listitem"
              >
                <div
                  class="label"
                  style="width:{GUTTER_LEFT}px"
                  draggable="true"
                  ondragstart={() => (draggingLane = lane.id)}
                  ondragend={() => (draggingLane = null)}
                  role="group"
                  aria-label={lane.name}
                >
                  <span class="swatch" style="background:{lane.color}"></span>
                  <button
                    class="name"
                    class:incomplete={lane.completeness !== 'full'}
                    use:tip={{ kind: 'lane', id: lane.id }}
                    onclick={() => lane.overviewEntry && openEntry(lane.overviewEntry)}
                  >
                    {lane.name}
                  </button>
                  <button
                    class="iconbtn small"
                    class:on={app.peopleLanes.includes(lane.id)}
                    onclick={() => togglePeople(lane.id)}
                    title="Show people in this lane"
                    aria-pressed={app.peopleLanes.includes(lane.id)}
                  >
                    <Icon name="people" size={13} />
                  </button>
                  <button class="iconbtn small hide" onclick={() => (app.hiddenLanes = [...app.hiddenLanes, lane.id])} title="Hide this lane">
                    <Icon name="close" size={11} />
                  </button>
                </div>
                <LaneRow {lane} width={trackWidth} />
              </div>
            {/each}
          {/if}
        {/if}
      {/each}
    </div>
  </section>
{:else}
  <button class="opener frame" onclick={() => (app.drawerOpen = true)} title="Expand lanes (L)">
    <Icon name="up" size={12} /> Civilizations
  </button>
{/if}

<style>
  .drawer {
    position: absolute;
    left: 0;
    right: 0;
    bottom: 62px;
    z-index: 19;
    display: flex;
    flex-direction: column;
    border-radius: 0;
    border-left: none;
    border-right: none;
    background: rgba(20, 17, 13, 0.94);
  }
  .resize {
    position: absolute;
    top: -4px;
    left: 0;
    right: 0;
    height: 8px;
    cursor: ns-resize;
    z-index: 2;
  }
  header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.2rem 0.6rem 0.2rem 0.8rem;
    border-bottom: 1px solid rgba(138, 109, 59, 0.5);
  }
  .title {
    color: var(--accent);
    font-size: 0.8rem;
  }
  .hint {
    flex: 1;
    font-size: 0.75rem;
    color: var(--text-dim);
  }
  .link {
    background: none;
    border: none;
    color: var(--accent);
    cursor: pointer;
    font-size: 0.8rem;
    text-decoration: underline;
  }
  .body {
    flex: 1;
    overflow-y: auto;
    scrollbar-gutter: stable;
    scrollbar-width: thin;
    scrollbar-color: #6b5531 transparent;
  }
  .body::-webkit-scrollbar {
    width: 8px;
  }
  .body::-webkit-scrollbar-thumb {
    background: #6b5531;
  }
  .measure {
    height: 0;
  }
  .group {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    width: 100%;
    background: rgba(201, 166, 90, 0.08);
    border: none;
    border-bottom: 1px solid rgba(138, 109, 59, 0.25);
    color: var(--accent);
    font-family: var(--font-display);
    font-size: 0.7rem;
    letter-spacing: 0.08em;
    padding: 0.15rem 0.6rem;
    cursor: pointer;
    text-align: left;
  }
  .count {
    color: var(--text-dim);
    font-family: var(--font-body);
  }
  .row {
    display: flex;
    border-bottom: 1px solid rgba(138, 109, 59, 0.15);
  }
  .row.dragover:hover {
    box-shadow: inset 0 2px 0 var(--accent);
  }
  .label {
    flex: none;
    display: flex;
    align-items: flex-start;
    gap: 0.3rem;
    padding: 0.35rem 0.3rem 0 0.6rem;
    cursor: grab;
    border-right: 1px solid rgba(138, 109, 59, 0.3);
  }
  .swatch {
    width: 9px;
    height: 9px;
    margin-top: 5px;
    border-radius: 2px;
    flex: none;
  }
  .name {
    flex: 1;
    min-width: 0;
    background: none;
    border: none;
    color: var(--text);
    font-size: 0.82rem;
    text-align: left;
    padding: 0;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .name.incomplete {
    color: var(--text-dim);
    font-style: italic;
  }
  .iconbtn {
    background: none;
    border: 1px solid transparent;
    color: var(--text-dim);
    cursor: pointer;
    border-radius: 2px;
    padding: 1px 3px;
  }
  .iconbtn:hover {
    color: var(--text);
    border-color: var(--frame-border);
  }
  .iconbtn.on {
    color: var(--accent);
    border-color: var(--frame-border);
  }
  .hide {
    opacity: 0;
  }
  .label:hover .hide {
    opacity: 1;
  }
  .opener {
    position: absolute;
    left: 12px;
    bottom: 68px;
    z-index: 19;
    color: var(--accent);
    font-size: 0.8rem;
    padding: 0.15rem 0.6rem;
    cursor: pointer;
  }
</style>
