<script lang="ts">
  import type { Person } from '../data/types';
  import Silhouette from '../ui/Silhouette.svelte';
  import { tip } from '../ui/tooltip.svelte';

  interface Props {
    person: Person;
    size?: number;
    caption?: boolean;
  }
  let { person, size = 120, caption = false }: Props = $props();

  const HIGH_OFFICE = ['consul', 'dictator', 'censor', 'prefect', 'governor', 'praetor'];
  const frame = $derived.by(() => {
    const r = person.roles ?? [];
    if (r.includes('usurper')) return 'usurper';
    if (r.includes('foreign-ruler')) return 'foreign';
    if (r.includes('ruler') || r.includes('co-ruler') || r.includes('empress-queen')) return 'gilded';
    if (r.some((x) => HIGH_OFFICE.includes(x))) return 'silver';
    return 'plain';
  });
  const src = $derived(person.image ? `${import.meta.env.BASE_URL}data/portraits/${person.image.file.split('/').pop()}` : null);
  // If the image cannot be loaded, show the silhouette rather than the browser's broken-image alt text.
  let failed = $state<string | null>(null);
</script>

<figure class="portrait {frame}" style="--size:{size}px">
  <div class="inner">
    {#if src && failed !== src}
      <img {src} alt={person.image?.caption} width={size} height={size} loading="lazy" onerror={() => (failed = src)} />
    {:else}
      <Silhouette {person} {size} />
    {/if}
  </div>
  {#if caption}
    {#if person.image}
      <figcaption>
        <button
          type="button"
          class="credit"
          use:tip={{
          kind: 'text',
          title: 'Image credit',
          body: `${person.image.caption}. ${person.image.author}, ${person.image.license}. Source: ${person.image.source}`,
          }}
        >
          {person.image.kind === 'later-imaginary' ? 'Later imaginary depiction: ' : ''}{person.image.caption}
        </button>
      </figcaption>
    {:else}
      <figcaption class="generic">Generic silhouette: no authentic portrait</figcaption>
    {/if}
  {/if}
</figure>

<style>
  .portrait {
    margin: 0;
    width: max-content;
    max-width: calc(var(--size) + 12px);
    flex: none;
  }
  .inner {
    /* The frame is the padding, so callers can make it thinner without leaving a gap. */
    box-sizing: content-box;
    width: var(--size);
    height: var(--size);
    padding: 5px;
    border-radius: 4px;
    background: #2a241c;
    box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.7);
    overflow: hidden;
  }
  .inner img,
  .inner :global(svg) {
    width: var(--size);
    height: var(--size);
    object-fit: cover;
    display: block;
    border-radius: 2px;
  }
  .gilded .inner {
    background: linear-gradient(135deg, #f3d77e, #a27a2c 40%, #e6c165 60%, #7d5a1c);
  }
  .silver .inner {
    background: linear-gradient(135deg, #e8e8ea, #8d8f96 45%, #d4d5d9 60%, #66686e);
  }
  .foreign .inner {
    background: linear-gradient(135deg, #8fb4c9, #34586e 50%, #7ea3b8);
  }
  .usurper .inner {
    background: linear-gradient(135deg, #c98a7a, #6e2b22 50%, #b06a5a);
  }
  .plain .inner {
    background: linear-gradient(135deg, #6a604f, #3a342a);
  }
  figcaption {
    font-size: 0.75rem;
    line-height: 1.3;
    color: var(--text-dim);
    margin-top: 0.3rem;
    cursor: help;
  }
  .credit {
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    color: inherit;
    text-align: left;
    cursor: help;
  }
  figcaption.generic {
    cursor: default;
    font-style: italic;
  }
</style>
