<script lang="ts">
  import { app } from '../state/app.svelte';
  import { data, personName, personSpan } from '../data/store.svelte';
  import { openPerson } from '../state/nav.svelte';
  import { personDates } from '../util/format';
  import { formatYear, fromAstro, parseYear, toAstro } from '../util/years';
  import { tip } from '../ui/tooltip.svelte';
  import Window from '../ui/Window.svelte';
  import Icon from '../ui/Icon.svelte';
  import Portrait from './Portrait.svelte';
  import type { Person } from '../data/types';

  let text = $state('');
  let lane = $state('');
  let role = $state('');
  let gender = $state('');
  let tiers = $state<string[]>(['A', 'B', 'C', 'D']);
  let from = $state('');
  let to = $state('');
  let aliveNow = $state(false);
  let sortKey = $state<'name' | 'born' | 'importance' | 'lane' | 'tier'>('importance');
  let sortDir = $state<1 | -1>(-1);
  let limit = $state(200);

  // Apply a preset from a "+N more" chip.
  $effect(() => {
    const q = app.peopleQuery;
    if (!q || !app.peopleOpen) return;
    lane = q.lane ?? '';
    from = q.from !== undefined ? formatYear(fromAstro(q.from)) : '';
    to = q.to !== undefined ? formatYear(fromAstro(q.to)) : '';
    app.peopleQuery = null;
  });

  const range = $derived.by(() => {
    const a = parseYear(from);
    const b = parseYear(to);
    return { a: a.ok ? toAstro(a.year) : -Infinity, b: b.ok ? toAstro(b.year) + 1 : Infinity, errA: from && !a.ok, errB: to && !b.ok };
  });

  const rows = $derived.by(() => {
    const q = text.trim().toLowerCase();
    const list = data.people.filter((p) => {
      if (lane && p.lane !== lane) return false;
      if (role && !p.roles.includes(role)) return false;
      if (gender && p.gender !== gender) return false;
      if (!tiers.includes(p.tier)) return false;
      const s = personSpan(p);
      if (aliveNow && !(s && s[0] <= app.t && app.t < s[1])) return false;
      if ((range.a > -Infinity || range.b < Infinity) && !(s && s[1] >= range.a && s[0] <= range.b)) return false;
      if (q) {
        const hay = [p.name, p.displayName, ...(p.altNames ?? []), ...Object.values(p.nameParts ?? {})].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const born = (p: Person) => personSpan(p)?.[0] ?? Infinity;
    const cmp: Record<typeof sortKey, (a: Person, b: Person) => number> = {
      name: (a, b) => personName(a).localeCompare(personName(b)),
      born: (a, b) => born(a) - born(b),
      importance: (a, b) => a.importance - b.importance || born(b) - born(a),
      lane: (a, b) => (data.laneById.get(a.lane)?.name ?? '').localeCompare(data.laneById.get(b.lane)?.name ?? ''),
      tier: (a, b) => b.tier.localeCompare(a.tier),
    };
    return list.sort((a, b) => cmp[sortKey](a, b) * sortDir);
  });

  function sortBy(k: typeof sortKey) {
    if (sortKey === k) sortDir = sortDir === 1 ? -1 : 1;
    else {
      sortKey = k;
      sortDir = k === 'importance' ? -1 : 1;
    }
  }

  function mainOffice(p: Person): string {
    const o = p.offices?.[0];
    if (!o) return '';
    const name = data.offices.get(o.lane)?.find((x) => x.id === o.office)?.name ?? o.office;
    const n = p.offices!.filter((x) => x.office === o.office).length;
    return `${name} ${formatYear(o.start)}${n > 1 ? ` (+${n - 1})` : ''}`;
  }

  let x = $state(Math.max(20, window.innerWidth / 2 - 460));
  let y = $state(70);
</script>

{#if app.peopleOpen}
  <Window title="People" icon="people" bind:x bind:y width={920} z={52} onclose={() => (app.peopleOpen = false)} maxHeight="calc(100vh - 150px)">
    <div class="pb">
      <div class="filters">
        <input class="text" bind:value={text} placeholder="Name, part of a name…" aria-label="Filter by name" />
        <select bind:value={lane} aria-label="Lane">
          <option value="">All lanes</option>
          {#each data.lanes as l (l.id)}<option value={l.id}>{l.name}</option>{/each}
        </select>
        <select bind:value={role} aria-label="Role or office">
          <option value="">Any role</option>
          {#each data.roles as r (r.id)}<option value={r.id}>{r.label}</option>{/each}
        </select>
        <select bind:value={gender} aria-label="Gender">
          <option value="">Any gender</option>
          <option value="female">Women</option>
          <option value="male">Men</option>
        </select>
        <input class="yr" class:err={range.errA} bind:value={from} placeholder="from (e.g. 300 BC)" aria-label="From year" />
        <input class="yr" class:err={range.errB} bind:value={to} placeholder="to" aria-label="To year" />
        <label class="chk"><input type="checkbox" bind:checked={aliveNow} /> Alive in {formatYear(app.year)}</label>
        <span class="tiers" role="group" aria-label="Tiers">
          {#each ['A', 'B', 'C', 'D'] as t (t)}
            <label class="chk"><input type="checkbox" checked={tiers.includes(t)} onchange={() => (tiers = tiers.includes(t) ? tiers.filter((x) => x !== t) : [...tiers, t])} />{t}</label>
          {/each}
        </span>
      </div>
      <div class="count">{rows.length} {rows.length === 1 ? 'person' : 'people'}</div>
      <table>
        <thead>
          <tr>
            <th></th>
            <th><button onclick={() => sortBy('name')}>Name {sortKey === 'name' ? (sortDir > 0 ? '▲' : '▼') : ''}</button></th>
            <th><button onclick={() => sortBy('born')}>Dates {sortKey === 'born' ? (sortDir > 0 ? '▲' : '▼') : ''}</button></th>
            <th><button onclick={() => sortBy('lane')}>Lane {sortKey === 'lane' ? (sortDir > 0 ? '▲' : '▼') : ''}</button></th>
            <th>Roles</th>
            <th>Office</th>
            <th><button onclick={() => sortBy('tier')}>Tier {sortKey === 'tier' ? (sortDir > 0 ? '▲' : '▼') : ''}</button></th>
            <th><button onclick={() => sortBy('importance')}>★ {sortKey === 'importance' ? (sortDir > 0 ? '▲' : '▼') : ''}</button></th>
          </tr>
        </thead>
        <tbody>
          {#each rows.slice(0, limit) as p (p.id)}
            <tr onclick={(ev) => openPerson(p.id, ev)} class:unverified={p.confidence === 'unverified'}>
              <td><Portrait person={p} size={26} /></td>
              <td>
                <span class="name" use:tip={{ kind: 'person', id: p.id }}>{personName(p)}</span>
                {#if p.disambiguation}<span class="dim"> {p.disambiguation}</span>{/if}
                {#if p.confidence === 'unverified'}<span class="unv">unverified</span>{/if}
              </td>
              <td class="dim">{personDates(p)}</td>
              <td class="dim">{data.laneById.get(p.lane)?.name}</td>
              <td class="roles">{#each p.roles.slice(0, 5) as r (r)}<span use:tip={{ kind: 'role', id: r }}><Icon role={r} size={15} /></span>{/each}</td>
              <td class="dim">{mainOffice(p)}</td>
              <td>{p.tier}</td>
              <td>{p.importance}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      {#if rows.length > limit}<button class="more" onclick={() => (limit += 300)}>Show more ({rows.length - limit} left)</button>{/if}
    </div>
  </Window>
{/if}

<style>
  .pb {
    padding: 0.5rem 0.8rem 0.8rem;
    font-size: 0.88rem;
  }
  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    align-items: center;
  }
  input,
  select {
    background: #16120e;
    color: var(--text);
    border: 1px solid var(--frame-border);
    font: inherit;
    font-size: 0.85rem;
    padding: 0.1rem 0.3rem;
  }
  .text {
    width: 12rem;
  }
  .yr {
    width: 8rem;
  }
  .err {
    border-color: #c0503c;
  }
  .chk {
    display: flex;
    align-items: center;
    gap: 0.2rem;
    color: var(--text-dim);
  }
  .tiers {
    display: flex;
    gap: 0.3rem;
  }
  .count {
    color: var(--text-dim);
    margin: 0.4rem 0 0.2rem;
    font-size: 0.8rem;
  }
  table {
    width: 100%;
    border-collapse: collapse;
  }
  th {
    text-align: left;
    font-weight: normal;
    border-bottom: 1px solid var(--frame-border);
    position: sticky;
    top: 0;
    background: #1a1511;
  }
  th button {
    background: none;
    border: none;
    color: var(--accent);
    font: inherit;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    cursor: pointer;
    padding: 0.2rem 0;
  }
  td {
    padding: 0.15rem 0.35rem 0.15rem 0;
    border-bottom: 1px solid rgba(138, 109, 59, 0.18);
    vertical-align: middle;
  }
  td :global(.inner) {
    padding: 2px;
  }
  tbody tr {
    cursor: pointer;
  }
  tbody tr:hover {
    background: rgba(201, 166, 90, 0.12);
  }
  tr.unverified {
    opacity: 0.7;
  }
  .name {
    font-weight: 600;
  }
  .unv {
    font-size: 0.7rem;
    border: 1px dashed var(--text-dim);
    padding: 0 0.3rem;
    margin-left: 0.3rem;
    color: var(--text-dim);
  }
  .roles {
    color: var(--accent);
    white-space: nowrap;
  }
  .dim {
    color: var(--text-dim);
  }
  .more {
    margin-top: 0.5rem;
    background: rgba(201, 166, 90, 0.2);
    border: 1px solid var(--frame-border);
    color: var(--text);
    font: inherit;
    padding: 0.1rem 0.6rem;
    cursor: pointer;
  }
</style>
