<script lang="ts">
  /** One reference or fiction item, with its kind-specific facts and a legal official link. */
  import type { CatalogItem, Cite } from '../data/types';
  import Icon from '../ui/Icon.svelte';

  interface Props {
    item: CatalogItem;
    cite: Cite;
    compact?: boolean;
  }
  let { item, cite, compact = false }: Props = $props();

  let embedOpen = $state(false);

  const youtube = $derived.by(() => {
    const u = item.url ?? item.link ?? '';
    if (!item.embed || !/youtube\.com|youtu\.be/.test(u)) return null;
    const list = /[?&]list=([\w-]+)/.exec(u)?.[1];
    const vid = /[?&]v=([\w-]{11})/.exec(u)?.[1] ?? /youtu\.be\/([\w-]{11})/.exec(u)?.[1];
    if (vid) return `https://www.youtube-nocookie.com/embed/${vid}${list ? `?list=${list}` : ''}`;
    if (list) return `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`;
    return null;
  });

  const icon = $derived(
    item.kind === 'book' || item.kind === 'novel' || item.kind === 'article'
      ? 'book'
      : item.kind === 'documentary'
        ? 'documentary'
        : item.kind === 'video'
          ? item.format === 'podcast'
            ? 'podcast'
            : 'video'
          : item.kind === 'game'
            ? 'game'
            : 'film',
  );

  const byline = $derived.by(() => {
    switch (item.kind) {
      case 'article':
        return [(item.authors ?? []).join(', '), item.journal].filter(Boolean).join(' · ');
      case 'book':
      case 'novel':
        return (item.authors ?? []).join(', ') + (item.translator && item.kind === 'novel' ? `, trans. ${item.translator}` : '');
      case 'documentary':
        return [item.broadcaster, item.presenter ? `presented by ${item.presenter}` : null, item.director ? `dir. ${item.director}` : null].filter(Boolean).join(' · ');
      case 'video':
        return item.creator ?? '';
      case 'film':
        return item.director ? `dir. ${item.director}` : '';
      case 'tv-series':
        return [item.creator ? `created by ${item.creator}` : null, item.network].filter(Boolean).join(' · ');
      case 'game':
        return [item.developer, item.platforms?.join(', ')].filter(Boolean).join(' · ');
      default:
        return '';
    }
  });

  const years = $derived(item.endYear && item.endYear !== item.year ? `${item.year}–${item.endYear}` : String(item.year < 0 ? `c. ${-item.year} BC` : item.year));
  const link = $derived(item.url ?? item.link ?? (item.doi ? `https://doi.org/${item.doi}` : undefined));
</script>

<li class="item" class:compact>
  <div class="head">
    <Icon name={icon} size={15} />
    <span class="title"><i>{item.title}</i></span>
    <span class="year">({years})</span>
    {#if item.docudrama}<span class="badge docudrama">Docudrama</span>{/if}
    {#if item.kind === 'game'}<span class="badge trivia">Trivia</span>{/if}
    {#if item.academic}<span class="badge academic">University lecture</span>{/if}
    {#if item.kind === 'article' && item.category === 'review'}<span class="badge academic">Review article</span>{/if}
    {#if item.openAccess}<span class="badge academic">Open access</span>{/if}
    {#if item.accuracy}<span class="badge acc-{item.accuracy}" title={item.accuracyNote}>Accuracy: {item.accuracy}</span>{/if}
    {#if item.content?.rating}<span class="badge rating">{item.content.rating}</span>{/if}
  </div>
  {#if byline}<div class="byline">{byline}</div>{/if}
  {#if cite.passage}<div class="passage">{cite.passage}</div>{/if}
  {#if cite.episode}<div class="passage">{cite.episode}</div>{/if}
  {#if !compact}
    <div class="note">{cite.note ?? item.note}</div>
    {#if item.accuracyNote}<div class="accnote">{item.accuracyNote}</div>{/if}
    {#if item.kind === 'book' && item.category === 'ancient' && item.translator}<div class="meta">Translation: {item.translator}</div>{/if}
    {#if item.edition}<div class="meta">Recommended edition: {item.edition}</div>{/if}
    {#if item.runtime || item.length}<div class="meta">{item.runtime ?? item.length}</div>{/if}
    {#if item.whereToWatch}<div class="meta">Where to watch: {item.whereToWatch}</div>{/if}
  {/if}
  <div class="links">
    {#if link}<a href={link} target="_blank" rel="noopener noreferrer">{item.kind === 'article' ? (item.openAccess ? 'Read the article' : 'Article page') : 'Official page'} <Icon name="external" size={11} /></a>{/if}
    {#if item.doi && link !== `https://doi.org/${item.doi}`}<a href={`https://doi.org/${item.doi}`} target="_blank" rel="noopener noreferrer">DOI {item.doi} <Icon name="external" size={11} /></a>{/if}
    {#if item.freeOnline}<a href={item.freeOnline} target="_blank" rel="noopener noreferrer">Free legal text <Icon name="external" size={11} /></a>{/if}
    {#if youtube && !compact}
      <button class="embedbtn" onclick={() => (embedOpen = !embedOpen)}>{embedOpen ? 'Hide video' : 'Play here'}</button>
    {/if}
  </div>
  {#if embedOpen && youtube}
    <div class="embed">
      <iframe src={youtube} title={item.title} allow="encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
  {/if}
</li>

<style>
  .item {
    list-style: none;
    padding: 0.45rem 0;
    border-bottom: 1px solid rgba(138, 109, 59, 0.2);
    font-size: 0.92rem;
  }
  .head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0.35rem;
  }
  .head :global(.icon) {
    color: var(--accent);
    align-self: center;
  }
  .title {
    font-weight: 600;
  }
  .year,
  .byline,
  .meta {
    color: var(--text-dim);
  }
  .byline,
  .meta,
  .accnote {
    font-size: 0.85rem;
  }
  .passage {
    font-size: 0.85rem;
    color: #e6cf98;
  }
  .note {
    margin-top: 0.15rem;
  }
  .accnote {
    font-style: italic;
    color: var(--text-dim);
  }
  .badge {
    font-size: 0.68rem;
    padding: 0 0.35rem;
    border-radius: 2px;
    border: 1px solid;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    align-self: center;
  }
  .docudrama {
    color: #f0b27a;
  }
  .trivia {
    color: #9fd3a7;
  }
  .academic {
    color: #9cc3e6;
  }
  .rating {
    color: var(--text-dim);
  }
  .acc-authentic {
    color: #9fd3a7;
  }
  .acc-mixed {
    color: #e6cf98;
  }
  .acc-loose {
    color: #f0b27a;
  }
  .acc-fantastical {
    color: #e88b7a;
  }
  .links {
    display: flex;
    gap: 0.8rem;
    margin-top: 0.2rem;
    font-size: 0.82rem;
  }
  .links a {
    color: var(--link);
  }
  .embedbtn {
    background: none;
    border: 1px solid var(--frame-border);
    color: var(--text);
    font-size: 0.78rem;
    padding: 0 0.4rem;
    cursor: pointer;
  }
  .embed {
    margin-top: 0.4rem;
    position: relative;
    padding-top: 56.25%;
  }
  .embed iframe {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    border: 0;
  }
  .compact {
    padding: 0.3rem 0;
  }
</style>
