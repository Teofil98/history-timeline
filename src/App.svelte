<script lang="ts">
  import { onMount } from 'svelte';
  import { app } from './state/app.svelte';
  import { data } from './data/store.svelte';
  import { nextChapter, prevChapter, stepEntry } from './state/nav.svelte';
  import { applyHash, useHashRouting } from './routing/hash.svelte';
  import { tooltips } from './ui/tooltip.svelte';
  import { tToU } from './timeline/scale';
  import { setView } from './timeline/view';
  import MapView from './map/MapView.svelte';
  import TopBar from './topbar/TopBar.svelte';
  import SpeedWidget from './topbar/SpeedWidget.svelte';
  import BottomStrip from './timeline/BottomStrip.svelte';
  import LanesDrawer from './timeline/LanesDrawer.svelte';
  import ReadingPanel from './panel/ReadingPanel.svelte';
  import Outliner from './outliner/Outliner.svelte';
  import CharacterWindow from './people/CharacterWindow.svelte';
  import PeopleBrowser from './people/PeopleBrowser.svelte';
  import OfficesView from './people/OfficesView.svelte';
  import CoverageView from './progress/CoverageView.svelte';
  import StoryEvent from './story/StoryEvent.svelte';
  import StoryBook from './story/StoryBook.svelte';
  import Search from './search/Search.svelte';
  import Filters from './filters/Filters.svelte';
  import MarkerCard from './map/MarkerCard.svelte';
  import CountryWin from './map/CountryWindow.svelte';
  import Help from './help/Help.svelte';
  import TooltipLayer from './ui/TooltipLayer.svelte';

  const initialHash = location.hash;

  onMount(() => {
    data.init().then(() => {
      if (!data.ready) return;
      if (initialHash.length > 1) applyHash(initialHash);
      else {
        app.setYear(-753);
        const overview = data.laneById.get('rome')?.overviewEntry;
        if (overview) app.openEntry(overview);
      }
      const u = tToU(app.t);
      setView(u - 500, u + 700);
      app.routeReady = true;
    });
  });

  useHashRouting();

  // Remember layout and preferences.
  $effect(() => {
    void [app.panelWidth, app.panelCollapsed, app.readingMode, app.drawerOpen, app.drawerHeight, app.outlinerOpen];
    void [app.collapsedGroups, app.hiddenLanes, app.laneOrder, app.peopleLanes, app.speed, app.pinnedPeople, app.pinnedEntries];
    void JSON.stringify(app.filters);
    const id = setTimeout(() => app.persist(), 300);
    return () => clearTimeout(id);
  });

  function typing(target: EventTarget | null): boolean {
    const el = target as HTMLElement | null;
    return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable);
  }

  function onKey(ev: KeyboardEvent) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') {
      ev.preventDefault();
      app.searchOpen = true;
      return;
    }
    if (ev.key === 'Escape') {
      if (app.closeTopmost()) ev.preventDefault();
      tooltips.clear();
      return;
    }
    if (ev.key === 'Shift') {
      tooltips.lockTop();
      return;
    }
    if (typing(ev.target) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if ((ev.target as HTMLElement | null)?.getAttribute?.('role') === 'slider') return;
    switch (ev.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        ev.preventDefault();
        const dir = ev.key === 'ArrowLeft' ? -1 : 1;
        if (ev.shiftKey) app.stepYears(dir * 10);
        else if (app.mode === 'story') (dir < 0 ? prevChapter : nextChapter)();
        else stepEntry(dir);
        break;
      }
      case ' ':
        ev.preventDefault();
        app.playing = !app.playing;
        break;
      case '+':
      case '=':
        app.speed = Math.min(5, app.speed + 1);
        break;
      case '-':
      case '_':
        app.speed = Math.max(1, app.speed - 1);
        break;
      case 'q':
      case 'Q':
        app.mapMode = 'political';
        break;
      case 'w':
      case 'W':
        app.mapMode = 'terrain';
        break;
      case 'e':
      case 'E':
        app.mapMode = 'story';
        break;
      case 'r':
      case 'R':
        app.mapMode = 'markers';
        break;
      case 't':
      case 'T':
        app.mapMode = 'people';
        break;
      case 'p':
      case 'P':
        app.peopleOpen = !app.peopleOpen;
        break;
      case 'o':
      case 'O':
        app.officesOpen = !app.officesOpen;
        break;
      case 'c':
      case 'C':
        app.coverageOpen = !app.coverageOpen;
        break;
      case 'b':
      case 'B':
        app.storyBookOpen = !app.storyBookOpen;
        break;
      case 'l':
      case 'L':
        app.drawerOpen = !app.drawerOpen;
        break;
      case '?':
        app.helpOpen = !app.helpOpen;
        break;
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<main class="shell">
  {#if data.error}
    <div class="message frame" role="alert">
      <h1 class="display">Could not load the content</h1>
      <p>{data.error}</p>
    </div>
  {:else if !data.ready}
    <div class="message frame"><p class="display">Loading…</p></div>
  {:else}
    <MapView />
    {#if app.readingMode && app.entryId && !app.panelCollapsed}
      <div class="dim" onclick={() => (app.readingMode = false)} role="presentation"></div>
    {/if}
    <ReadingPanel />
    <Outliner />
    <TopBar />
    <SpeedWidget />
    <LanesDrawer />
    <BottomStrip />
    {#each app.countries as w, i (w.key)}
      <CountryWin win={w} z={55 + i} />
    {/each}
    {#each app.windows as w, i (w.key)}
      <CharacterWindow win={w} z={60 + i} />
    {/each}
    <PeopleBrowser />
    <OfficesView />
    <CoverageView />
    <Filters />
    <MarkerCard />
    <StoryEvent />
    <StoryBook />
    <Search />
    <Help />
    <TooltipLayer />
  {/if}
</main>

<style>
  .shell {
    position: relative;
    width: 100%;
    height: 100%;
    min-width: 1280px;
  }
  .message {
    position: absolute;
    top: 40%;
    left: 50%;
    transform: translate(-50%, -50%);
    padding: 1rem 2rem;
    max-width: 640px;
  }
  .message h1 {
    font-size: 1.2rem;
    color: var(--accent);
  }
  .dim {
    position: absolute;
    inset: 0;
    background: rgba(8, 6, 4, 0.6);
    z-index: 22;
  }
</style>
