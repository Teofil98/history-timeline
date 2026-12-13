<script lang="ts">
  import type { Snippet } from 'svelte';
  import Icon from './Icon.svelte';

  interface Props {
    title: string;
    icon?: string;
    x?: number;
    y?: number;
    width?: number;
    maxHeight?: string;
    z?: number;
    onclose?: () => void;
    onfocus?: () => void;
    headerExtra?: Snippet;
    children: Snippet;
    label?: string;
    variant?: 'default' | 'event';
  }
  let {
    title,
    icon,
    x = $bindable(200),
    y = $bindable(120),
    width = 420,
    maxHeight = 'calc(100vh - 140px)',
    z = 50,
    onclose,
    onfocus,
    headerExtra,
    children,
    label,
    variant = 'default',
  }: Props = $props();

  let innerH = $state(typeof window === 'undefined' ? 900 : window.innerHeight);
  /** Keep the window inside the viewport: limit its height to the space below its top edge, and
   * lift it if that space is too small, so the end of a long window can always be scrolled to. */
  const MIN_VISIBLE = 320;
  $effect(() => {
    if (innerH - y - 10 < MIN_VISIBLE && y > 60) y = Math.max(60, innerH - 10 - MIN_VISIBLE);
  });
  const fitHeight = $derived(`min(${maxHeight}, ${Math.max(160, innerH - y - 10)}px)`);

  let dragging = false;
  let ox = 0;
  let oy = 0;

  function down(ev: PointerEvent) {
    if ((ev.target as Element).closest('button')) return;
    dragging = true;
    ox = ev.clientX - x;
    oy = ev.clientY - y;
    (ev.currentTarget as Element).setPointerCapture(ev.pointerId);
    onfocus?.();
  }
  function move(ev: PointerEvent) {
    if (!dragging) return;
    x = Math.min(window.innerWidth - 80, Math.max(-width + 120, ev.clientX - ox));
    y = Math.min(window.innerHeight - 40, Math.max(0, ev.clientY - oy));
  }
  function up() {
    dragging = false;
  }
</script>

<svelte:window bind:innerHeight={innerH} />

<div
  class="window frame {variant}"
  style="left:{x}px; top:{y}px; width:{width}px; z-index:{z}; --max-h:{fitHeight}"
  aria-label={label ?? title}
  role="dialog"
  tabindex="-1"
  onpointerdown={() => onfocus?.()}
>
  <header class="titlebar" role="presentation" onpointerdown={down} onpointermove={move} onpointerup={up}>
    {#if icon}<Icon name={icon} size={16} />{/if}
    <h2 class="display">{title}</h2>
    {#if headerExtra}{@render headerExtra()}{/if}
    {#if onclose}
      <button class="close" onclick={onclose} aria-label="Close {title}" title="Close (Esc)">
        <Icon name="close" size={14} />
      </button>
    {/if}
  </header>
  <div class="body">
    {@render children()}
  </div>
</div>

<style>
  .window {
    position: fixed;
    display: flex;
    flex-direction: column;
    max-height: var(--max-h);
  }
  .titlebar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.35rem 0.5rem 0.35rem 0.75rem;
    background: linear-gradient(180deg, rgba(138, 109, 59, 0.35), rgba(60, 46, 28, 0.25));
    border-bottom: 1px solid var(--frame-border);
    cursor: grab;
    user-select: none;
    color: var(--accent);
    touch-action: none;
  }
  .titlebar:active {
    cursor: grabbing;
  }
  h2 {
    margin: 0;
    font-size: 0.85rem;
    font-weight: 700;
    flex: 1;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .close {
    background: none;
    border: 1px solid transparent;
    border-radius: 2px;
    padding: 2px 4px;
    cursor: pointer;
    color: var(--text-dim);
  }
  .close:hover {
    color: var(--text);
    border-color: var(--frame-border);
  }
  .body {
    overflow: auto;
    min-height: 0;
    /* Scrolling past the end must not scroll the panel or page underneath. */
    overscroll-behavior: contain;
  }
  .event .titlebar {
    background: linear-gradient(180deg, rgba(160, 120, 50, 0.55), rgba(70, 50, 25, 0.35));
  }
</style>
