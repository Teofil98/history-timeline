<script lang="ts">
  /**
   * Original, deliberately generic bust silhouettes (PLAN.md 6.8): chosen by culture, gender
   * and role, never presented as a likeness. One flat shape plus one cue (wreath, helmet,
   * veil, cap, crown) so they read clearly at 40–160 px.
   */
  import type { Person } from '../data/types';

  interface Props {
    person: Person;
    size?: number;
  }
  let { person, size = 120 }: Props = $props();

  /** Laurel leaves along the upper arc of the head, angled with the arc. */
  const WREATH = Array.from({ length: 12 }, (_, i) => {
    const side = i < 6 ? -1 : 1;
    const j = i % 6;
    const theta = ((side < 0 ? 200 + j * 13 : 340 - j * 13) * Math.PI) / 180;
    const x = 60 + 21 * Math.cos(theta);
    const y = 50 + 24 * Math.sin(theta);
    const r = (theta * 180) / Math.PI + 90 + side * 25;
    return { k: i, x, y, r };
  });

  type Cue ='wreath' | 'helmet' | 'veil' | 'crown' | 'cap' | 'tiara' | 'beard' | 'none';

  const cue = $derived.by((): Cue => {
    const roles = person.roles ?? [];
    const culture = person.silhouette?.culture ?? '';
    const role = person.silhouette?.role ?? '';
    if (person.gender === 'female') return roles.includes('empress-queen') || roles.includes('ruler') ? 'crown' : 'veil';
    if (['persian', 'parthian', 'eastern', 'armenian'].includes(culture)) return 'tiara';
    if (['gallic', 'celtic', 'germanic', 'dacian'].includes(culture)) return 'cap';
    if (role === 'general' || roles.includes('general') || roles.includes('soldier') || roles.includes('foreign-general')) return 'helmet';
    if (roles.includes('ruler') || roles.includes('usurper') || roles.includes('co-ruler')) return culture === 'roman' || !culture ? 'wreath' : 'crown';
    if (roles.includes('philosopher') || culture === 'greek') return 'beard';
    return 'none';
  });
</script>

<svg
  class="silhouette"
  width={size}
  height={size}
  viewBox="0 0 120 120"
  role="img"
  aria-label="Generic silhouette (no known portrait)"
>
  <defs>
    <radialGradient id="sil-bg" cx="50%" cy="38%" r="70%">
      <stop offset="0%" stop-color="#4a4236" />
      <stop offset="100%" stop-color="#211d18" />
    </radialGradient>
  </defs>
  <rect width="120" height="120" fill="url(#sil-bg)" />
  <g fill="#0f0d0b" opacity="0.92">
    <!-- shoulders and neck -->
    <path d="M18 120c2-22 16-34 32-37v-9h20v9c16 3 30 15 32 37z" />
    <!-- head -->
    <ellipse cx="60" cy="50" rx="19" ry="23" />
    {#if cue === 'veil'}
      <path d="M38 52c-1-22 10-33 22-33s23 11 22 33c4 12 6 26 2 36H36c-4-10-2-24 2-36z" />
    {:else if cue === 'helmet'}
      <path d="M39 50c0-17 9-27 21-27s21 10 21 27H39z" />
      <path d="M50 22c0-9 20-9 20 0l3 4H47z" />
      <path d="M56 24c-2-10 6-16 18-13-6 2-10 7-10 13z" />
    {:else if cue === 'tiara'}
      <path d="M42 36l4-16h28l4 16z" />
      <path d="M41 63c3 12 10 17 19 17s16-5 19-17c-4 5-10 8-19 8s-15-3-19-8z" />
    {:else if cue === 'cap'}
      <path d="M41 42c0-14 8-21 19-21s19 7 19 21c-6-3-12-4-19-4s-13 1-19 4z" />
      <path d="M48 84h24l-3 6H51z" />
    {:else if cue === 'beard'}
      <path d="M42 58c2 16 9 24 18 24s16-8 18-24c-4 4-10 6-18 6s-14-2-18-6z" />
    {/if}
  </g>
  {#if cue === 'wreath'}
    <g fill="#77703c" opacity="0.95">
      {#each WREATH as leaf (leaf.k)}
        <ellipse cx={leaf.x} cy={leaf.y} rx="4.5" ry="1.9" transform="rotate({leaf.r} {leaf.x} {leaf.y})" />
      {/each}
    </g>
  {:else if cue === 'crown'}
    <path d="M44 32l2-12 7 7 7-10 7 10 7-7 2 12z" fill="#7a6a3c" />
  {/if}
</svg>

<style>
  .silhouette {
    display: block;
  }
</style>
