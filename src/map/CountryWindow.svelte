<script lang="ts">
  /*
   * The country window: what a realm (or a lane's territory) was at the current date: its leaders,
   * standing, capital, relations with other realms and recent battles. It follows the time as it
   * changes and never moves it (owner, 2026-12-16).
   */
  import { app, type CountryWindow } from '../state/app.svelte';
  import { data, personName, spanOf, type Leader } from '../data/store.svelte';
  import { openPerson } from '../state/nav.svelte';
  import {
    capitalAt,
    GROUP_ORDER,
    realmExistsAt,
    relationsCovered,
    relationsOf,
    type RelationLine,
  } from '../data/realms';
  import { formatRange } from '../util/format';
  import { formatYear, toAstro } from '../util/years';
  import { tip } from '../ui/tooltip.svelte';
  import Window from '../ui/Window.svelte';
  import { keyframeFor, loadKeyframe, type MapFeature } from './geo';

  interface Props {
    win: CountryWindow;
    z: number;
  }
  let { win, z }: Props = $props();

  const realm = $derived(win.realm ? data.realmById.get(win.realm) : undefined);
  const laneId = $derived(realm?.lane ?? win.lane);
  const lane = $derived(laneId ? data.laneById.get(laneId) : undefined);
  const t = $derived(app.t);
  const title = $derived(realm?.name ?? win.name ?? lane?.name ?? 'Territory');
  const exists = $derived(realm ? realmExistsAt(realm, t) : true);

  const KIND: Record<string, string> = {
    'city-state': 'City-state',
    kingdom: 'Kingdom',
    empire: 'Empire',
    republic: 'Republic',
    league: 'League',
    people: 'People',
    group: 'Independent states',
    culture: 'Archaeological culture, not a state',
  };

  /** Rulers: the realm's own ruler entries, else office-holders, else the lane's rulers or period. */
  const rulers = $derived.by((): Leader[] => {
    if (realm) return data.realmRulersAt(realm, t);
    return laneId
      ? data
          .rulersAt(laneId, t)
          .filter((e) => e.type === 'ruler')
          .map((e) => ({
            title: e.title,
            start: e.start,
            end: e.end,
            entry: e.id,
            person: e.person,
            importance: e.importance,
          }))
      : [];
  });
  const holders = $derived.by(() => {
    if (!realm?.leaderOffices?.length || !realm.lane) return [];
    const offices = data.offices.get(realm.lane) ?? [];
    return realm.leaderOffices
      .map((o) => ({
        name: offices.find((x) => x.id === o)?.name ?? o,
        people: data.holdersIn(realm.lane!, app.year).filter((h) => h.office === o),
      }))
      .filter((g) => g.people.length);
  });
  /** The lane's period, for a territory not linked to a realm (a realm's own entry says more). */
  const period = $derived.by(() => {
    if (!laneId || realm) return undefined;
    const active = data
      .activeIn(laneId, t)
      .filter((e) => e.type === 'period' || e.type === 'dynasty');
    return active.sort((a, b) => spanOf(a)[1] - spanOf(a)[0] - (spanOf(b)[1] - spanOf(b)[0]))[0];
  });
  const members = $derived(realm ? data.membersAt(realm, t) : []);
  const capital = $derived.by(() => {
    const id = realm ? capitalAt(realm, t) : undefined;
    return id ? data.markerById.get(id) : undefined;
  });

  const lines = $derived(realm ? relationsOf(data.relations, realm, t) : []);
  const groups = $derived(
    GROUP_ORDER.map((g) => ({ group: g, lines: lines.filter((l) => l.group === g) })).filter(
      (g) => g.lines.length,
    ),
  );
  const overlords = $derived(lines.filter((l) => l.group === 'Overlord' && l.active));

  /** How the hand-made map of the moment draws this realm: e.g. "client of Akkad". */
  const STANDING: Record<string, string> = {
    province: 'a province',
    client: 'a client state',
    ally: 'an ally',
    sphere: 'an outpost',
  };
  let mapFeatures = $state<MapFeature[]>([]);
  const kfYear = $derived(laneId ? keyframeFor(laneId, t) : null);
  $effect(() => {
    const l = laneId;
    const y = kfYear;
    if (!l || y === null) {
      mapFeatures = [];
      return;
    }
    loadKeyframe(l, y).then((fs) => {
      if (laneId === l && kfYear === y) mapFeatures = fs;
    });
  });
  const drawnAs = $derived.by(() => {
    if (!realm) return [];
    const seen = new Set<string>();
    return mapFeatures
      .filter((f) => f.realm === realm.id && f.of && f.status && STANDING[f.status])
      .filter((f) => !overlords.some((l) => l.others.includes(f.of!)))
      .filter((f) => !seen.has(`${f.status}|${f.of}`) && !!seen.add(`${f.status}|${f.of}`))
      .map((f) => ({ status: STANDING[f.status!]!, of: f.of! }));
  });
  const covered = $derived(relationsCovered(data.relationCovers, laneId, t));

  /** Battles and sieges of the last ten years in which the realm fought (matched by name). */
  const battles = $derived.by(() => {
    if (!realm) return [];
    const names = [realm.name, ...(realm.altNames ?? [])].map((n) => n.toLowerCase());
    return data.markers
      .filter((m) => (m.type === 'battle' || m.type === 'siege') && m.date && m.sides?.length)
      .filter((m) => {
        const y = toAstro(m.date!.year);
        return y <= t && t < y + 11;
      })
      .filter((m) => m.sides!.some((s) => names.some((n) => s.toLowerCase().includes(n))))
      .slice(0, 6);
  });

  const realmName = (id: string) => data.realmById.get(id)?.name ?? id;
  const readEntry = $derived(realm?.entry ?? lane?.overviewEntry);

  function sources(l: RelationLine): string {
    return l.relation.references
      .map((c) => {
        const r = data.references.get(c.ref);
        const who = r?.authors?.[0]?.split(' ').slice(-1)[0];
        return r
          ? `${who ? who + ', ' : ''}${r.title}${c.passage ? ` (${c.passage})` : ''}`
          : c.ref;
      })
      .join('; ');
  }
  /** Opening an entry from the window never moves the time. */
  const read = (id: string) => app.openEntry(id);
</script>

<Window
  {title}
  icon="map"
  bind:x={win.x}
  bind:y={win.y}
  width={400}
  {z}
  onclose={() => app.closeCountry(win.key)}
  onfocus={() => app.focusCountry(win.key)}
  label="Country window: {title}"
>
  <div class="country">
    <div class="head">
      <span class="swatch" style="background:{data.laneColor(laneId)}"></span>
      <div>
        <div class="kind">
          {realm
            ? (KIND[realm.kind] ?? realm.kind)
            : 'Territory'}{#if lane && lane.name !== title}<span class="dim">
              · {lane.name}
            </span>{/if}
        </div>
        <div class="when">In {formatYear(app.year)}</div>
      </div>
    </div>

    {#if realm}
      <p class="summary">{realm.summary}</p>
      {#if !exists}
        <p class="note">
          {realm.name} did not exist in {formatYear(app.year)} ({formatRange(
            realm.start,
            realm.end,
          )}).
        </p>
      {/if}
    {/if}

    {#each drawnAs as d (d.status + d.of)}
      <div class="standing">
        Drawn on the map of {formatYear(kfYear!)} as {d.status} of
        <button
          class="realm"
          onclick={(ev) => app.openCountry({ realm: d.of }, { x: ev.clientX, y: ev.clientY })}
        >
          {realmName(d.of)}
        </button>
      </div>
    {/each}

    {#if overlords.length}
      <div class="standing">
        {#each overlords as l (l.relation.id)}
          <div>
            Subject of {#each l.others as o, i (o)}{i ? ', ' : ''}<button
                class="realm"
                onclick={(ev) => app.openCountry({ realm: o }, { x: ev.clientX, y: ev.clientY })}
              >
                {realmName(o)}
              </button>{/each}
          </div>
        {/each}
      </div>
    {/if}

    <section>
      <h3>Leaders</h3>
      {#each rulers as r (r.entry ?? r.person ?? r.title)}
        <div>
          {#if r.person && data.personById.has(r.person)}
            <button
              class="link"
              onclick={(ev) => openPerson(r.person!, ev)}
              use:tip={{ kind: 'person', id: r.person }}
            >
              {r.title}
            </button>
          {:else if r.entry}
            <button
              class="link"
              onclick={() => read(r.entry!)}
              use:tip={{ kind: 'entry', id: r.entry }}
            >
              {r.title}
            </button>
          {:else}{r.title}{/if}
          {#if r.role}<span class="dim">, {r.role}</span>{/if}
          <span class="dim small">{formatRange(r.start, r.end)}</span>
        </div>
      {/each}
      {#each holders as g (g.name)}
        <div>
          <span class="dim">{g.name}:</span>
          {#each g.people as h, i (h.person.id)}{i ? ', ' : ''}<button
              class="link"
              onclick={(ev) => openPerson(h.person.id, ev)}
            >
              {personName(h.person)}
            </button>{/each}
        </div>
      {/each}
      {#if members.length}
        <div class="dim small">States: {members.map((m) => m.name).join(', ')}</div>
        {#each members as m (m.id)}
          {#each data.realmRulersAt(m, t) as r (r.entry ?? r.person ?? r.title)}
            <div class="sub">
              {m.name}:
              {#if r.person && data.personById.has(r.person)}
                <button class="link" onclick={(ev) => openPerson(r.person!, ev)}>{r.title}</button>
              {:else if r.entry}
                <button class="link" onclick={() => read(r.entry!)}>{r.title}</button>
              {:else}{r.title}{/if}
            </div>
          {/each}
        {/each}
      {/if}
      {#if !rulers.length && !holders.length && !members.some((m) => data.realmRulersAt(m, t).length)}
        <div class="dim">No ruler of {title} is known for {formatYear(app.year)}.</div>
      {/if}
      {#if capital}
        <div class="facts">
          Capital:
          {#if capital.location}
            <button
              class="link"
              onclick={() => app.requestFlyTo([capital.location!.lon, capital.location!.lat], 14)}
            >
              {capital.title}
            </button>
          {:else}{capital.title}{/if}
        </div>
      {/if}
      {#if period}
        <div class="facts">
          Period: <button
            class="link"
            onclick={() => read(period.id)}
            use:tip={{ kind: 'entry', id: period.id }}
          >
            {period.title}
          </button>
        </div>
      {/if}
    </section>

    {#if realm}
      <section>
        <h3>Relations</h3>
        {#each groups as g (g.group)}
          <div class="group">
            <div class="gname">{g.group}</div>
            {#each g.lines as l (l.relation.id)}
              <div class="rel" class:faded={!l.active}>
                <div>
                  {#each l.others as o, i (o)}{i ? ', ' : ''}<button
                      class="realm"
                      onclick={(ev) =>
                        app.openCountry({ realm: o }, { x: ev.clientX, y: ev.clientY })}
                    >
                      {realmName(o)}
                    </button>{/each}{#if l.with.length}<span class="dim">
                      {l.with.length ? ' · on the same side: ' : ''}{#each l.with as o, i (o)}{i
                          ? ', '
                          : ''}<button
                          class="realm"
                          onclick={(ev) =>
                            app.openCountry({ realm: o }, { x: ev.clientX, y: ev.clientY })}
                        >
                          {realmName(o)}
                        </button>{/each}
                    </span>{/if}
                  <span class="dim small">
                    {formatRange(l.relation.start, l.relation.end)}{l.active ? '' : ' · ended'}
                  </span>
                </div>
                <div
                  class="rtitle"
                  use:tip={{
                    kind: 'text',
                    title: l.relation.title,
                    body: `${l.relation.summary}\n\nConfidence: ${l.relation.confidence}. Sources: ${sources(l)}`,
                  }}
                >
                  {#if l.relation.entry}
                    <button class="link" onclick={() => read(l.relation.entry!)}>
                      {l.relation.title}
                    </button>
                  {:else}{l.relation.title}{/if}
                </div>
              </div>
            {/each}
          </div>
        {/each}
        {#if !groups.length}
          <div class="dim">
            {#if covered}No relations are recorded for {title} in {formatYear(
                app.year,
              )}.{:else}Relations for {lane?.name ?? title} in {formatYear(app.year)} are not written
              yet.{/if}
          </div>
        {:else if !covered}
          <div class="dim small">Relations for this period are not written in full yet.</div>
        {/if}
      </section>
    {:else}
      <section>
        <h3>Relations</h3>
        <div class="dim">
          This territory is not yet linked to a state, so its relations cannot be shown.
        </div>
      </section>
    {/if}

    {#if battles.length}
      <section>
        <h3>Recent battles</h3>
        {#each battles as m (m.id)}
          <div>
            <button
              class="link"
              onclick={() => (m.entry ? read(m.entry) : (app.markerCard = m.id))}
            >
              {m.title}
            </button>
            <span class="dim small">
              {formatYear(m.date!.year)}{m.outcome ? ` · ${m.outcome}` : ''}
            </span>
          </div>
        {/each}
      </section>
    {/if}

    {#if readEntry}
      <div class="foot">
        <button class="read" onclick={() => read(readEntry)}>
          Read about {realm?.entry ? title : (lane?.name ?? title)}
        </button>
      </div>
    {/if}
  </div>
</Window>

<style>
  .country {
    padding: 0.7rem 0.85rem 0.8rem;
    font-size: 0.9rem;
  }
  .head {
    display: flex;
    gap: 0.6rem;
    align-items: center;
  }
  .swatch {
    width: 14px;
    height: 34px;
    border-radius: 2px;
    border: 1px solid var(--frame-border);
    flex: none;
  }
  .kind {
    font-family: var(--font-display);
    font-size: 0.78rem;
    letter-spacing: 0.06em;
    color: var(--accent);
  }
  .when {
    font-size: 0.85rem;
  }
  .summary {
    margin: 0.5rem 0 0;
  }
  .note {
    margin: 0.4rem 0 0;
    color: var(--accent);
  }
  .standing {
    margin-top: 0.4rem;
    font-weight: 600;
  }
  section {
    margin-top: 0.7rem;
    padding-top: 0.5rem;
    border-top: 1px solid rgba(138, 109, 59, 0.35);
  }
  h3 {
    margin: 0 0 0.3rem;
    font-family: var(--font-display);
    font-size: 0.75rem;
    letter-spacing: 0.08em;
    color: var(--accent);
  }
  .group + .group {
    margin-top: 0.45rem;
  }
  .gname {
    font-size: 0.72rem;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-dim);
  }
  .rel {
    margin: 0.15rem 0 0.3rem;
  }
  .rel.faded {
    opacity: 0.6;
  }
  .rtitle {
    font-size: 0.84rem;
    cursor: help;
  }
  .sub {
    padding-left: 0.6rem;
    font-size: 0.85rem;
  }
  .facts {
    margin-top: 0.3rem;
  }
  .link,
  .realm,
  .read {
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    color: var(--link);
    cursor: pointer;
    text-align: left;
  }
  .realm {
    font-weight: 600;
  }
  .link:hover,
  .realm:hover,
  .read:hover {
    text-decoration: underline;
  }
  .foot {
    margin-top: 0.7rem;
    padding-top: 0.5rem;
    border-top: 1px solid rgba(138, 109, 59, 0.35);
  }
  .small {
    font-size: 0.78rem;
  }
  .dim {
    color: var(--text-dim);
  }
</style>
