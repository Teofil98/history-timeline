<script lang="ts">
  import { onMount } from 'svelte';
  import BaseMap from './map/BaseMap.svelte';
  import { loadJson, type Manifest } from './data/load';
  import { formatYear } from './util/years';

  // M0 shell: the map plus empty frames marking where the M1 panels go (PLAN.md 6.1).
  let manifest = $state<Manifest | null>(null);
  const year = -753;

  onMount(() => {
    loadJson<Manifest>('manifest.json')
      .then((m) => (manifest = m))
      .catch(() => {});
  });
</script>

<main class="shell">
  <BaseMap />

  <header class="topbar frame">
    <span class="display title">History Timeline</span>
    <span class="dim">Foundations build: panels arrive in Drop 1</span>
  </header>

  <div class="speed frame" aria-label="Play and speed controls (coming in Drop 1)">
    <span class="display">{formatYear(year)}</span>
  </div>

  <footer class="timeline frame" aria-label="Timeline (coming in Drop 1)">
    <span class="display year">{formatYear(year)}</span>
    <div class="track"><div class="handle"></div></div>
    {#if manifest}
      <span class="dim counts">
        {manifest.counts.lanes} lanes · {manifest.counts.entries} entries · {manifest.counts.people} people
      </span>
    {/if}
  </footer>
</main>

<style>
  .shell {
    position: relative;
    width: 100%;
    height: 100%;
  }
  .topbar {
    position: absolute;
    top: 10px;
    left: 10px;
    right: 180px;
    display: flex;
    align-items: baseline;
    gap: 1.5rem;
    padding: 0.4rem 1rem;
  }
  .title {
    font-size: 1.1rem;
    color: var(--accent);
  }
  .dim {
    color: var(--text-dim);
    font-size: 0.9rem;
  }
  .speed {
    position: absolute;
    top: 10px;
    right: 10px;
    width: 160px;
    padding: 0.4rem 0.8rem;
    text-align: center;
  }
  .timeline {
    position: absolute;
    left: 10px;
    right: 10px;
    bottom: 10px;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 0.5rem 1rem;
  }
  .year {
    min-width: 7rem;
    color: var(--accent);
  }
  .track {
    position: relative;
    flex: 1;
    height: 4px;
    background: rgba(201, 166, 90, 0.35);
    border-radius: 2px;
  }
  .handle {
    position: absolute;
    left: 60%;
    top: 50%;
    width: 12px;
    height: 12px;
    transform: translate(-50%, -50%) rotate(45deg);
    background: var(--accent);
  }
</style>
