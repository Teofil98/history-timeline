<script lang="ts">
  /**
   * The two separate lists of real works (PLAN.md 6.4, 12): References (non-fiction) and
   * Fiction, never mixed. Fiction has its own background and the heading "Fiction — not history".
   */
  import { data } from '../data/store.svelte';
  import { app } from '../state/app.svelte';
  import type { CatalogItem, Cite } from '../data/types';
  import WorkItem from './WorkItem.svelte';

  interface Props {
    references?: Cite[];
    fiction?: Cite[];
    wide?: boolean;
    compact?: boolean;
  }
  let { references = [], fiction = [], wide = false, compact = false }: Props = $props();

  type Pair = { item: CatalogItem; cite: Cite };
  const resolve = (cites: Cite[], from: Map<string, CatalogItem>): Pair[] =>
    cites.map((c) => ({ cite: c, item: from.get(c.ref) })).filter((p): p is Pair => !!p.item);

  const refs = $derived(resolve(references, data.references));
  const fic = $derived(resolve(fiction, data.fiction));

  const refGroups = $derived([
    { title: 'Ancient sources', items: refs.filter((p) => p.item.kind === 'book' && p.item.category === 'ancient') },
    { title: 'Research articles', items: refs.filter((p) => p.item.kind === 'article' && p.item.category === 'research') },
    { title: 'Scholarly', items: refs.filter((p) => (p.item.kind === 'book' && p.item.category === 'scholarly') || (p.item.kind === 'article' && p.item.category === 'review')) },
    { title: 'Popular history', items: refs.filter((p) => p.item.kind === 'book' && p.item.category === 'popular') },
    { title: 'Documentaries', items: refs.filter((p) => p.item.kind === 'documentary') },
    { title: 'Videos, lectures and podcasts', items: refs.filter((p) => p.item.kind === 'video') },
  ]);
  const ficGroups = $derived([
    { title: 'Novels', items: fic.filter((p) => p.item.kind === 'novel') },
    { title: 'Movies and TV series', items: fic.filter((p) => p.item.kind === 'film' || p.item.kind === 'tv-series') },
    { title: 'Video games (trivia)', items: fic.filter((p) => p.item.kind === 'game') },
  ]);
  const showFiction = $derived(!app.filters.hideFiction);
</script>

<div class="works" class:wide>
  <section class="refs" aria-labelledby="refs-h">
    <h3 id="refs-h" class="display">References</h3>
    {#if !refs.length}<p class="empty">No references attached yet.</p>{/if}
    {#each refGroups as g (g.title)}
      {#if g.items.length}
        <h4>{g.title}</h4>
        <ul>
          {#each g.items as p (p.item.id + (p.cite.passage ?? '') + (p.cite.episode ?? ''))}<WorkItem item={p.item} cite={p.cite} {compact} />{/each}
        </ul>
      {/if}
    {/each}
  </section>
  {#if showFiction && (fic.length || !compact)}
    <section class="fiction" aria-labelledby="fic-h">
      <h3 id="fic-h" class="display">Fiction — not history</h3>
      {#if !fic.length}<p class="empty">No novels, films, series or games attached.</p>{/if}
      {#each ficGroups as g (g.title)}
        {#if g.items.length}
          <h4>{g.title}</h4>
          {#if g.title.startsWith('Video games')}<p class="trivia">Did you know? You can play this period in…</p>{/if}
          <ul>
            {#each g.items as p (p.item.id)}<WorkItem item={p.item} cite={p.cite} {compact} />{/each}
          </ul>
        {/if}
      {/each}
    </section>
  {/if}
</div>

<style>
  .works {
    display: grid;
    grid-template-columns: 1fr;
    gap: 1rem;
  }
  .works.wide {
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
  section {
    padding: 0.6rem 0.9rem 0.8rem;
    border-radius: 3px;
  }
  .refs {
    background: rgba(40, 48, 40, 0.35);
    border: 1px solid rgba(120, 140, 110, 0.4);
  }
  .fiction {
    background: repeating-linear-gradient(135deg, rgba(70, 40, 60, 0.45) 0 12px, rgba(60, 34, 52, 0.45) 12px 24px);
    border: 1px solid rgba(170, 110, 150, 0.45);
  }
  h3 {
    margin: 0 0 0.3rem;
    font-size: 0.95rem;
    color: var(--accent);
  }
  .fiction h3 {
    color: #e3a9cf;
  }
  h4 {
    margin: 0.6rem 0 0.1rem;
    font-size: 0.75rem;
    text-transform: uppercase;
    letter-spacing: 0.07em;
    color: var(--text-dim);
  }
  ul {
    margin: 0;
    padding: 0;
  }
  .empty,
  .trivia {
    color: var(--text-dim);
    font-size: 0.88rem;
    font-style: italic;
    margin: 0.2rem 0;
  }
</style>
