<script lang="ts">
  import { app } from '../state/app.svelte';
  import Window from '../ui/Window.svelte';

  const KEYS: [string, string][] = [
    ['← / →', 'Previous / next chapter (Story mode) or entry in the lane (Explore mode)'],
    ['Space', 'Play / pause time'],
    ['Shift + ← / →', 'Year −10 / +10'],
    ['Ctrl/⌘ + K', 'Search'],
    ['+ / −', 'Speed up / slow down time'],
    ['Q W E R T', 'Map modes: Political, Terrain, Story, Markers, People'],
    ['P', 'People browser'],
    ['O', 'Offices view'],
    ['B', 'Stories: choose a story by region or period'],
    ['C', 'Coverage: what is written in full depth, by period'],
    ['L', 'Expand / collapse the lanes drawer'],
    ['Esc', 'Close the topmost window'],
    ['Shift (over a tooltip)', 'Lock the tooltip so you can hover inside it'],
    ['?', 'This help'],
  ];
  let x = $state(Math.max(20, window.innerWidth / 2 - 260));
  let y = $state(110);
</script>

{#if app.helpOpen}
  <Window title="Keyboard shortcuts" icon="help" bind:x bind:y width={520} z={95} onclose={() => (app.helpOpen = false)}>
    <div class="h">
      <table>
        <tbody>
          {#each KEYS as [k, v] (k)}<tr><td><kbd>{k}</kbd></td><td>{v}</td></tr>{/each}
        </tbody>
      </table>
      <p class="dim">Tooltips: hover a name, term or icon. Keep the cursor still for a second (or press Shift) to lock the tooltip, then hover the links inside it for nested tooltips.</p>
      <p class="dim">The timeline: drag the diamond to move through time, drag the strip to pan, scroll to zoom, click the year to type one (e.g. "44 BC", "AD 117", "-753").</p>
    </div>
  </Window>
{/if}

<style>
  .h {
    padding: 0.5rem 0.9rem 0.8rem;
  }
  table {
    border-collapse: collapse;
    width: 100%;
  }
  td {
    padding: 0.2rem 0.4rem;
    border-bottom: 1px solid rgba(138, 109, 59, 0.2);
    vertical-align: top;
  }
  td:first-child {
    white-space: nowrap;
  }
  kbd {
    font-family: inherit;
    border: 1px solid var(--frame-border);
    border-radius: 2px;
    padding: 0 0.35rem;
    background: #16120e;
  }
  .dim {
    color: var(--text-dim);
    font-size: 0.88rem;
  }
</style>
