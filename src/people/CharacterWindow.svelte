<script lang="ts">
  import { safeHtml } from '../util/sanitize';
  import { app, type CharWindow } from '../state/app.svelte';
  import { data, personName } from '../data/store.svelte';
  import { openEntry, openPerson, showPersonOnMap, showPersonOnTimeline, startStory } from '../state/nav.svelte';
  import { ageAtDeath, formatRange, personDates } from '../util/format';
  import { formatYear } from '../util/years';
  import { tip, richLinks } from '../ui/tooltip.svelte';
  import Window from '../ui/Window.svelte';
  import Icon from '../ui/Icon.svelte';
  import Portrait from './Portrait.svelte';
  import WorksBlocks from '../panel/WorksBlocks.svelte';
  import type { PersonBody, Person } from '../data/types';

  interface Props {
    win: CharWindow;
    z: number;
  }
  let { win, z }: Props = $props();

  const p = $derived(data.personById.get(win.personId));
  let body = $state<PersonBody | null>(null);
  let showTree = $state(false);

  $effect(() => {
    const id = win.personId;
    body = null;
    data.personBody(id).then((b) => {
      if (win.personId === id) body = b;
    });
  });

  const entry = $derived(p?.entry ? data.entryById.get(p.entry) : undefined);
  const lane = $derived(p ? data.laneById.get(p.lane) : undefined);

  /** Offices grouped by office: "Consul 91, 98, 100 BC". */
  const officeLines = $derived.by(() => {
    if (!p?.offices) return [];
    const by = new Map<string, { lane: string; id: string; spans: string[] }>();
    for (const o of p.offices) {
      const key = `${o.lane}/${o.office}`;
      const g = by.get(key) ?? { lane: o.lane, id: o.office, spans: [] };
      const span = o.end && o.end !== o.start ? formatRange({ year: o.start, approx: o.approx }, { year: o.end }) : formatYear(o.start, { approx: o.approx });
      g.spans.push(span + (o.province ? ` (${o.province})` : '') + (o.suffect ? ' (suffect)' : ''));
      by.set(key, g);
    }
    return [...by.values()].map((g) => ({ ...g, name: data.offices.get(g.lane)?.find((x) => x.id === g.id)?.name ?? g.id }));
  });

  const mainTitle = $derived.by(() => {
    if (entry?.type === 'ruler' && lane) {
      const sub = entry.subtype ? entry.subtype[0]!.toUpperCase() + entry.subtype.slice(1) : 'Ruler';
      return `${sub} of ${lane.name}, ${formatRange(entry.start, entry.end)}`;
    }
    return null;
  });

  const family = $derived.by(() => {
    const f = p?.family;
    if (!f) return [];
    const out: { label: string; ids: string[] }[] = [];
    const add = (label: string, ids: (string | undefined)[]) => {
      const list = ids.filter((x): x is string => !!x && data.personById.has(x));
      if (list.length) out.push({ label, ids: list });
    };
    add('Parents', [f.father, f.mother]);
    add('Adoptive father', [f.adoptiveFather]);
    add(f.spouses && f.spouses.length > 1 ? 'Spouses' : 'Spouse', f.spouses ?? []);
    add('Children', f.children ?? []);
    add('Adopted', f.adoptedChildren ?? []);
    add('Siblings', f.siblings ?? []);
    // Reverse links: anyone listing this person as a parent counts as a child.
    if (!f.children?.length) {
      const kids = data.people.filter((x) => x.family?.father === p!.id || x.family?.mother === p!.id).map((x) => x.id);
      if (kids.length) out.push({ label: 'Children', ids: kids });
    }
    return out;
  });

  const appears = $derived(
    (p?.appearsIn ?? [])
      .map((id) => data.entryById.get(id))
      .filter((e): e is NonNullable<typeof e> => !!e),
  );
  const story = $derived(p ? data.storyByLane.get(p.lane) : undefined);
  const storyHasEntry = $derived(!!(story && entry && story.chapters.some((c) => c.entry === entry.id)));

  const summaryHtml = $derived.by(() => {
    if (!body) return null;
    if (p?.tier === 'C') return body.sections.map((s) => s.html).join('');
    const ov = body.sections.find((s) => s.title === 'Overview') ?? body.sections[0];
    return ov?.html ?? null;
  });

  function openFull() {
    if (!p) return;
    if (entry) openEntry(entry.id);
    else if (p.hasBody) app.openEntry(p.id);
  }

  // Family tree (two generations up and down).
  function treeOf(person: Person) {
    const get = (id?: string) => (id ? data.personById.get(id) : undefined);
    const parents = [get(person.family?.father), get(person.family?.mother), get(person.family?.adoptiveFather)].filter((x): x is Person => !!x);
    const grand = parents.flatMap((q) => [get(q.family?.father), get(q.family?.mother)]).filter((x): x is Person => !!x);
    const childIds = new Set([...(person.family?.children ?? []), ...(person.family?.adoptedChildren ?? [])]);
    for (const x of data.people) if (x.family?.father === person.id || x.family?.mother === person.id || x.family?.adoptiveFather === person.id) childIds.add(x.id);
    const kids = [...childIds].map(get).filter((x): x is Person => !!x);
    const grandkids = kids
      .flatMap((k) => k.family?.children ?? data.people.filter((x) => x.family?.father === k.id || x.family?.mother === k.id).map((x) => x.id))
      .map((id) => get(id))
      .filter((x): x is Person => !!x);
    const spouses = (person.family?.spouses ?? []).map(get).filter((x): x is Person => !!x);
    const siblings = (person.family?.siblings ?? []).map(get).filter((x): x is Person => !!x);
    return {
      above: [
        { label: 'Grandparents', list: grand },
        { label: 'Parents', list: parents },
      ],
      siblings,
      spouses,
      below: [
        { label: 'Children', list: kids },
        { label: 'Grandchildren', list: grandkids },
      ],
    };
  }
</script>

{#if p}
  <Window
    title={personName(p)}
    icon="people"
    bind:x={win.x}
    bind:y={win.y}
    width={showTree ? 640 : 430}
    {z}
    onclose={() => app.closeWindow(win.key)}
    onfocus={() => app.focusWindow(win.key)}
    label="Character window: {personName(p)}"
  >
    <div class="cw" use:richLinks={{ person: (id, ev) => openPerson(id, ev), entry: (id) => openEntry(id) }}>
      <div class="top">
        <Portrait person={p} size={128} caption />
        <div class="names">
          <div class="display big">{personName(p)}</div>
          {#if p.name !== personName(p)}<div class="full">{p.name}</div>{/if}
          {#if p.epithet}<div class="epithet">“{p.epithet}”</div>{/if}
          {#if p.altNames?.length}<div class="dim small">Also: {p.altNames.join(', ')}</div>{/if}
          <div class="facts">
            <div>{personDates(p)}{#if ageAtDeath(p)}<span class="dim"> · died aged {ageAtDeath(p)}</span>{/if}</div>
            {#if p.places?.born}
              <div>
                Born:
                {#if p.places.bornAt}<button class="placelink" onclick={() => app.requestFlyTo(p.places!.bornAt!, 14)}>{p.places.born}</button>{:else}{p.places.born}{/if}
              </div>
            {/if}
            {#if p.places?.died}
              <div>
                Died:
                {#if p.places.diedAt}<button class="placelink" onclick={() => app.requestFlyTo(p.places!.diedAt!, 14)}>{p.places.died}</button>{:else}{p.places.died}{/if}
              </div>
            {/if}
            {#if lane}<div class="dim">{lane.name}</div>{/if}
          </div>
          <div class="tierline">
            <span class="tier" use:tip={{ kind: 'text', title: `Tier ${p.tier}`, body: { A: 'Full entry', B: 'Person entry', C: 'Person card', D: 'Index record (structured data)' }[p.tier] }}>Tier {p.tier}</span>
            {#if p.confidence === 'legendary'}<span class="legend">Legendary</span>{/if}
            {#if p.confidence === 'unverified'}<span class="legend">Unverified record</span>{/if}
          </div>
        </div>
      </div>

      {#if mainTitle || officeLines.length}
        <section>
          <h3>Titles and offices</h3>
          {#if mainTitle}<div class="title">{mainTitle}</div>{/if}
          {#each officeLines as o (o.lane + o.id)}
            <div>
              <span class="office" use:tip={{ kind: 'office', lane: o.lane, id: o.id }}>{o.name}</span>
              <span class="dim">{o.spans.join('; ')}</span>
            </div>
          {/each}
        </section>
      {/if}

      {#if p.roles.length || p.deeds?.length}
        <section>
          <h3>Traits</h3>
          <div class="traits">
            {#each p.roles as r (r)}
              <button type="button" class="trait" use:tip={{ kind: 'role', id: r }} aria-label={data.roleById.get(r)?.label ?? r}>
                <Icon role={r} size={22} />
              </button>
            {/each}
            {#each p.deeds ?? [] as d (d.label)}
              {#if d.entry}
                <button class="deed" use:tip={{ kind: 'entry', id: d.entry }} onclick={() => openEntry(d.entry!)}>{d.label}</button>
              {:else}
                <span class="deed">{d.label}</span>
              {/if}
            {/each}
          </div>
        </section>
      {/if}

      {#if family.length}
        <section>
          <h3>
            Family
            <button class="treebtn" onclick={() => (showTree = !showTree)}><Icon name="family" size={13} /> {showTree ? 'Hide' : 'Show'} family tree</button>
          </h3>
          {#if showTree}
            {@const tr = treeOf(p)}
            <div class="tree">
              {#each tr.above as g (g.label)}
                {#if g.list.length}
                  <div class="gen"><span class="genlabel">{g.label}</span>{#each g.list as q (q.id)}<button class="node" onclick={(ev) => openPerson(q.id, ev)} use:tip={{ kind: 'person', id: q.id }}><Portrait person={q} size={36} /><span>{personName(q)}</span></button>{/each}</div>
                {/if}
              {/each}
              <div class="gen self">
                {#each tr.siblings as q (q.id)}<button class="node sib" onclick={(ev) => openPerson(q.id, ev)}><Portrait person={q} size={30} /><span>{personName(q)}</span></button>{/each}
                <div class="node me"><Portrait person={p} size={44} /><span>{personName(p)}</span></div>
                {#each tr.spouses as q (q.id)}<button class="node sp" onclick={(ev) => openPerson(q.id, ev)} use:tip={{ kind: 'person', id: q.id }}><Portrait person={q} size={36} /><span>⚭ {personName(q)}</span></button>{/each}
              </div>
              {#each tr.below as g (g.label)}
                {#if g.list.length}
                  <div class="gen"><span class="genlabel">{g.label}</span>{#each g.list as q (q.id)}<button class="node" onclick={(ev) => openPerson(q.id, ev)} use:tip={{ kind: 'person', id: q.id }}><Portrait person={q} size={36} /><span>{personName(q)}</span></button>{/each}</div>
                {/if}
              {/each}
            </div>
          {:else}
            {#each family as f (f.label)}
              <div class="famrow">
                <span class="dim small famlabel">{f.label}</span>
                {#each f.ids as id (id)}
                  {@const q = data.personById.get(id)!}
                  <button class="mini" onclick={(ev) => openPerson(id, ev)} use:tip={{ kind: 'person', id }}>
                    <Portrait person={q} size={30} />
                    <span>{personName(q)}</span>
                  </button>
                {/each}
              </div>
            {/each}
          {/if}
        </section>
      {/if}

      {#if p.relations?.length}
        <section>
          <h3>Relations</h3>
          {#each p.relations as r (r.person + r.type)}
            {@const q = data.personById.get(r.person)}
            {#if q}
              <div class="rel">
                <button class="mini" onclick={(ev) => openPerson(q.id, ev)} use:tip={{ kind: 'person', id: q.id }}>
                  <Portrait person={q} size={30} />
                </button>
                <div>
                  <span class="reltype rel-{r.type}">{r.type}</span>: <b>{personName(q)}</b>
                  {#if r.note}<div class="dim small">{r.note}</div>{/if}
                </div>
              </div>
            {/if}
          {/each}
        </section>
      {/if}

      {#if summaryHtml || p.summary || entry?.summary}
        <section>
          <h3>Summary</h3>
          <div class="summary">
            {#if summaryHtml}
              <!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized by safeHtml (DOMPurify) -->
              {@html safeHtml(summaryHtml)}
            {:else}<p>{p.summary ?? entry?.summary}</p>{/if}
          </div>
        </section>
      {/if}

      {#if appears.length}
        <section>
          <h3>Appears in</h3>
          <div class="appears">
            {#each appears as e (e.id)}
              <button class="entrylink" use:tip={{ kind: 'entry', id: e.id }} onclick={() => openEntry(e.id)}>{e.title}</button>
            {/each}
          </div>
        </section>
      {/if}

      {#if body && (body.references.length || body.fiction.length)}
        <section>
          <WorksBlocks references={body.references} fiction={body.fiction} compact />
        </section>
      {/if}

      <div class="actions">
        {#if entry || p.hasBody}<button onclick={openFull}><Icon name="story" size={14} /> Open full entry</button>{/if}
        <button onclick={() => showPersonOnTimeline(p.id)}><Icon name="timeline" size={14} /> Show on timeline</button>
        <button onclick={() => showPersonOnMap(p.id)}><Icon name="map" size={14} /> Show on map</button>
        {#if storyHasEntry && story}<button onclick={() => startStory(story.id, { entry: entry?.id })}><Icon name="play" size={12} /> Follow their story</button>{/if}
        <button class:on={app.pinnedPeople.includes(p.id)} onclick={() => app.togglePinPerson(p.id)}><Icon name="pin" size={14} /> {app.pinnedPeople.includes(p.id) ? 'Unpin' : 'Pin'}</button>
      </div>
    </div>
  </Window>
{/if}

<style>
  .cw {
    padding: 0.7rem 0.85rem 0.8rem;
    font-size: 0.93rem;
  }
  .top {
    display: flex;
    gap: 0.8rem;
  }
  .names {
    flex: 1;
    min-width: 0;
  }
  .big {
    font-size: 1.3rem;
    color: #f1e5c8;
    line-height: 1.2;
  }
  .full {
    font-style: italic;
  }
  .epithet {
    color: var(--accent);
  }
  .facts {
    margin-top: 0.35rem;
    font-size: 0.88rem;
  }
  .placelink,
  .entrylink {
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    color: var(--link);
    cursor: pointer;
    text-align: left;
  }
  .placelink:hover,
  .entrylink:hover {
    text-decoration: underline;
  }
  .tierline {
    margin-top: 0.3rem;
    display: flex;
    gap: 0.3rem;
  }
  .tier,
  .legend {
    font-size: 0.7rem;
    padding: 0 0.35rem;
    border: 1px solid var(--frame-border);
    border-radius: 2px;
    color: var(--text-dim);
    cursor: help;
  }
  .legend {
    border-color: #a78bd0;
    color: #c8b2ec;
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
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .title {
    font-weight: 600;
  }
  .office {
    border-bottom: 1px dotted var(--text-dim);
    cursor: help;
    margin-right: 0.3rem;
  }
  .traits {
    display: flex;
    flex-wrap: wrap;
    gap: 0.3rem;
    align-items: center;
  }
  .trait {
    width: 34px;
    height: 34px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle at 40% 35%, #4b3c22, #1d160d);
    border: 1px solid #8a6d3b;
    border-radius: 4px;
    color: #f0d892;
    cursor: help;
  }
  .deed {
    background: rgba(201, 166, 90, 0.15);
    border: 1px solid var(--frame-border);
    color: var(--text);
    font: inherit;
    font-size: 0.8rem;
    padding: 0.1rem 0.45rem;
    border-radius: 2px;
    cursor: pointer;
  }
  .treebtn {
    background: none;
    border: 1px solid var(--frame-border);
    color: var(--text-dim);
    font-family: var(--font-body);
    font-size: 0.75rem;
    letter-spacing: 0;
    padding: 0 0.4rem;
    cursor: pointer;
  }
  .famrow {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.3rem;
    margin: 0.2rem 0;
  }
  .famlabel {
    width: 6rem;
  }
  .mini {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    background: none;
    border: 1px solid rgba(138, 109, 59, 0.4);
    border-radius: 2px;
    color: var(--text);
    font: inherit;
    font-size: 0.85rem;
    padding: 1px 6px 1px 1px;
    cursor: pointer;
  }
  .mini :global(.inner),
  .node :global(.inner) {
    padding: 2px;
  }
  .rel {
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    margin: 0.3rem 0;
  }
  .reltype {
    text-transform: capitalize;
    color: var(--text-dim);
  }
  .rel-enemy,
  .rel-rival {
    color: #e88b7a;
  }
  .rel-ally,
  .rel-friend {
    color: #9fd3a7;
  }
  .summary :global(p) {
    margin: 0 0 0.5rem;
  }
  .summary :global(a) {
    color: var(--link);
  }
  .appears {
    display: flex;
    flex-wrap: wrap;
    gap: 0.2rem 0.7rem;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    margin-top: 0.9rem;
  }
  .actions button {
    display: flex;
    align-items: center;
    gap: 0.3rem;
    background: linear-gradient(180deg, rgba(201, 166, 90, 0.25), rgba(120, 90, 40, 0.2));
    border: 1px solid var(--frame-border);
    color: var(--text);
    font: inherit;
    font-size: 0.82rem;
    padding: 0.15rem 0.55rem;
    border-radius: 2px;
    cursor: pointer;
  }
  .actions button:hover,
  .actions button.on {
    border-color: var(--frame-border-light);
  }
  .tree {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    align-items: center;
  }
  .gen {
    display: flex;
    gap: 0.4rem;
    flex-wrap: wrap;
    justify-content: center;
    align-items: center;
    position: relative;
  }
  .genlabel {
    font-size: 0.65rem;
    text-transform: uppercase;
    color: var(--text-dim);
    width: 100%;
    text-align: center;
  }
  .node {
    display: flex;
    flex-direction: column;
    align-items: center;
    background: none;
    border: 1px solid rgba(138, 109, 59, 0.35);
    color: var(--text);
    font: inherit;
    font-size: 0.75rem;
    padding: 3px;
    max-width: 96px;
    cursor: pointer;
    text-align: center;
  }
  .node.me {
    border-color: var(--frame-border-light);
    cursor: default;
  }
  .dim {
    color: var(--text-dim);
  }
  .small {
    font-size: 0.8rem;
  }
</style>
