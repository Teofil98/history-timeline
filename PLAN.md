# PLAN.md — Interactive World History Timeline

> **For the agent reading this:** This file is the complete brief for the project. Everything here was agreed with the project owner in a scoping conversation on 2026-12-12. Read it fully before writing any code. The owner's standing instruction is: **"Ask me whenever you are unsure about the scope."** When this plan does not answer a question about scope, content depth, or a design choice that is costly to reverse, stop and ask the owner. Do not guess on those. You may decide small implementation details yourself. List them in `DECISIONS.md`.

---

## 0. Table of contents

1. Vision and goals
2. Decisions already made (do not re-ask these)
3. Delivery and repository setup
4. Tech stack (recommended)
5. Repository structure
6. User interface specification
7. The map: borders, keyframes and markers
8. Story mode and how stories connect
9. Themed threads (scoped now, built later; data must support them from day one)
10. Data model and schemas
11. Content specification: writing the history
12. References and Fiction specification (books, documentaries, videos; novels, movies/TV, video games)
13. Stage 1 content inventory: Rome (753 BC – AD 476)
14. Stage 1 content inventory: World frame (prehistory – today)
15. Milestones, drops and acceptance criteria
16. Quality, verification and testing
17. Licensing and attribution
18. Working agreements for the agent
19. Open questions to raise with the owner
20. People layer: making every historical name reachable
21. Appendix: seed lists for Rome — references and fiction (each item must be verified before use)

---

## 1. Vision and goals

The owner wants an **interactive timeline of the history of the human race** that they can **read in detail**. Rome is the benchmark for depth: the owner wants to read about **each king and emperor in detail, the wars, the economic policies under each ruler, and so on**. The timeline must eventually cover **the whole world, from prehistory to today**.

The finished product has three linked parts:

1. **A year control and a timeline with lanes.** The year can be changed freely. Each civilization has its own lane, so you can see who existed at the same time.
2. **A world map.** It shows civilizations **growing and shrinking** as the year changes, with **markers** for battles, sieges, cities, campaign routes and monuments.
3. **A way to follow a story through history** (Story mode). For example, you can follow Rome chapter by chapter from Romulus to Romulus Augustulus. Each story connects to related stories (successors, crossovers, "meanwhile elsewhere").

Every entry has a **detailed reading panel** with two separate lists of real works:

**References** (non-fiction, for learning the history):
- **Books:** ancient primary sources, modern scholarly works, popular narrative history.
- **Documentaries:** TV and film documentaries and documentary series.
- **Videos:** lecture series, educational YouTube channels and videos, and podcasts.

**Fiction** (its own category, shown next to References and visually separate from it):
- **Historical novels** set in the period.
- **Movies and dramatized TV series** set in the period.
- **Video games** set in the period, shown as trivia.

---

## 2. Decisions already made (do not re-ask these)

| Topic | Decision |
|---|---|
| First stage scope | **World frame + Rome in full depth.** All major civilizations as lanes with key rulers. Rome is fully detailed. |
| Depth per ruler/period | **Encyclopedic.** Several sections per ruler: rise to power, wars, economy and taxation, building, law, religion, death, legacy. Reigns that were genuinely short (for example, during the Crisis of the Third Century) naturally get shorter entries, but keep the same structure. |
| Eventual time span | **Prehistory to today.** |
| Format | **Interactive timeline** with a reading panel, **plus real works** attached to entries (originally books; expanded, see below), so the material shows up in the timeline next to the compiled text. |
| End of detailed Rome section | **AD 476** (deposition of Romulus Augustulus). Byzantium is its own lane: brief entries now, to be deepened in a later stage. Eastern emperors from 395 to 476 belong in the Byzantium lane and are cross-linked from Rome. |
| Two separate categories of works | **References** (non-fiction) and **Fiction** are **separate categories, shown side by side** in the reading panel. They are never mixed in one list. |
| References: kinds | **Books:** ancient primary sources, modern scholarly histories, popular narrative history. **Documentaries:** TV/film documentaries and documentary series; docudramas (dramatized documentaries) are allowed but labeled "Docudrama". **Videos:** lecture series, educational YouTube videos/channels, podcasts. |
| Fiction: kinds | **Historical novels**, **movies**, **dramatized TV series** and **video games** (games are presented as trivia). Everything in Fiction is clearly marked as fiction. |
| No pornographic fiction | **Exclude pornographic content** (owner's clarification): pornography, erotica, and works rated adults-only *for sexual content* (e.g. ESRB AO, X-rated films). Mainstream mature works are **fine**, including those with sex scenes or strong violence (e.g. HBO's *Rome*, Starz's *Spartacus*, *Kingdom Come: Deliverance*). See 12.2. |
| Interface style | **Resemble Paradox grand strategy games** (Crusader Kings III, Europa Universalis IV, Imperator: Rome…): a full-screen painted map, framed floating panels, a **play/speed widget in the top right** plus an **always-visible draggable timeline along the bottom**, map modes, nested tooltips, an outliner, event-style pop-ups. Inspired by, never copied. See 6.0. |
| Character window | **Every person opens a pop-up character window** (like CK3) with their **picture where available**, plus titles, offices, roles as traits, family, relations and a summary. See 6.8 and 7.6. |
| Language | **English only** for all books, documentaries, videos, films and series (English originals, or published English translations/subtitled releases for non-English novels and films). |
| World frame detail | **Key rulers too.** Each civilization lane lists its most important rulers with short entries, plus major eras and turning points. |
| End goal: full detail everywhere | The world frame is **a starting point, not the final depth**. The end goal is **every civilization in full Rome-level detail**, filled in over time. Anything not yet at full depth must be **clearly marked as incomplete** in the data and the UI (see 11.4). |
| Repository license | **GPL-3.0** for the whole project (owner's decision, 2026-12-12). This allows importing historical-basemaps directly. |
| Owner's OS | **Windows and Linux.** `npm start` and any launcher scripts must work on both. |
| Tech stack | **Approved as recommended** in Section 4 (Vite + TypeScript + D3, etc.). |
| Prehistory dates | **BC throughout**, e.g. "c. 300,000 BC", "c. 10,000 BC". No "years ago" format. |
| People data imports | **No bulk import for now.** Office lists (e.g. consuls) grow by hand and are marked as incomplete. Revisit later. |
| Prose for lower tiers | **Every person gets some prose where information exists**, including Tier D records (a 1–3 sentence summary). |
| Map | **Yes.** World map with civilization territories that change with the year. |
| Map markers | **Yes.** Battles, sieges, cities and capitals, campaign routes, monuments and works. |
| Connecting stories | **Yes, wherever possible.** Successors, crossovers, and a "meanwhile elsewhere" strip. |
| Themed threads | **Later**, but **scoped now** (Section 9). Tags must be in the data from day one. |
| People | **Every historical name should be reachable**: not only kings and rulers, but important figures, generals, senators, local lords, governors, client kings, writers and so on. Use **layered complexity** so the timeline is not overwhelmed (Section 20). |
| Platform | **PC/desktop only.** No mobile layout is needed. Design for screens 1280 px wide and up; 1440–1920 px is typical. |
| Delivery | **A local project in the owner's git repository**, built by a local Claude agent and pushed by the owner. This replaces the earlier idea of a hosted claude.ai page. |
| Hosting | **Local only.** It runs on the owner's PC via a local server (`npm start`). **No GitHub Pages**, no public hosting. JavaScript/Node is allowed locally where useful, e.g. a local server, a local database or local search (Section 3). |

---

## 3. Delivery and repository setup

- **The site runs locally on the owner's PC. No GitHub Pages and no public hosting** (owner's decision). The git repository is for the source code and content only.
- Start it with one command, e.g. `npm start`. This builds the content (if needed) and starts a **local server** on `http://localhost:<port>`, then opens the browser. A local server is needed because the app loads its JSON/GeoJSON data with `fetch`, which doesn't work from `file://`.
- **JavaScript/Node on the local side is allowed** where it helps (owner's words: "feel free to include javascript as well if needed"). Default: a static frontend served by a small local Node server (Vite's dev server while developing; `vite preview` or a tiny Node/Express static server for everyday reading). Add a **local Node backend** only where it really earns its place, for example:
  - a local **SQLite** database (via `better-sqlite3`) and API for the people layer if Tier D records grow into the tens of thousands (Section 20), so the browser doesn't load everything at once;
  - server-side full-text search across all entries, people and references;
  - a small local editing/preview helper for content.
  Log any backend you add in `DECISIONS.md`. The app must still be one `npm start` away.
- Everything works **offline** once dependencies are installed: no CDN at runtime. Bundle fonts and libraries locally. External links (books, documentaries, videos) open in the normal browser, and YouTube embeds naturally need internet.
- All history content lives **in the repository as text files**, so the owner can read diffs, review content in pull requests and edit by hand.
- Work in small, reviewable commits. Do not push yourself; the owner pushes. If the owner later asks you to push, follow their instructions.
- Include a `README.md` that covers: what the project is, how to run it locally, how to add content, how to validate content, and how to start it (`npm start`).

---

## 4. Tech stack (recommended)

**Approved by the owner (2026-12-12).** Do not switch any part of it without asking.

- **Build:** Vite + TypeScript (JavaScript is fine too; the owner explicitly allows it).
- **Local server:** Vite dev server for development; for everyday reading, `vite preview` or a small Node/Express server that serves `dist/`. Add an optional local API (Express + `better-sqlite3`) only if the people layer or search needs it (Section 3).
- **Start command:** `npm start` = build content if changed → start the local server → open the browser.
- **UI:** Either vanilla TypeScript with small modules, or a light framework (Svelte or Preact). Pick one, record it in `DECISIONS.md`, and keep it consistent.
- **Map:** `d3-geo` (projection, for example `geoNaturalEarth1` or `geoEqualEarth` for the world view, with zoom to regions) + `d3-zoom`, drawn on **Canvas** (or WebGL via PixiJS if performance needs it) for the painted Paradox look: a local relief raster base, semi-transparent political fills, borders, and curved territory labels (7.1). No online tile servers; all map assets are local files.
- **UI windows:** a small in-house window manager (draggable, stackable, dockable panels) and a tooltip system with nested/lockable tooltips (6.0). Keep it dependency-light.
- **Timeline lanes:** custom rendering (SVG or Canvas) driven by `d3-scale`. Use a **piecewise scale** so prehistory is compressed (see 6.3).
- **Search:** `Fuse.js` (fuzzy search across titles, alternative names, tags and people).
- **Markdown rendering:** `markdown-it` or `marked`, with sanitization (DOMPurify).
- **Content pipeline:** Markdown files with YAML frontmatter, compiled at build time by a Node script into JSON bundles. Use `gray-matter` + `ajv` for JSON Schema validation.
- **Geodata tooling (dev only):** `mapshaper` (simplify, clip and convert GeoJSON/TopoJSON) and `topojson-client` at runtime.
- **Testing:** Vitest (unit), Playwright (a few end-to-end smoke tests and screenshots).
- **Lint/format:** ESLint + Prettier.

---

## 5. Repository structure

```
/
├─ PLAN.md                  ← this file
├─ DECISIONS.md             ← log of implementation decisions made by the agent
├─ README.md
├─ CONTENT_GUIDE.md         ← short guide for writing entries (derived from Sections 11–12)
├─ package.json
├─ vite.config.ts
├─ src/
│  ├─ main.ts
│  ├─ state/               ← app state: current year, selected entry, mode, story position, filters
│  ├─ timeline/            ← lanes, scrubber, zoom, piecewise time scale
│  ├─ map/                 ← projection, borders, keyframes, markers, routes, fly-to
│  ├─ panel/               ← reading panel, sections, references, fiction, links, meanwhile strip
│  ├─ story/               ← story mode, chapters, successors, crossovers
│  ├─ search/
│  ├─ routing/             ← URL hash routing (deep links)
│  ├─ util/years.ts        ← year arithmetic and formatting (BC/AD, no year 0)
│  └─ styles/
├─ content/
│  ├─ lanes.yaml           ← lane definitions (id, name, region group, color, order, start/end)
│  ├─ tags.yaml            ← controlled tag vocabulary (Section 9)
│  ├─ roles.yaml           ← controlled role/office vocabulary for people (Section 20)
│  ├─ people/              ← persons by lane: Tier A/B/C as Markdown, Tier D as YAML index files (Section 20)
│  ├─ offices/             ← office definitions and lists of office-holders (e.g. Roman consuls), referencing people ids
│  ├─ references/          ← non-fiction catalog: books/, documentaries/, videos/ (YAML)
│  ├─ fiction/             ← fiction catalog: novels/, films/ (movies + TV series), games/ (YAML)
│  ├─ entries/
│  │  ├─ rome/             ← one Markdown file per entry (kings, emperors, wars, battles, eras…)
│  │  ├─ greece/
│  │  ├─ china/
│  │  └─ …
│  ├─ stories/             ← story definitions (ordered chapters), e.g. rome.yaml
│  ├─ threads/             ← (later) themed threads
│  └─ markers/             ← battles, sieges, cities, monuments, routes (YAML/GeoJSON)
├─ geo/
│  ├─ base/                ← Natural Earth land/coastlines (public domain), simplified
│  ├─ historical-basemaps/ ← snapshot borders (third-party, see licensing), simplified
│  ├─ relief/              ← local shaded-relief/terrain raster for the painted base map (public domain, e.g. Natural Earth)
│  └─ keyframes/
│     └─ rome/             ← hand-made territory keyframes for Rome, one GeoJSON per year
├─ assets/
│  ├─ portraits/           ← downloaded, resized portrait images (WebP, ~256 and ~512 px), one per person; credits in content/people
│  ├─ silhouettes/         ← original stylized fallback silhouettes by culture/period/gender/role (SVG)
│  ├─ icons/               ← original role/trait, marker and UI icons (SVG)
│  ├─ frames/              ← original window frame and portrait frame art (SVG/PNG)
│  └─ fonts/               ← bundled open-licensed fonts
├─ scripts/
│  ├─ build-content.ts     ← compile content/ → public/data/*.json, validate against schemas
│  ├─ validate.ts          ← schema + referential integrity checks (all ids resolve, etc.)
│  ├─ prepare-geo.ts       ← simplify/convert geodata with mapshaper
│  ├─ check-references.ts  ← reports entries missing required reference/fiction coverage
│  └─ check-people.ts      ← reports likely unlinked person names in entry text (Section 20.5)
├─ schemas/                ← JSON Schemas for entries, references, fiction, lanes, markers, stories, threads
├─ public/
│  └─ data/                ← build output (gitignored; generated by `npm start`/`npm run build`)
└─ tests/
```

---

## 6. User interface specification

### 6.0 Visual direction: Paradox-style grand strategy interface

The owner wants the interface to **resemble Paradox Interactive's grand strategy games** (*Crusader Kings III*, *Europa Universalis IV*, *Imperator: Rome*, *Victoria 3*, *Hearts of Iron IV*). This means:

- **The map is the stage.** A full-screen world map fills the window. Everything else floats over it as **framed panels** that open, close and can be dragged; it is not a fixed web-page grid.
- **Painted map look.** Use a terrain/relief base layer, with **political colors laid over it semi-transparently** and crisp border lines. **Civilization names are drawn as large, curved, spaced-out labels across their territory** that scale with zoom, the signature Paradox map look. When zoomed in, show cities, markers and province names.
- **Map modes** (a row of mode buttons in a corner, like Paradox map modes): *Political* (default) · *Terrain* (no political overlay) · *Story* (only the followed civilization, everything else greyed) · *Markers* (battles, sieges, routes emphasized) · *People* (provinces with known governors highlighted) · later *Thread* layers (trade routes, religions, plagues). Hotkeys for the modes (e.g. Q/W/E/R/T).
- **Play/speed widget in the top-right corner**, like the Paradox date box: **play/pause** and **speed controls (speeds 1–5)**, with the current date shown alongside for reference. It does **only** play and speed; moving through time by hand happens on the bottom timeline (owner's decision).
- **Bottom timeline (always visible, draggable)** — owner's decision: a timeline strip runs along the bottom edge at all times. **Drag the handle** to scrub through time, and **drag the timeline itself** to pan (mouse wheel zooms). The civilization lanes sit in a drawer above the strip that can be expanded or collapsed, but the strip with the scrubber never disappears.
- **Framed windows:** ornate but readable frames (e.g. dark wood/bronze, or stone and parchment, with subtle trim), title bars with an icon and a close button, and section dividers. Panels are **semi-opaque** over the map.
- **Nested tooltips** (a Paradox signature): hovering any underlined term, name, office or icon shows a tooltip. Holding the cursor still (or pressing a modifier) **locks** it, so you can hover terms inside the tooltip and open a nested one. Use it for people, offices, places, tags, Latin terms (*cursus honorum*, *ager publicus*) and books.
- **Outliner** on the right edge (collapsible): the followed story with the current chapter, **pinned characters**, pinned entries, and active filters. Like the Paradox outliner, every row is clickable.
- **Event-style chapter windows** in Story mode: each chapter opens like a Paradox **event pop-up**, with a header illustration (a map snippet or a period image, where licensed), the chapter title, a short teaser, and buttons such as *"Read the full chapter"*, *"Continue to the next chapter"*, *"Switch to Carthage's story"*. The full text then opens in the reading panel.
- **Ledger-style tables** for list views (People browser, Offices view, lists of rulers), like the EU4 ledger: sortable columns, filters, and a small portrait/icon per row.
- **Readability still comes first.** Long-form reading happens in the reading panel, which uses a clean, high-contrast text area inside the ornate frame: body text 16–18 px, ~70 characters per line, generous spacing. Decoration lives in frames and headers, never behind body text.
- **Typography:** a display face with classical/engraved character for titles and map labels (e.g. Cinzel, Trajan-like capitals) and a highly readable serif for body text (e.g. EB Garamond, Crimson Pro, Source Serif). Use open-licensed fonts only, bundled locally.
- **Theme:** one rich dark theme as the default, in the Paradox style. A lighter parchment theme is optional.
- **Inspired by, never copied:** do not use any Paradox assets (UI graphics, icons, fonts, portraits, sounds or logos), and do not imitate their trade dress closely enough to be confused with an actual Paradox product. All art and icons must be original, or open-licensed with attribution.

### 6.1 Overall layout (desktop)

```
┌────────────────────────────────────────────────────────────────────────────────┐
│[≡] [Explore|Story] Follow: Rome ▾  [People] [Offices] [Filters] [Search]│▶/⏸   │ │
│                                        (play/speed widget, top right) →│1 2 3 4 5│
│┌───────────────────┐                                               └──────┘ │
││ READING PANEL     │                 F U L L - S C R E E N   M A P   ┌──────┐│
││ (framed, left,    │        R O M A N   E M P I R E                    │OUTLI-││
││  resizable)       │      (curved territory labels, relief base,      │NER   ││
││ Trajan · 98–117   │       markers, routes, cities)                   │Story:││
││ Overview|Wars|…   │                                                  │Rome  ││
││ body text…        │        ┌───────────────────┐                     │Ch. 42││
││ People in entry   │        │ CHARACTER WINDOW  │  (floating,          │Pinned││
││ References│Fiction│        │ portrait · name   │   draggable; several │chars ││
││ Links · Meanwhile │        │ titles · traits…  │   can be open)       │…     ││
│└───────────────────┘        └───────────────────┘                     └──────┘│
│                                                   [map modes: P T S M Pe]    │
├────────────────────────────────────────────────────────────────────────────────┤
│ LANES DRAWER (expand/collapse; drag its top edge to resize):                   │
│ Rome     ▒▒Kings▒▒ ▒▒▒▒▒Republic▒▒▒▒▒ ▒▒▒▒▒▒Empire▒▒▒▒▒▒   [+ People row]       │
│ Persia        ▒▒▒▒▒▒     ▒▒▒▒▒▒▒▒▒                                              │
│ China    ▒▒▒▒▒▒▒▒▒       ▒▒▒▒▒▒▒▒▒▒▒▒       + more lanes (grouped, collapsible)  │
├────────────────────────────────────────────────────────────────────────────────┤
│ BOTTOM TIMELINE (always visible): [AD 117]  ━━━━━━━━━━━━━●━━━━━━━━━━━━━━━━━━━━  │
│   drag the handle to scrub · drag the strip to pan · wheel to zoom · ◂ ▸ step  │
└────────────────────────────────────────────────────────────────────────────────┘
```

- The **map** is always behind everything, full-window.
- The **reading panel** docks to the left (resizable; can be collapsed to a tab, or widened into a "reading mode" that dims the map).
- The **bottom timeline strip** is always visible and draggable (handle = scrub, strip = pan, wheel = zoom). Above it, the **lanes drawer** expands and collapses and can be resized; collapsing it leaves only the strip.
- The **play/speed widget** sits in the top-right corner (play/pause and speeds 1–5 only).
- The **outliner** docks to the right (collapsible).
- **Character windows** (6.8) and other pop-ups float and can be dragged; `Esc` closes the top one.
- Remember panel sizes, positions and open/closed state in `localStorage`.
- Minimum supported width: 1280 px. No mobile layout.

### 6.2 Year control

- **Bottom timeline strip (always visible):** drag the handle to change the year, drag the strip to pan the visible time range, and use the mouse wheel to zoom (from all of history down to a decade). Clicking anywhere on the strip jumps to that year. The current year is shown prominently on the strip, for example "AD 117" or "44 BC". Small ticks mark major events, and the strip uses the same piecewise scale as the lanes (6.3).
- **Type a year:** click the year label on the bottom strip to type one. Accept "117", "AD 117", "44 BC", "-44", "c. 3000 BC", "10,000 BC". Show a parse error inline if the input is invalid.
- **Play/speed widget (top right):** this does **only** play/pause and speed changes, with **speeds 1–5**. Suggested mapping: 1 = 1 year/s, 2 = 5, 3 = 20, 4 = 50, 5 = 200 years/s; tune this and log it. Space toggles pause; `+`/`−` change speed. Playing slows to speed 1 automatically when it enters a zoomed-in decade view.
- **Step buttons:** ±1 year, ±10 years, ±100 years, and "jump to previous/next event in the selected lane".
- Every view stays **in sync with the year**: map borders, markers, lane highlight and the "who ruled where" readout.
- **"Who ruled where" readout:** at the current year, show each visible lane's active ruler/period. This can be a hover tooltip on lanes or a compact list.

### 6.3 Timeline lanes

- One **lane per civilization/region** (inventory in Section 14). Lanes are **grouped by region** (e.g. Mediterranean & Near East, Europe, South Asia, East Asia, Africa, Americas, Oceania, Global). Groups and lanes are collapsible and can be reordered or hidden. Remember the layout.
- Each lane has an expandable **People sub-lane** (collapsed by default) showing lifespans of persons, filtered by importance and zoom level (Section 20.3). This keeps the main lanes clean while making people reachable from the timeline.
- Inside a lane: **bars** for eras, dynasties and reigns (nested levels), and **ticks/diamonds** for point events (battles, foundings, treaties).
- **Level of detail by zoom:** every entry has an `importance` value (1–5). When zoomed out, show only importance 4–5; when zoomed in, show everything. Labels never overlap; hide or abbreviate them.
- **Zoom and pan** the time axis with mouse wheel/trackpad and drag. Provide a "zoom to entry" action.
- **Piecewise time scale:** human history spans ~300,000 years, but most content is after 3500 BC. Use a compressed (e.g. logarithmic or segmented) scale before ~10,000 BC and another compression between 10,000 BC and 3500 BC. Draw visible markers where the scale changes, so the compression is never hidden.
- Clicking a bar or tick opens the entry in the reading panel and sets the year to the entry's start (or keeps the year if it is inside the entry's span; log the choice in `DECISIONS.md`).

### 6.4 Reading panel

- **Header:** entry type (Ruler / Period / War / Battle / Event / Person / City…), dates (with "c." for approximate dates and "traditional dates" where applicable), lane, and the entry title. Show alternative names (e.g. "Gaius Octavius / Octavian / Augustus").
- **Section navigation:** a sticky list of the entry's sections (Section 11.2). Clicking jumps to the section. The whole entry scrolls as one document; do not hide sections behind tabs.
- **Body:** rendered Markdown. Inline links to other entries open them in the panel (with browser-style back/forward inside the panel).
- **Two separate blocks below the text: "References" and "Fiction".** Show them side by side when the panel is wide enough, otherwise References first and then Fiction. Fiction is never mixed into References. Its block has a visibly different background and the heading **"Fiction — not history"**.
  - **References** (non-fiction), grouped in this order, each with its own colored badge:
    1. *Ancient sources* (books). Show the **exact passage**, e.g. "Livy, *Ab Urbe Condita* 21–30" or "Suetonius, *Life of Nero*".
    2. *Scholarly* (books).
    3. *Popular history* (books).
    4. *Documentaries*: title, year, broadcaster/producer, presenter, episode where relevant, length, a "Docudrama" badge if dramatized, and where to watch.
    5. *Videos and lectures*: lecture series, educational YouTube videos/channels, and podcasts. Show creator, title, year, length/episode count, and a link.
  - **Fiction**, grouped in this order:
    1. *Novels*: author, title, year.
    2. *Movies and TV series*: title, year, director/creator, and a short accuracy note (e.g. "loosely based; compresses events", "invented characters").
    3. *Video games (trivia)*: title, year, developer, platforms, a one-line note on how the period is portrayed, and a "Trivia" tag.
  - Every item shows a one-line note on why it's recommended or relevant, plus a link: publisher page, Open Library, a legal free text, the official channel/stream page, IMDb or the official film page, or the official game page/store.
  - Videos may be **embedded** (privacy-enhanced YouTube embed, loaded only on click). Everything else is a link. Never copy or host posters, covers or thumbnails.
- **People in this entry:** everyone mentioned, grouped by role, each linking to their entry or card (Section 20.3). Names in the body text are links too.
- **Links block:** predecessor / successor (within the lane), crossover links ("Switch to Carthage's story at 218 BC"), related entries.
- **"Meanwhile elsewhere" strip:** 3–6 entries from other lanes that were active during this entry's span, picked by importance and closeness in time. Example for Trajan (98–117): the Han dynasty under Emperor He, the Kushan Empire, the Parthian Empire.
- **Sources & reliability note** at the end of every entry (Section 11.2).

### 6.5 Search and filters

- **Search box** (Ctrl/Cmd+K focuses it): fuzzy search over titles, alternative names, **all people of every tier** (with name parts and alternative names, e.g. "Octavian" → Augustus), places, offices and tags. Results are grouped by type and show their dates. Selecting a result opens the entry and jumps to its year.
- **Filters:** entry types (rulers, wars, battles, events…), tags (see Section 9; this is the basis for themed threads later), lanes, and reference/fiction kinds (e.g. "show only entries that have a documentary", "show only entries with a movie", "show only entries with a video game", or "hide the Fiction block").

### 6.6 Deep links (URL hash routing)

Every view must be linkable:
- `#year=117`
- `#entry=rome-trajan`
- `#story=rome&chapter=42`
- `#entry=rome-trajan&year=106` (the year can be inside the entry)
- Later: `#thread=money&chapter=7`

Back/forward in the browser must work.

### 6.7 Keyboard shortcuts

| Key | Action |
|---|---|
| ← / → | Previous / next chapter (Story mode) or previous / next entry in the lane (Explore mode) |
| Space | Play / pause time |
| Shift + ← / → | Year −10 / +10 |
| Ctrl/Cmd + K | Search |
| `+` / `−` | Speed up / slow down time |
| Q / W / E / R / T | Map modes: Political / Terrain / Story / Markers / People |
| P | Open the People browser |
| O | Open the Offices view |
| L | Expand / collapse the lanes drawer (the bottom timeline strip always stays visible) |
| Esc | Close the topmost window (character window, search, pop-up) |
| `?` | Shortcut help overlay |

### 6.8 Character window (pop-up panel for every person)

Clicking any person (a name in the text, a People-row bar, an outliner row, a ledger row, a map governor, a search result) opens a **character window**, like the character view in *Crusader Kings III*. It works for **every tier** of person (Section 20); lower tiers simply show less.

**Layout (top to bottom):**
1. **Portrait** in a frame. The frame style reflects the role: gilded for rulers, silver for high office, plain for others; a distinct frame for foreign rulers and for usurpers. Show the **picture where one is available** (7.6 and 20.10), with a small caption saying what it is, e.g. "Marble bust, c. AD 108, Capitoline Museums" or "Coin portrait (aureus), AD 112". Hovering the caption shows the full credit and license. With no picture, show an **original stylized silhouette** chosen by culture, period, gender and role (e.g. a laurel-wreathed silhouette for an emperor, a helmeted one for a general). It is clearly generic, never presented as a likeness.
2. **Name block:** the common name in large type, the full name below it (e.g. "Marcus Ulpius Traianus"), an epithet if any ("Optimus Princeps", "the Great"), and the house/gens or dynasty with a simple original emblem.
3. **Key facts row:** born–died with age at death, birthplace and death place (clickable → map), lane/civilization.
4. **Titles and offices:** the main titles first (e.g. "Emperor of Rome 98–117"), then offices with years ("Consul 91, 98, 100, 101, 103, 112"; "Governor of Germania Superior c. 96–97"). Each office has a tooltip explaining what it was.
5. **Roles as trait-style icons** (like Paradox traits): General, Admiral, Senator, Governor, Jurist, Writer, Philosopher, Builder, Reformer, Martyr, Rebel, Usurper and so on. Each is an original icon with a tooltip. Roles come from `roles.yaml`. Notable deeds can also be "traits", e.g. "Conqueror of Dacia", with a tooltip and a link.
6. **Family:** mini-portraits of parents, spouses, children and adoptive relations, each clickable (opens their window). Includes a **"Show family tree"** button, which opens a larger tree window for dynasties and great families.
7. **Relations:** allies, rivals, mentors, protégés, enemies, each with a mini-portrait and a one-line note (e.g. "Rival: Marcus Licinius Crassus — competed for command against Spartacus").
8. **Summary:** 2–4 sentences (from the entry's Overview, or the card text for Tier C).
9. **Appears in:** the entries and story chapters that mention them (clickable).
10. **References and Fiction** (if any): compact lists, the same two separate categories as the reading panel.
11. **Action buttons:** *Open full entry* (Tier A/B) · *Show on timeline* (jumps to their lifespan and expands the People row) · *Show on map* (flies to their places: birthplace, provinces governed, battles fought) · *Follow their story* (if a story exists) · *Pin* (adds them to the outliner).

**Behaviour:**
- Several character windows can be open at once. They cascade, can be dragged, and `Esc` closes the topmost.
- Clicking a family member or relation opens their window next to the current one, or replaces it with back/forward arrows; pick one and log it.
- Tier D records produce a **compact window**: portrait/silhouette, name, dates, offices, family links and "appears in", plus the record's short prose summary wherever one exists (20.2).
- Hovering any person's name anywhere shows a **mini tooltip version** (portrait, name, dates, main title). Holding locks it (6.0, nested tooltips).

---

## 7. The map: borders, keyframes and markers

### 7.1 Base map

- Natural Earth land and coastlines (public domain), simplified. Use modern coastlines (a simplification; note it in the About page). Optionally add major rivers (Tiber, Rhine, Danube, Nile, Euphrates, Tigris, Indus, Ganges, Yellow, Yangtze), since they matter for ancient history.
- **Painted look (6.0):** under the political layer, draw a local **shaded-relief / natural-color terrain raster** (Natural Earth's raster datasets are public domain), slightly desaturated so the political colors read clearly. Terrain map mode shows it at full strength.
- **Curved territory labels:** draw each civilization's name in spaced-out capitals along a curve fitted to its territory's shape (e.g. along the polygon's principal axis/skeleton), sized to the territory and to zoom. Recompute when borders change. Hide labels that don't fit.
- No online tile servers. Every map asset is a local file.

### 7.2 Snapshot borders for the whole world

- Use the open dataset **historical-basemaps** (GitHub: `aourednik/historical-basemaps`). It provides GeoJSON world borders/cultural regions for a series of **snapshot years** from prehistory to the modern era, and the repo has an index file that lists the available years. **License: GPL-3.0.** See Section 17 and raise it with the owner before committing the data.
- Borders change **only at snapshot years**; they jump, they do not morph. Always show a small indicator on the map: "Borders: snapshot of AD 100 (nearest available)". Never pretend to more precision than the data has.
- Pre-modern borders are fuzzy. Draw ancient and medieval territories with **semi-transparent fills and soft edges**, not hard lines.
- Map each historical-basemaps polygon name to a lane id (mapping table in `geo/lane-mapping.yaml`), so that clicking a territory opens the right civilization and territories are colored by lane color.

### 7.3 Hand-made keyframes for followed stories (Rome first)

To show expansion step by step, Rome gets **custom territory keyframes** that take priority over the snapshot data for the Roman polygon(s). Minimum set (~15; add more if needed):

| Year | State |
|---|---|
| c. 753 BC | Palatine settlement / early city (traditional founding) |
| c. 509 BC | End of the monarchy: Rome and its immediate territory in Latium |
| c. 396 BC | After the capture of Veii |
| 338 BC | After the Latin War: Latium and Campania under Roman control/alliance |
| 290 BC | After the Third Samnite War: most of central Italy |
| 264 BC | Peninsular Italy (after the Pyrrhic War), on the eve of the First Punic War |
| 241 BC | Sicily (first province); Sardinia and Corsica follow in 238/237 BC |
| 201 BC | After the Second Punic War: Hispania added |
| 146 BC | Africa (Carthage) and Macedonia/Achaea |
| 133 BC | Asia (Pergamon bequest) |
| 63 BC | Pompey's eastern settlement (Syria, Bithynia-Pontus, Cilicia…) |
| 50 BC | Gaul conquered by Caesar |
| 30 BC | Egypt annexed |
| AD 14 | Death of Augustus (Rhine–Danube frontier, Galatia, etc.) |
| AD 117 | Greatest extent under Trajan (Dacia, Arabia Petraea, Armenia, Mesopotamia) |
| AD 118 | Hadrian gives up the eastern conquests (Mesopotamia, Armenia, Assyria) |
| AD 271 | Crisis: Gallic Empire and Palmyrene Empire split off (show the three blocs) |
| AD 274 | Reunification under Aurelian (Dacia abandoned c. 271–275) |
| AD 395 | Death of Theodosius I: permanent East/West division |
| AD 418–430s | Visigoths in Aquitaine, Vandals in Africa (439 Carthage), shrinking West |
| AD 476 | Western Empire ends (Odoacer in Italy; remaining Gallic remnant of Soissons) |

- Store keyframes as GeoJSON in `geo/keyframes/rome/<year>.geojson`, with properties: `year`, `label`, `confidence` (high/medium/low), `sources` (citations), and `notes`.
- Draw from reputable reference sources: the Barrington Atlas, Ancient World Mapping Center data (check its license), the Pleiades gazetteer (CC BY) for coordinates, and standard historical atlases. Record sources in each keyframe's properties.
- **Highlighting change:** when moving between keyframes (especially in Story mode), briefly highlight **gained** territory (one color) and **lost** territory (another color), then fade to the normal fill. Compute the difference with a polygon library (e.g. `polygon-clipping` or `turf`).
- Use **client kingdoms/allies** as a separate, lighter fill where it matters (e.g. Italian allies before 89 BC, client kingdoms under Augustus).

### 7.4 Markers

Markers appear **only during their time window** (`start`–`end`; point events show for a configurable window around their date, e.g. ±5 years, and are always visible when their entry is open).

| Marker type | Data | Examples |
|---|---|---|
| **Battle** | date, location (lat/lon), sides, commanders, approximate strength, outcome, linked entry id | Allia, Heraclea, Cannae, Zama, Cynoscephalae, Pydna, Arausio, Carrhae, Pharsalus, Philippi, Actium, Teutoburg, Adrianople, Frigidus, Catalaunian Plains |
| **Siege** | as above, plus duration | Veii, Syracuse, Carthage (149–146 BC), Numantia, Alesia, Jerusalem (AD 70), Masada, Aquileia |
| **City / capital** | founding and destruction dates, capital periods (per lane), population estimate (optional, with source) | Rome, Carthage, Alexandria, Antioch, Constantinople (330), Milan, Trier, Ravenna (402), Londinium |
| **Campaign route** | ordered waypoints with dates; animated line | Hannibal 218 BC (Cartagena → Pyrenees → Rhône → Alps → Po valley), Caesar in Gaul 58–50 BC, Trajan in Dacia 101–106, Alaric's movements 395–410, Attila 451–452 |
| **Monument / work** | dates, location, linked entry | Via Appia (312 BC), Aqua Appia, Hadrian's Wall (122), Antonine Wall, the Limes, Colosseum (80), Pantheon (c. 125), Aurelian Walls (271–275) |

- **Story mode:** the current chapter's markers are emphasized; all other markers are dimmed.
- Clicking a marker opens its entry, or a compact marker card if there is no full entry.
- Every marker has a `source` (Pleiades id where possible) and a `confidence` for location (e.g. the site of the Teutoburg battle, Kalkriese, is likely but debated).

### 7.5 Map interaction

- Zoom/pan with the mouse; "fit to lane" and "fit to entry" actions.
- **Fly-to:** opening an entry in Story mode smoothly pans and zooms the map to the entry's region (`mapView` in the entry data).
- Hovering a territory shows its name and ruler at the current year, plus the known governor or local lord of a province where the data has one (Section 20.3). Clicking opens the civilization (lane overview entry); clicking a province's governor opens their card.

### 7.6 Pictures (portraits and illustrations)

- **Portraits are shown where available** (6.8). Use real historical depictions, each labeled with what it is:
  - ancient busts and statues;
  - coin portraits (very useful: most Roman emperors and many usurpers have them);
  - frescoes, mosaics and reliefs;
  - for later periods, contemporary paintings, engravings and photographs.
- Later imaginary depictions (e.g. a Renaissance painting of Romulus) are allowed **only with the label "Later imaginary depiction (artist, year)"**.
- **Sources:** mainly Wikimedia Commons, plus museum open-access collections (e.g. The Met Open Access, Rijksmuseum, the British Museum where its terms allow). **Allowed licenses only:** public domain, CC0, CC BY, CC BY-SA. Record the source page URL, author/photographer, license, title/description and the object's date and holding museum for every image. Show credit on hover and on the About page.
- Download the images and store them locally in `assets/portraits/`, resized as WebP (~256 and ~512 px).
- **Do not AI-generate portraits** or present invented faces as likenesses. Without a real image, use the original generic silhouettes (6.8).
- Event-style chapter windows (6.0) may use a licensed period image (e.g. a relief, mosaic or painting) or a rendered snippet of the map.

---

## 8. Story mode and how stories connect

### 8.1 Explore vs. Story

- **Explore mode:** browse freely. Click lanes, territories, markers or search results. The panel shows whatever was clicked.
- **Story mode:** choose **"Follow: <story>"** (Stage 1: Rome; the world frame lanes also get simple stories). The page becomes a **sequence of chapters**:
  - A chapter list sidebar (collapsible) with a progress indicator.
  - **Next / Previous** (← / →). On each step the **year jumps** to the chapter, the **map flies** to the region, **territory changes are highlighted**, the chapter's **markers** are emphasized, and the **reading panel** opens the chapter's entry with its references and fiction.
  - A chapter usually *is* an entry (a king, emperor, war, era). A chapter can also have a short **bridge text** that connects it to the previous chapter.

### 8.2 Connections between stories

1. **Successors:** when a story ends, offer the stories that follow it. For example:
   - Rome → Byzantium → Ottomans
   - Rome → Ostrogoths / Visigoths / Vandals / Franks → Holy Roman Empire
   - Achaemenids → Alexander → Seleucids → Parthia → Sasanians → Caliphate
   - Qin → Han → Three Kingdoms → Jin → …
   - Data: `successors` on a story's final chapter or on the lane.
2. **Crossovers:** when a chapter involves another power (Carthage, Parthia, the Goths, Egypt…), show **"Switch to <their> story at <year>"**. Switching keeps a **return stack**, so the reader can go back to exactly where they left off ("← Back to Rome, chapter 23").
3. **Meanwhile elsewhere:** every chapter shows the meanwhile strip (6.4).

### 8.3 Story data

`content/stories/rome.yaml` (example):

```yaml
id: rome
title: Rome, from the founding to the fall of the West
lane: rome
chapters:
  - entry: rome-founding
  - entry: rome-romulus
  - entry: rome-numa-pompilius
  # …
  - entry: rome-romulus-augustulus
    bridge: >
      With the deposition of Romulus Augustulus in 476, the line of western emperors ended…
endings:
  successors: [byzantium, ostrogoths, franks, visigoths, vandals]
```

---

## 9. Themed threads (scoped now, built later; data must support them from day one)

### 9.1 What a thread is

A **themed thread** follows **one topic across many civilizations and eras**. It works like Story mode, but the map **jumps between regions** as the topic moves. Example: the story of money goes from Lydia to Athens to Rome to China to Spain's silver to Bretton Woods.

### 9.2 Three building blocks

1. **Tags on every entry — required from Stage 1.** Every entry gets topic tags from a controlled vocabulary (`content/tags.yaml`). Then, before any thread is written, the **tag filter** can already light up every related entry across all lanes, e.g. "show everything tagged `money`".
2. **Curated threads.** Each chapter has its own linking text and points to existing entries. Threads may add small entries of their own (e.g. "First coins in Lydia, c. 600 BC") in a `content/entries/threads/` folder.
3. **Thread map layers:** trade routes as lines, religions spreading as areas that grow over time, plagues as moving fronts. Stored as time-stamped GeoJSON in `geo/threads/<thread-id>/`.

### 9.3 Controlled tag vocabulary (initial)

`politics` · `succession` · `civil-war` · `warfare` · `military-reform` · `diplomacy` · `economy` · `money` (coinage, currency, debasement, inflation) · `taxation` · `trade` · `agriculture` · `land-reform` · `slavery` · `law` · `administration` · `religion` · `philosophy-ideas` · `science-technology` · `building-architecture` · `art-literature` · `disease-plague` · `climate-environment` · `migration` · `urbanization` · `women` · `exploration` · `colonialism` · `revolution`

Agents may propose new tags; add them to `tags.yaml` with a one-line definition and log them in `DECISIONS.md`.

### 9.4 Candidate threads (for the later stage)

| Thread | Arc |
|---|---|
| **Money and coinage** | Mesopotamian silver by weight → Lydian electrum (c. 600 BC) → Athenian owls → Roman denarius and its debasement (Nero → Septimius Severus → 3rd-century collapse → Diocletian's Price Edict → Constantine's solidus) → Chinese paper money (Song jiaozi) → Spanish silver and the Price Revolution → banks and the Bank of England → the gold standard → Bretton Woods → fiat money |
| **Trade routes** | Silk Road, Indian Ocean monsoon trade, trans-Saharan trade, the Atlantic and Columbian exchange |
| **Religions** | Spread of Buddhism, Christianity and Islam (plus Zoroastrianism, Judaism, Hinduism context) |
| **Plagues and pandemics** | Antonine Plague, Plague of Cyprian, Plague of Justinian, Black Death, smallpox in the Americas, 1918 influenza, COVID-19 |
| **Law** | Ur-Nammu and Hammurabi → the Twelve Tables → Justinian's Corpus Juris Civilis → Magna Carta → modern constitutions |
| **Technology** | Writing, bronze, iron, the printing press, gunpowder, steam, electricity, computing |
| **Migrations** | Indo-European, Bantu, Austronesian/Polynesian, Germanic peoples and the late Roman world |

Building threads is a **later milestone** (M6). In Stage 1 only the **tags** and the **tag filter** are required.

---

## 10. Data model and schemas

All content is authored as **Markdown with YAML frontmatter** (entries) or **YAML** (lanes, references, fiction, stories, markers). The build script validates everything against JSON Schemas in `schemas/` and fails the build on any error.

### 10.1 Years and dates

- Store years as **signed integers in historical numbering with no year 0**: `-753` = 753 BC, `-1` = 1 BC, `1` = AD 1. Put all arithmetic in `src/util/years.ts`, which handles the missing year 0 (e.g. the span from 44 BC to AD 14 is 57 years, not 58).
- Every date object:
  ```yaml
  start: { year: -27, month: 1, day: 16, approx: false, display: "16 January 27 BC" }
  end:   { year: 14,  month: 8, day: 19, approx: false, display: "19 August AD 14" }
  ```
  `month`/`day` are optional. `approx: true` renders as "c.". An optional `dating: traditional` renders as "traditional dates" (used for the regal period and other legendary chronology).
- Display convention: "753 BC" and "AD 117" (AD before the number, BC after). Use "c." for approximate dates. For prehistory, use BC as well, e.g. "c. 300,000 BC", "c. 10,000 BC" (owner's decision).

### 10.2 Entry (Markdown file)

`content/entries/rome/trajan.md`:

```markdown
---
id: rome-trajan
lane: rome
type: ruler            # ruler | period | dynasty | war | battle | siege | event | person | city | work | concept
subtype: emperor       # king | consul | dictator | emperor | usurper | co-emperor | …
title: Trajan
altNames: ["Marcus Ulpius Traianus", "Imperator Caesar Nerva Traianus Augustus", "Optimus Princeps"]
start: { year: 98, month: 1, day: 28, display: "28 January AD 98" }
end:   { year: 117, month: 8, day: 8, approx: true, display: "c. 8 August AD 117" }
born:  { year: 53, month: 9, day: 18, display: "18 September AD 53" }
died:  { year: 117, approx: true, display: "August AD 117" }
parent: rome-nerva-antonine-dynasty      # nesting in the lane (dynasty/era bar)
importance: 5                            # 1–5, used for level-of-detail
tags: [warfare, economy, building-architecture, administration, money]
summary: >
  Spanish-born soldier-emperor under whom the Empire reached its greatest extent…
mapView: { center: [24, 42], zoom: 3.2 }  # [lon, lat]
keyframe: 117                            # optional: territory keyframe to show
markers: [battle-sarmizegetusa-106, work-trajans-column, work-trajans-forum, route-trajan-dacia]
links:
  predecessor: rome-nerva
  successor: rome-hadrian
  related: [rome-dacian-wars, rome-parthian-war-trajan, rome-alimenta]
  crossovers:
    - { lane: parthia, entry: parthia-osroes-i, year: 114, label: "Switch to Parthia at AD 114" }
    - { lane: dacia, entry: dacia-decebalus, year: 101, label: "Switch to Dacia at AD 101" }
references:            # non-fiction: books, documentaries, videos (ids point into content/references/)
  - { ref: cassius-dio-roman-history, passage: "Book 68" }
  - { ref: pliny-younger-letters, passage: "Book 10 (correspondence with Trajan); Panegyricus" }
  - { ref: bennett-trajan-optimus-princeps }
  - { ref: everitt-hadrian-triumph-of-rome, note: "Opening chapters cover Trajan's reign" }
  - { ref: doc-example-series, episode: "Ep. 3", note: "Example only: a documentary episode on Trajan's Dacian Wars" }
  - { ref: video-example-lecture, note: "Example only: a lecture on Trajan from a university course" }
fiction:               # novels, movies/TV series, video games (ids point into content/fiction/)
  - { ref: yourcenar-memoirs-of-hadrian, note: "Hadrian narrates his years under Trajan" }
  - { ref: game-example, note: "Example only: a strategy game whose campaign covers the Dacian Wars" }
confidence: high       # overall reliability of what is known: high | medium | low | legendary
---

## Overview
…

## Background and rise to power
…

## Wars and foreign policy
…

## Economy, finance and coinage
…

## Law and administration
…

## Building and culture
…

## Religion
…

## Family and succession
…

## Death
…

## Legacy and historiography
…

## Sources and reliability
…
```

### 10.3 Lane (`content/lanes.yaml`)

```yaml
- id: rome
  name: Rome
  group: mediterranean-near-east
  color: "#C2410C"
  start: { year: -753, dating: traditional }
  end:   { year: 476 }
  overviewEntry: rome-overview
  successors: [byzantium, ostrogoths, franks]
  order: 30
```

### 10.4 References and Fiction catalogs

There are two separate catalogs with separate schemas, so fiction can never end up in References by mistake:
- `content/references/` holds **non-fiction**, with `kind: book | documentary | video`.
- `content/fiction/` holds **fiction**, with `kind: novel | film | tv-series | game`.

The validator **fails the build** if an entry's `references:` list points to a fiction item, or its `fiction:` list points to a reference item. It also fails if any Fiction item lacks the `content` block or has `pornographic: true`.

**Fields shared by every item:** `id`, `kind`, `title`, `year` (first publication/release), `link`, `note` (your own one-line note), `verified: { date, method }`, `language: en`, and optional `tags` and `periodCovered: { start, end }`. The period lets the app suggest an item for other entries in its range.

**Reference: book** (`content/references/books/*.yaml`)
```yaml
id: bennett-trajan-optimus-princeps
kind: book
category: scholarly        # ancient | scholarly | popular
title: "Trajan: Optimus Princeps"
authors: ["Julian Bennett"]
year: 1997
edition: "2nd ed., Routledge, 2001"   # optional, recommended edition
isbn: "…"                              # if verified
translator: null                       # for ancient sources: recommended translation(s)
freeOnline: null                       # URL to a legal free text (LacusCurtius, Perseus, Gutenberg…)
link: "…"                              # publisher page or Open Library
note: "The standard English-language scholarly biography."
verified: { date: 2026-12-xx, method: "publisher page + Open Library" }
```
For **ancient sources**, entries cite the book with a `passage` (book/chapter/life).

**Reference: documentary** (`content/references/documentaries/*.yaml`)
```yaml
id: doc-…
kind: documentary
format: series             # film | series | episode
docudrama: false           # true → "Docudrama" badge
title: "…"
year: 2012
broadcaster: "BBC Two"     # or producer / streaming service
presenter: "…"             # optional
episodes: [ { n: 1, title: "…", year: 2012 } ]   # optional, for series
runtime: "3 × 59 min"
whereToWatch: "…"          # official source only (broadcaster, official channel, a named streaming service); state "availability varies"
link: "…"                  # official page, or IMDb/TMDB if there is none
note: "…"
verified: { date: …, method: "broadcaster page + IMDb" }
```

**Reference: video** (`content/references/videos/*.yaml`)
```yaml
id: video-…
kind: video
format: youtube-video      # youtube-video | youtube-playlist | youtube-channel | lecture-course | podcast
creator: "…"               # channel, lecturer or podcaster
title: "…"
year: 2019
length: "24 min"           # or "48 lectures" / "189 episodes"
url: "…"                   # official channel/publisher/podcast page only
embed: true                # YouTube only; privacy-enhanced embed, loaded on click
academic: false            # true for university lectures by credentialed historians
note: "…"
verified: { date: …, method: "official channel page" }
```

**Fiction: novel / film / tv-series / game** (`content/fiction/{novels,films,games}/*.yaml`)
```yaml
id: …
kind: novel                # novel | film | tv-series | game
title: "…"
year: …
authors: ["…"]             # novel
translator: "…"            # novel, if translated into English
director: "…"              # film; creator/showrunner for tv-series
seasons: 2                 # tv-series
developer: "…"             # game
publisher: "…"             # game (optional for novels)
platforms: ["PC", "…"]     # game
accuracy: loose            # authentic | mixed | loose | fantastical: how faithful to history
accuracyNote: "…"          # one line, e.g. "Real setting, invented hero; battles compressed"
content:                   # required for every Fiction item (owner's rule, 12.2)
  rating: "PEGI 16; ESRB M" # official ratings where they exist (BBFC/MPA/TV/ESRB/PEGI); shown as a badge
  pornographic: false       # true → rejected (pornography, erotica, adults-only-for-sex ratings)
  checkedWith: "ESRB/PEGI pages"
link: "…"                  # publisher page / IMDb or official film page / official game page or store
note: "…"
verified: { date: …, method: "…" }
```
The UI always labels every Fiction item as fiction (6.4). Games also always show the "Trivia" tag.

### 10.5 Marker (`content/markers/*.yaml`)

```yaml
- id: battle-cannae-216bc
  type: battle
  title: Battle of Cannae
  date: { year: -216, month: 8, day: 2, display: "2 August 216 BC" }
  location: { lon: 16.13, lat: 41.31, confidence: high, pleiades: "…" }
  sides: ["Carthage", "Rome"]
  commanders: { Carthage: ["Hannibal"], Rome: ["Lucius Aemilius Paullus", "Gaius Terentius Varro"] }
  outcome: "Decisive Carthaginian victory"
  entry: rome-battle-cannae
  tags: [warfare]
```

Routes are GeoJSON LineStrings with timestamped waypoints (`properties.waypoints: [{coord, date, label}]`).

### 10.6 Integrity rules (enforced by `scripts/validate.ts`)

- Every `id` is unique and every referenced id exists (lanes, entries, references, fiction, markers, stories, keyframes). `references:` may only point into `content/references/`, and `fiction:` only into `content/fiction/`.
- `start <= end`. A child entry's span lies within its parent's span (warn rather than fail for overlaps that history really has, e.g. co-emperors and usurpers).
- Every **ruler** entry in a Stage 1 Rome inventory has all required sections (Section 11.2). Short reigns may have short sections, but the headings must exist (mark empty ones "Little is known." rather than omitting them).
- Every entry has ≥1 tag from `tags.yaml`.
- Every `[[p:…]]` person link resolves to a person; every office entry references a defined office and an existing person; person ids are unique across all lanes (Section 20).
- Reference and fiction coverage rules (Section 12.4) are reported by `check-references.ts`.

---

## 11. Content specification: writing the history

### 11.1 General principles

- **Accuracy first.** Write as a careful historian for an intelligent general reader. Prefer the scholarly consensus; where scholars disagree, say so and outline the main positions.
- **Separate evidence from tradition.** The regal period (753–509 BC) and early Republic are largely **legendary/traditional**. Say this clearly in each entry and set `confidence: legendary` or `low`. Use "according to tradition" and "Livy reports…" phrasing.
- **Name your sources inline** where it matters: "Suetonius claims…", "Tacitus, hostile to the Julio-Claudians, presents…". Flag unreliable sources explicitly (e.g. the *Historia Augusta* for 117–284 is notoriously unreliable in places).
- **Concrete over vague.** Give numbers (legions, taxes, coin weights and silver content, populations), with their source and uncertainty.
- **Economics is a first-class topic** (explicit owner request). For every ruler cover taxation, coinage (weight/fineness changes, debasement), state spending (army pay, donatives, grain dole, building), land policy, trade, inflation and crises where known. For the Republic cover land reform (Gracchi), debt crises, the grain law, provincial taxation and tax-farming (publicani), and war indemnities.
- **No anachronistic moralizing.** Explain values and institutions in their own terms.
- **Original prose.** Write everything in your own words. Never copy text from Wikipedia, books or websites. Short quotations from ancient sources are fine when attributed and translated (prefer public-domain translations, or your own paraphrase).
- English (all references and fiction are English-language too; write the content in English).

### 11.2 Required sections

**Rulers (kings, emperors, key Republic statesmen treated as "rulers"):**

1. **Overview** — 1 paragraph summary: who, when, why they matter.
2. **Background and rise to power** — origins, family, career, how they gained power.
3. **Reign / domestic politics** — relations with the Senate, army, people, court; major political events.
4. **Wars and foreign policy** — each war/campaign with dates, opponents, outcome, links to war/battle entries.
5. **Economy, finance and coinage** — taxation, coinage, spending, land, trade, crises.
6. **Law and administration** — legislation, provincial administration, bureaucracy, reforms.
7. **Building and culture** — construction programs, patronage, literature/art of the period.
8. **Religion** — official cult, policies, persecutions, imperial cult, Christianity where relevant.
9. **Family and succession** — marriages, children, adoption, succession arrangements.
10. **Death** — how, when, where, and what followed immediately.
11. **Legacy and historiography** — how they were judged then and now; modern debates.
12. **Sources and reliability** — which ancient sources cover the reign and how reliable they are.

**Wars:** Overview · Causes · Belligerents and leaders · Course of the war (phases, with battle links) · Economy of the war (costs, finance, indemnities, manpower) · Outcome and treaty · Consequences · Sources and reliability.

**Battles/sieges:** Overview · Context · Forces · The battle · Aftermath · Sources and reliability. These can be shorter.

**Periods/eras/dynasties:** Overview · Political developments · Society and economy · Culture and religion · Key figures (links) · End of the period · Sources and reliability.

**World frame entries (Stage 1):** short entries of 150–400 words. Overview, plus a few bullets on wars, economy and legacy. References: at least 1 (Section 12.4); fiction where it exists. They get deepened later.

### 11.3 Length guidance

| Entry | Target length |
|---|---|
| Major Roman ruler (Augustus, Trajan, Constantine…) | 2,500–5,000 words |
| Other Roman ruler with a substantial reign | 1,200–2,500 words |
| Very short reign / poorly documented ruler | 400–1,000 words (all headings present) |
| Major war (Second Punic War, Caesar's Civil War…) | 2,000–4,000 words |
| Battle / siege | 400–1,200 words |
| Era / period | 1,000–2,500 words |
| World frame entry | 150–400 words |

After Drop 1, **ask the owner whether the depth and length are right** before writing the rest.

### 11.4 Completeness status (marking what is not yet at full depth)

The end goal is full Rome-level depth for every civilization. Until then, gaps must be visible, never hidden:

- Every entry and person has `completeness: full | partial | brief | planned`.
  - `full`: meets the Rome-level spec for its type (all sections, length targets, reference coverage).
  - `partial`: some sections written in depth, others still short.
  - `brief`: a short world-frame-style entry (150–400 words).
  - `planned`: known to belong here, not yet written. It has a title, dates and lane so it shows on the timeline, but no body.
- Every lane has a `completeness` too, plus an optional note (e.g. "Key rulers only; dynasties and wars still to be written").
- **UI:** non-full entries carry a visible badge in the reading panel header ("Brief entry: to be expanded", "Not yet written"). `planned` items draw as hollow/dashed bars on the timeline. The lane header shows the lane's status. A **coverage view** lists what is full, partial, brief and planned per lane.
- These markers are not placeholder text in the sense of Section 16: a `planned` entry has no fake body, only its status.

---

## 12. References and Fiction specification

Every entry has two separate lists of real works: **References** (non-fiction, for learning) and **Fiction** (novels, movies, TV series, video games). They are separate categories in the data, in the UI and in the coverage rules.

### 12.1 References (non-fiction)

| Kind | Category | What it is | UI label |
|---|---|---|---|
| book | `ancient` | Ancient primary sources, always with the exact passage, in a recommended English translation (Loeb, Penguin Classics, Oxford World's Classics). Add a link to a legal free translation where one exists (LacusCurtius, Perseus, Project Gutenberg, Internet Classics Archive). | "Ancient source" |
| book | `scholarly` | Academic monographs, biographies, Cambridge Ancient History chapters | "Scholarly" |
| book | `popular` | Well-regarded narrative history for general readers | "Popular history" |
| documentary | — | TV or film documentaries and documentary series from reputable producers (e.g. BBC, PBS, Channel 4, National Geographic, ZDF/Arte English releases). Docudramas are allowed but carry the "Docudrama" badge. | "Documentary" |
| video | — | University lecture courses (e.g. Yale Open Courses, The Great Courses/Wondrium), educational YouTube channels and videos, and history podcasts | "Video / lecture" or "Podcast" |

**Quality bar for videos:** prefer lectures by credentialed historians and well-regarded channels known for citing sources. Avoid channels known for sensationalism or pseudo-history (e.g. "ancient aliens"-type content). If a popular channel is entertaining but simplifies, say so in the note.

### 12.2 Fiction (separate category)

| Kind | What it is | UI label |
|---|---|---|
| novel | Historical novels set in the period (English originals or published English translations) | "Novel" |
| film | Feature films set in the period | "Movie" |
| tv-series | Dramatized TV series set in the period | "TV series" |
| game | Video games set in or about the period: strategy, city-builders, action/RPG | "Video game · Trivia" |

- The Fiction block's heading is **"Fiction — not history"** and its background is visibly different from References.
- Every film, series and game has an **`accuracy`** rating (authentic / mixed / loose / fantastical) and a one-line `accuracyNote` saying what's real and what's invented. Example: "Real emperor Commodus, invented hero; Marcus Aurelius' death and Commodus' end are fictionalized."
- **No pornographic content (owner's rule).** Exclude pornography, erotica, and works rated **adults-only for sexual content** (e.g. ESRB AO, X-rated or unrated sexually explicit films). **Mainstream mature works are allowed**, including ones with sex scenes, nudity or strong violence (HBO's *Rome*, Starz's *Spartacus*, *Kingdom Come: Deliverance*, *Red Dead Redemption 2*…).
  - Record each film's, series' and game's official rating in the item's `content` field (10.4), and show it as a small badge (e.g. "TV-MA", "PEGI 18"), so the owner can see it at a glance.
  - The validator rejects any Fiction item with `pornographic: true`.
- Games are presented as **trivia**: a light "Did you know? You can play this period in…" style. Games set in an invented world that only borrows the look of a period do not count (e.g. a fantasy world inspired by Rome). The game must take place in the real historical period or place.

### 12.3 Hard rules (all kinds)

- **Never invent a work.** Before adding any item, verify that it exists and check its key facts:
  - **Books:** author, exact title, year of first publication, and ideally publisher/ISBN. Check via the publisher's site, Open Library, WorldCat or a library catalogue.
  - **Documentaries, films and TV series:** title, year, broadcaster/studio, director/presenter, and episode titles where cited. Check via the broadcaster's or official page, IMDb or TMDB.
  - **Videos and podcasts:** the official channel/page exists, the video or episode is publicly available, and the creator is correctly named. Check by opening the official URL.
  - **Games:** title, year, developer, platforms, and that the game really covers the stated period. Check via the official page, the store page or MobyGames.

  Record `verified: { date, method }` on every item. If you cannot verify an item, do not include it.
- **English only.** Non-English novels must be in published English translation. Non-English films and documentaries must have an English release (dub or subtitles).
- Prefer current, standard works. Classic but dated works (e.g. Gibbon, Mommsen, or older documentaries with superseded views) may be included with a note ("classic; dated in places").
- **Links must be legal and official:** publisher, broadcaster, official channel, official streaming or store page, IMDb/TMDB, MobyGames. Never link to unofficial uploads or pirated copies. Streaming availability changes, so write "where to watch" as "availability varies by country" plus the official source; do not promise a specific service.
- Fiction is always in `content/fiction/` and in an entry's `fiction:` list, never in `references:`. The validator enforces this (10.4, 10.6).

### 12.4 Coverage targets per entry

| Entry type | Ancient source | Scholarly | Popular | Documentary | Video / lecture / podcast | Fiction |
|---|---|---|---|---|---|---|
| Rome ruler / war / era | ≥1 where any ancient source exists (with passage) | ≥1 (ideally 2) | ≥1 | ≥1 if a good one exists | ≥1 if a good one exists | Any good novels, movies, TV series and games that exist (don't force it; don't pad) |
| Rome battle | ≥1 | ≥1 (may be the war's book) | optional | optional (often a war-level documentary) | optional | optional |
| World frame entry | at least 1 reference of any kind; aim for 1 book + 1 documentary or video | | | | | optional |

`check-references.ts` reports gaps for each kind; it does not fail the build. It also lists entries that could reuse an existing item whose `periodCovered` overlaps them. For example, a documentary series on the Late Republic is a candidate for each Late Republic entry, but it should only be attached where it actually covers the entry.

## 13. Stage 1 content inventory: Rome (753 BC – AD 476)

Create an entry for each item below. **Story order = list order.** Dates for the regal period are traditional. Wars and battles listed under an era get their own entries and markers. Use the list as a minimum; add entries where the narrative needs them, and log additions.

> **People:** this inventory lists rulers, eras, wars and events. The Tier B key figures (generals, senators, governors, writers, rebels and others) are listed in **Section 20.9**. Every other person named in the text gets at least a Tier C card (Section 20.2).

### 13.0 Lane overview
- `rome-overview` — Rome from foundation to the fall of the West (era bars: Kingdom, Republic, Principate, Crisis of the Third Century, Dominate/Late Empire).

### 13.1 The Kingdom (traditional 753–509 BC)
- Founding of Rome (myth: Aeneas, Romulus and Remus; archaeology of early Rome)
- Romulus (753–716) · Numa Pompilius (715–673) · Tullus Hostilius (673–642) · Ancus Marcius (642–617) · Lucius Tarquinius Priscus (616–579) · Servius Tullius (578–535; Servian reforms, census, centuriate assembly) · Lucius Tarquinius Superbus (535–509)
- Fall of the monarchy (Lucretia, Brutus, 509)
- Era entry: the Etruscan influence on early Rome

### 13.2 The Early and Middle Republic (509–264 BC)
- Founding of the Republic (consulship, Brutus, Publicola; Porsenna; Lake Regillus c. 496)
- Conflict of the Orders (first secession 494 and the tribunes; Twelve Tables 451–450; Lex Canuleia 445; Licinian-Sextian laws 367; Lex Hortensia 287)
- Wars with Veii and Camillus (capture of Veii, 396)
- Gallic sack of Rome (Battle of the Allia, 390/387)
- Latin War (340–338) and the settlement of 338
- Samnite Wars (343–341, 326–304 with the Caudine Forks 321, 298–290 with Sentinum 295)
- Appius Claudius Caecus (censor 312; Via Appia, Aqua Appia)
- Pyrrhic War (280–275: Heraclea, Asculum, Beneventum)
- Institutions entry: how the Republic worked (magistracies, Senate, assemblies, cursus honorum, patronage)
- Economy entry: early Roman economy (land, *ager publicus*, debt bondage/*nexum* and its abolition, early coinage: *aes rude*, *aes signatum*, *aes grave*, the first silver coinage)

### 13.3 Expansion overseas (264–133 BC)
- First Punic War (264–241: Mylae, Ecnomus, Regulus in Africa, Drepana, Aegates Islands); Sicily the first province
- Interwar years (Sardinia and Corsica 238; Illyrian Wars; Gallic war of 225–222 with Telamon)
- Second Punic War (218–201: Hannibal, Trebia, Lake Trasimene, Cannae, Fabius Maximus, Marcellus and Syracuse, Scipio in Spain, Metaurus, Zama). Persons: Hannibal (crossover to Carthage), Quintus Fabius Maximus, Publius Cornelius Scipio Africanus
- Economy entry: financing the Hannibalic war and the introduction of the **denarius** (c. 211 BC)
- Macedonian Wars (First 214–205; Second 200–197 with Cynoscephalae and Flamininus' freedom of the Greeks; Third 171–168 with Pydna; Fourth 150–148)
- Roman–Seleucid War (192–188: Thermopylae 191, Magnesia 190/189, Peace of Apamea)
- Cato the Elder (censor 184)
- Third Punic War and the destruction of Carthage (149–146); destruction of Corinth (146)
- Wars in Hispania: Viriathus, Numantia (133)
- Economy entry: the consequences of empire (plunder, slavery, latifundia, publicani, end of the *tributum* in 167 BC)

### 13.4 The Late Republic (133–27 BC)
- Tiberius Gracchus (133; land reform)
- Gaius Gracchus (123–121; grain law, courts, publicani, colonies)
- Jugurthine War (112–106)
- Gaius Marius (army reforms, debated; Cimbri and Teutones: Arausio 105, Aquae Sextiae 102, Vercellae 101; seven consulships)
- Social War (91–88) and citizenship for Italy
- Mithridatic Wars (First 89–85, Second 83–81, Third 73–63)
- Lucius Cornelius Sulla (march on Rome 88, civil war, proscriptions, dictatorship 82–79, constitutional reforms)
- Sertorian War (80–72)
- Spartacus' revolt (73–71)
- Marcus Licinius Crassus
- Gnaeus Pompeius Magnus (pirates 67, Mithridates, eastern settlement 63)
- Marcus Tullius Cicero (and the Catilinarian conspiracy, 63)
- First Triumvirate (60)
- Gaius Julius Caesar: Gallic War (58–50; Alesia 52; Britain 55–54); Civil War (49–45: Pharsalus 48, Alexandria, Zela 47, Thapsus 46, Munda 45); dictatorship and reforms (Julian calendar, debt measures, colonies); assassination (Ides of March, 44)
- Battle of Carrhae (53; Crassus' death; crossover to Parthia)
- Cato the Younger
- Second Triumvirate (43), proscriptions, Philippi (42), Perusine War (41–40), Sextus Pompeius (Naulochus 36)
- Mark Antony and Cleopatra (crossover to Ptolemaic Egypt); Antony's Parthian campaign (36)
- Battle of Actium (31) and the annexation of Egypt (30)
- Economy entry: the late-Republican economy (debt crises, the grain dole, provincial exploitation, the civil wars' fiscal impact)

### 13.5 The Principate (27 BC – AD 235)

**Julio-Claudians:** Augustus (27 BC – AD 14; include the settlements of 27 and 23 BC, *aerarium militare*, monetary reform, the Teutoburg disaster AD 9) · Tiberius (14–37; Sejanus) · Caligula (37–41) · Claudius (41–54; conquest of Britain 43) · Nero (54–68; Great Fire 64, coinage reform of 64, Boudica 60/61, the Jewish revolt begins 66)

**Year of the Four Emperors (69):** Galba · Otho · Vitellius · (Vespasian, below). Also an era entry for the year 69.

**Flavians:** Vespasian (69–79; fiscal recovery, the siege of Jerusalem 70 under Titus, Colosseum begun) · Titus (79–81; Vesuvius 79) · Domitian (81–96)

**Nerva-Antonines:** Nerva (96–98) · Trajan (98–117; Dacian Wars 101–102 and 105–106, Parthian War 114–117, *alimenta*) · Hadrian (117–138; Hadrian's Wall, Bar Kokhba revolt 132–135) · Antoninus Pius (138–161; Antonine Wall) · Marcus Aurelius (161–180; co-emperor Lucius Verus 161–169; Parthian War 161–166; Antonine Plague; Marcomannic Wars; the revolt of Avidius Cassius 175) · Commodus (180–192)

**Year of the Five Emperors (193):** Pertinax · Didius Julianus · Pescennius Niger and Clodius Albinus (claimants; covered in an era entry, or short entries) · Septimius Severus (193–211; below)

**Severans:** Septimius Severus (193–211; army pay raise, debasement, Parthian campaigns, Britain) · Caracalla (211–217; co-ruler Geta murdered 211; *Constitutio Antoniniana* 212; the antoninianus 215) · Macrinus (217–218; with Diadumenian) · Elagabalus (218–222) · Severus Alexander (222–235; rise of the Sasanians)

Economy entries: the Roman imperial economy (taxes, army costs, the grain supply, trade with India and China, the money supply) and the debasement of the denarius from Nero to the Severans.

### 13.6 Crisis of the Third Century (235–284)
Maximinus Thrax (235–238) · Gordian I and Gordian II (238) · Pupienus and Balbinus (238) · Gordian III (238–244) · Philip the Arab (244–249; Rome's millennium in 248) · Decius (249–251; the Decian persecution; killed at Abritus 251) · Trebonianus Gallus (251–253; with Volusianus) · Aemilianus (253) · Valerian (253–260; captured by Shapur I at Edessa, 260; crossover to the Sasanians) · Gallienus (253–268; sole rule from 260; cavalry reforms) · Claudius II Gothicus (268–270; Naissus 268/269) · Quintillus (270) · Aurelian (270–275; reunification, Aurelian Walls, coinage reform 274, *Sol Invictus*) · Tacitus (275–276) · Florianus (276) · Probus (276–282) · Carus (282–283) · Carinus and Numerian (283–285)

Breakaway states: Gallic Empire (Postumus 260–269, Victorinus, Tetricus I to 274) · Palmyrene Empire (Odaenathus; Zenobia and Vaballathus, 267/270–272)

Era entries: the Crisis of the Third Century (causes, debate) · the Plague of Cyprian · the monetary collapse and inflation of the 3rd century.

### 13.7 The Dominate and Late Empire (284–476)

**Tetrarchy:** Diocletian (284–305; Tetrarchy, provincial reform, tax reform (*iugatio/capitatio*), the Edict on Maximum Prices 301, coinage reform, the Great Persecution 303) · Maximian (286–305, and again later) · Constantius I Chlorus (305–306) · Galerius (305–311; Edict of Toleration 311) · Severus II (306–307) · Maxentius (306–312) · Licinius (308–324) · Maximinus Daza (310–313)

**Constantinian dynasty:** Constantine I (306–337; Milvian Bridge 312, Edict of Milan 313, Council of Nicaea 325, the **solidus**, Constantinople founded 330) · Constantine II (337–340) · Constans (337–350) · Constantius II (337–361; Magnentius' usurpation 350–353, Mursa 351) · Julian (361–363; the pagan restoration, the Persian campaign) · Jovian (363–364)

**Valentinianic and Theodosian dynasties:** Valentinian I (364–375) · Valens (364–378, East; Gothic crossing 376, **Adrianople 378**) · Gratian (367–383) · Valentinian II (375–392) · Magnus Maximus (usurper, 383–388) · Theodosius I (379–395; Christianity as the state religion, 380/391–392; Eugenius and the Frigidus, 394)

**The Western Empire after 395:** Honorius (395–423; Stilicho; Rhine crossing 406; Constantine III the usurper 407–411; Alaric's **sack of Rome 410**; Britain abandoned c. 410) · Constantius III (421) · Joannes (usurper, 423–425) · Valentinian III (425–455; Aetius; Vandals take Carthage 439; Attila; **Catalaunian Plains 451**; Pope Leo I meets Attila 452) · Petronius Maximus (455; the Vandal sack of Rome 455) · Avitus (455–456) · Majorian (457–461) · Libius Severus (461–465) · Anthemius (467–472; the failed African expedition of 468) · Olybrius (472) · Glycerius (473–474) · Julius Nepos (474–475; claimed until 480) · Romulus Augustulus (475–476; Odoacer)

**Key persons (entries):** Stilicho · Alaric I · Galla Placidia · Aetius · Attila (crossover to Huns) · Gaiseric (crossover to Vandals) · Ricimer · Odoacer

**Era/thematic entries:** the late Roman economy (solidus, taxation in kind, *coloni*) · the Christianization of the Empire · the Fall of the Western Roman Empire (causes and the historians' debate: Gibbon, Heather, Ward-Perkins, Halsall, Harper, "transformation" vs. "fall")

**Eastern emperors 395–476** (Byzantium lane, brief entries, crossover-linked): Arcadius · Theodosius II (Theodosian Code 438; the Theodosian Walls) · Marcian · Leo I · Zeno (from 474)

---

## 14. Stage 1 content inventory: World frame (prehistory – today)

Short entries (150–400 words) with ≥1 reference each (plus fiction where it exists). Each lane gets an **overview entry**, its **major eras/dynasties as bars**, **key rulers** and **turning points**. Lanes are grouped as below. This is the minimum. If a lane looks thin, propose additions to the owner rather than silently expanding the scope a lot.

### Global / Prehistory
- **Human origins and prehistory:** Homo sapiens in Africa (c. 300,000 years ago) · Out of Africa migrations · Neanderthals and Denisovans · cave art (Chauvet, Lascaux) · peopling of Australia and the Americas · the last Ice Age · the Neolithic Revolution (Fertile Crescent c. 10,000 BC; independent centers in China, Mesoamerica, the Andes, New Guinea, Africa) · Göbekli Tepe · Çatalhöyük · copper, bronze and iron ages · invention of writing (c. 3200 BC)
- **World events** (global lane): the Columbian Exchange · Scientific Revolution · Industrial Revolution · World War I · the Great Depression · World War II · the United Nations · decolonization · the Cold War · the Space Race · the fall of the Soviet Union · globalization and the Internet · 9/11 · the 2008 financial crisis · COVID-19 · climate change. Keep entries for the most recent decades factual and brief.

### Mediterranean & Near East
- **Mesopotamia:** Sumerian city-states (Uruk; the Epic of Gilgamesh) · Sargon of Akkad · Ur III (Ur-Nammu, Shulgi) · Hammurabi of Babylon · Assyria (Ashurnasirpal II, Tiglath-Pileser III, Sennacherib, Ashurbanipal; the fall of Nineveh 612 BC) · Neo-Babylonian Empire (Nebuchadnezzar II, Nabonidus; fall to Cyrus 539 BC)
- **Egypt:** Narmer and unification · Old Kingdom (Djoser, Khufu) · Middle Kingdom · Hyksos · New Kingdom (Hatshepsut, Thutmose III, Akhenaten, Tutankhamun, Ramesses II; Kadesh) · Late Period · Ptolemaic Egypt (Ptolemy I … Cleopatra VII) · Roman Egypt (link) · later: Fatimid Cairo, Mamluks, Muhammad Ali, modern Egypt (Nasser)
- **Anatolia & Levant:** Hittites (Suppiluliuma I, Muwatalli II) · the Late Bronze Age collapse · Phoenicians · Israel and Judah (David, Solomon traditions; the Babylonian exile) · Lydia (Croesus)
- **Carthage:** founding (traditional 814 BC) · Magonids · Sicilian wars · Hamilcar Barca · Hannibal · destruction in 146 BC (crossover with Rome)
- **Persia / Iran:** Achaemenids (Cyrus II, Cambyses II, Darius I, Xerxes I, Artaxerxes I, Darius III) · Alexander · Seleucids (Seleucus I, Antiochus III) · Parthians (Mithridates I, Mithridates II, Orodes II; Carrhae) · Sasanians (Ardashir I, Shapur I, Shapur II, Khosrow I, Khosrow II, Yazdegerd III) · Islamic conquest · Safavids (Ismail I, Abbas I) · Afsharids (Nader Shah) · Qajars · Pahlavis · the 1979 revolution and the Islamic Republic
- **Greece:** Minoans · Mycenaeans · the Greek Dark Ages · Archaic period (colonization, Solon, Cleisthenes) · Persian Wars (Marathon, Thermopylae, Salamis, Plataea) · Pericles and Athens · Peloponnesian War · Sparta and Thebes · Philip II · Alexander the Great · Hellenistic kingdoms (Antigonids, Ptolemies, Seleucids, Pergamon) · Roman Greece (link) · modern Greece (independence 1821–1832)
- **Rome:** detailed (Section 13)
- **Byzantium:** Constantine and Constantinople (330) · Theodosius II · Justinian I (and Theodora; Belisarius; the Hagia Sophia; the plague of 541) · Heraclius · Iconoclasm · Basil II · Manzikert (1071) · Alexios I Komnenos · Fourth Crusade (1204) · Michael VIII Palaiologos · Constantine XI and the fall of Constantinople (1453)
- **Islamic world:** Muhammad · Rashidun caliphs (Abu Bakr, Umar, Uthman, Ali) · Umayyads (Mu'awiya, Abd al-Malik) · Abbasids (al-Mansur, Harun al-Rashid, al-Ma'mun; the House of Wisdom) · Fatimids · Seljuks (Alp Arslan) · Saladin and the Ayyubids · the Crusades (cross-lane) · Mamluks (Baybars) · the Mongol sack of Baghdad (1258) · al-Andalus (Abd al-Rahman III; link to Iberia)
- **Ottoman Empire / Turkey:** Osman I · Mehmed II · Selim I · Suleiman the Magnificent · Lepanto (1571) · the siege of Vienna (1683) · Tanzimat · Abdulhamid II · Young Turks · World War I · Atatürk and the Republic of Turkey

### Europe
- **Franks / France:** Clovis · Charles Martel (Tours 732) · Charlemagne · Hugh Capet · Philip II Augustus · Louis IX · Hundred Years' War (Joan of Arc) · Francis I · Henry IV · Louis XIV · the French Revolution · Napoleon · the Third Republic · Vichy · de Gaulle and the Fifth Republic
- **Britain / England:** Roman Britain (link) · Anglo-Saxons (Alfred the Great) · William the Conqueror (1066) · Henry II · Magna Carta (1215) · Edward I · Henry VIII · Elizabeth I · the Civil War and Cromwell · the Glorious Revolution · Acts of Union · Victoria and the British Empire · Churchill · decolonization · Thatcher · Brexit
- **Holy Roman Empire / Germany / Central Europe:** Otto I · Frederick Barbarossa · Frederick II · the Habsburgs (Charles V) · the Reformation (Luther) · the Thirty Years' War · Frederick the Great · Maria Theresa · the end of the HRE (1806) · Bismarck and unification (1871) · Wilhelm II · Weimar · Hitler and Nazi Germany · division and reunification (1990) · Austria-Hungary (Franz Joseph)
- **Iberia:** Visigothic Hispania · Umayyad conquest (711) · al-Andalus (Córdoba) · the Reconquista · Ferdinand and Isabella (1492) · the Portuguese voyages (Henry the Navigator, Vasco da Gama) · the Spanish Empire (Charles V, Philip II) · the Napoleonic wars · the Spanish Civil War · Franco · democracy
- **Italy (post-Roman):** Ostrogoths (Theodoric) · Lombards · the Papal States · Venice, Florence (Medici), Genoa, Milan · the Renaissance · the Italian Wars · Risorgimento (Garibaldi, Cavour, 1861) · Mussolini · the Republic
- **Scandinavia / Vikings:** the Viking Age (793 Lindisfarne) · Harald Bluetooth · Cnut the Great · the Kalmar Union · Gustavus Adolphus · Swedish Empire · modern Nordic states
- **Russia:** Rurik and Kievan Rus' · Vladimir I (988) · Yaroslav the Wise · Mongol rule · Ivan III · Ivan IV · the Time of Troubles · the Romanovs · Peter the Great · Catherine the Great · Alexander I (1812) · Alexander II · Nicholas II · the Revolution (1917) · Lenin · Stalin · Khrushchev · Brezhnev · Gorbachev · Yeltsin · Putin
- **Eastern Europe / Balkans (light):** Bulgarian empires · Serbia (Stefan Dušan) · Poland-Lithuania (Casimir III, the Jagiellonians, the partitions) · Hungary (Stephen I, Matthias Corvinus) · 20th century

### Steppe and Central Asia
- Scythians · Xiongnu (Modu Chanyu) · Huns (Attila; crossover with Rome) · Göktürks · Khazars · Genghis Khan · Ögedei · Kublai (link to Yuan) · the Golden Horde · the Ilkhanate · Timur · the Uzbek khanates · Russian and Soviet Central Asia

### South Asia
- Indus Valley civilization · Vedic period · Mahajanapadas and the Buddha · Chandragupta Maurya · Ashoka · Indo-Greeks · the Kushan Empire (Kanishka) · Guptas (Chandragupta II) · Harsha · Cholas (Rajaraja I, Rajendra I) · the Delhi Sultanate (Alauddin Khalji) · Vijayanagara (Krishnadevaraya) · Mughals (Babur, Akbar, Jahangir, Shah Jahan, Aurangzeb) · the Marathas (Shivaji) · the East India Company · the 1857 rebellion · the British Raj · Gandhi · independence and partition (1947) · Nehru · modern India, Pakistan, Bangladesh

### East Asia
- **China:** Xia (traditional) · Shang (Wu Ding) · Zhou · Spring and Autumn · Warring States (Confucius, Laozi) · Qin Shi Huang · Han (Gaozu, Wudi, Guangwu) · the Three Kingdoms · Jin and the Northern and Southern dynasties · Sui (Wendi) · Tang (Taizong, Wu Zetian, Xuanzong; the An Lushan rebellion) · Song (Taizu) · Yuan (Kublai Khan) · Ming (Hongwu, Yongle; Zheng He) · Qing (Kangxi, Qianlong; the Opium Wars; Taiping; Cixi) · the Republic (Sun Yat-sen, Chiang Kai-shek) · the People's Republic (Mao, Deng Xiaoping, Xi Jinping)
- **Japan:** Jōmon · Yayoi · Yamato · Prince Shōtoku · Nara · Heian · Minamoto no Yoritomo and the Kamakura shogunate · the Mongol invasions · Ashikaga · the Sengoku period (Oda Nobunaga, Toyotomi Hideyoshi) · Tokugawa Ieyasu and the Edo period · the Meiji Restoration · imperial Japan and WWII · postwar Japan
- **Korea:** Gojoseon · the Three Kingdoms (Goguryeo, Baekje, Silla) · Unified Silla · Goryeo (Wang Geon) · Joseon (Sejong the Great; Hangul; Yi Sun-sin) · Japanese rule · division and the Korean War · North and South Korea

### Southeast Asia
- Funan · Srivijaya · the Khmer Empire (Suryavarman II and Angkor Wat, Jayavarman VII) · Pagan (Anawrahta) · Đại Việt · Majapahit · Ayutthaya · Malacca · colonial rule · independence (Indonesia, Vietnam and the Vietnam War, etc.)

### Africa
- **Nubia / Kush:** Kerma · Piye and the 25th Dynasty · Meroë
- **Aksum / Ethiopia:** Ezana · the Zagwe dynasty (Lalibela) · the Solomonic dynasty · Menelik II (Adwa 1896) · Haile Selassie
- **West Africa:** Ghana Empire · Mali (Sundiata Keita, Mansa Musa) · Songhai (Sunni Ali, Askia Muhammad) · Kanem-Bornu · the Benin Kingdom · the Oyo Empire · the Asante Empire · the Sokoto Caliphate
- **East and Southern Africa:** the Swahili coast (Kilwa) · Great Zimbabwe · the Kingdom of Kongo (Afonso I) · the Zulu Kingdom (Shaka)
- **Modern Africa:** the Atlantic slave trade · the Scramble for Africa and the Berlin Conference (1884–1885) · independence (Nkrumah, 1957) · apartheid and Mandela

### Americas
- **Mesoamerica:** Olmecs · Teotihuacan · the Maya (Tikal, Calakmul, Palenque's Pakal; the Classic Maya collapse) · Toltecs · the Aztec Empire (Itzcoatl, Moctezuma I, Moctezuma II) · the Spanish conquest (Cortés, 1519–1521)
- **Andes:** Caral · Chavín · Nazca · Moche · Tiwanaku · Wari · Chimú · the Inca (Pachacuti, Topa Inca, Huayna Capac, Atahualpa) · the Spanish conquest (Pizarro, 1532)
- **North America:** Paleo-Indians · Mississippian culture (Cahokia) · Ancestral Puebloans · the Haudenosaunee Confederacy · European colonies · the United States (Washington, Jefferson, Jackson, Lincoln and the Civil War, Theodore Roosevelt, Franklin D. Roosevelt; later presidents as brief entries) · Canada
- **Latin America (modern):** Spanish and Portuguese colonial rule · independence (Bolívar, San Martín; Brazil 1822) · the Mexican Revolution · 20th century

### Oceania
- The Lapita culture · Polynesian voyaging and settlement (including New Zealand c. 1250–1300) · Aboriginal Australia · the Māori · Hawaii (Kamehameha I) · European contact and colonization · modern Australia and New Zealand

---

## 15. Milestones, drops and acceptance criteria

The owner wants to **check the work as it comes**. Each drop ends with a short summary to the owner and a pause for feedback.

### M0 — Foundations (no drop; internal)
- Repo scaffold, tooling, schemas, `years.ts` with unit tests, content build + validation scripts, `DECISIONS.md`, `CONTENT_GUIDE.md`.
- Geodata prepared: Natural Earth base; historical-basemaps imported **only after the license question is answered** (Section 19); lane mapping table.
- **Accept when:** `npm run dev` shows an empty shell; `npm run validate` passes on sample content; year arithmetic tests pass (including the missing year 0).

### M1 — Drop 1: Viewer + Rome's Kingdom and Republic (753–27 BC)
- Full UI in the **Paradox style (6.0)**, with **character windows (6.8)** and portraits (7.6): layout, year control (always-visible draggable bottom timeline + top-right play/speed widget with speeds 1–5, typing a year, step buttons), lanes with LOD and the piecewise scale, map with snapshot borders + Rome keyframes up to 30 BC, markers (battles, sieges, cities, routes, monuments) for this period, reading panel with References and Fiction blocks, Explore and Story modes, crossovers (at least Carthage, Ptolemaic Egypt and Parthia as stub lanes so crossovers work), the meanwhile strip, search, filters, tags, deep links, keyboard shortcuts.
- Content: all entries in 13.1–13.4 with required sections, references and fiction; people per Section 20.8 (Drop 1), with the People sub-lane, People browser, Offices view and name linking working.
- **Accept when:** you can play from 753 BC to 27 BC and watch Rome grow on the map; Story mode walks every chapter in order with fly-to, territory highlighting and markers; every entry passes validation; `check-references.ts` shows no missing required categories; the owner has confirmed depth/length.

### M2 — Drop 2: The Empire (27 BC – AD 476)
- Content: all entries in 13.5–13.7, keyframes from AD 14 to 476, markers, crossovers (Parthia/Sasanians, Dacia, Goths, Huns, Vandals), Byzantium stub entries for 395–476, story endings with successor offers; people per Section 20.8 (Drop 2).
- **Accept when:** as M1, for the whole Roman story; the Rome story ends with successor options.

### M3 — Drop 3: World frame
- All lanes and entries in Section 14, with references, fiction, people (Section 20.8, Drop 3), tags, simple stories per lane (chapters = key rulers/turning points), successor links, lane mapping for snapshot borders.
- **Accept when:** you can play from prehistory to today with all lanes showing; every lane has an overview and its key rulers; all links resolve.

### M4 — Polish and local packaging
- Performance (smooth scrubbing with all lanes; initial load < 3 s from the local server; lazy-load lane content and geodata by time window), accessibility (keyboard navigation, focus states, contrast), About page (sources, data licenses, methodology, reliability notes), a reliable one-command local start (`npm start`), and optionally a desktop shortcut/launcher script for Windows/macOS/Linux. No public hosting.

### M5+ — Later stages (each started only when the owner asks)
- Deepen other regions one at a time (e.g. Byzantium 476–1453 in full depth, Greece, China…), with hand-made keyframes for each followed story.

### M6 — Themed threads
- Thread data model (`content/threads/`), Thread mode in the UI (like Story mode but crossing lanes), thread map layers (routes, spreading areas, moving fronts), and the first threads from Section 9.4, in the order the owner chooses.

---

## 16. Quality, verification and testing

- **Fact-checking pass for every drop:** after writing a batch of entries, re-check dates, names, numbers and claims against reliable references (scholarly works, the Oxford Classical Dictionary, the Cambridge Ancient History, reputable encyclopedias). Fix errors before the drop. Where a fact is uncertain, say so in the text.
- **Reference and fiction verification:** every book, documentary, video, film, series and game verified (Section 12.3). Spot-check 10% of each drop's items a second time. Re-check video links before each drop, since YouTube videos get removed or made private.
- **Map verification:** compare each keyframe visually against at least one reputable historical atlas map for that year; record the sources in the keyframe file.
- **Automated:** schema validation, referential integrity, year-utility unit tests, a Playwright smoke test (load, scrub, open an entry, run Story mode for 3 chapters, search) and screenshots of key views at 1440×900 and 1920×1080.
- **Visual check before each drop:** open the app, play through the period, step through Story mode, look at the map changes and the panel typography. Fix overlaps and unreadable labels.
- **People checks:** `check-people.ts` reports no unlinked names in a drop; spot-check 10% of person cards' dates and offices against Broughton/PIR/PLRE or equivalent.
- **No placeholder text** ("Lorem ipsum", "TODO" in content) in a drop. Empty sections say "Little is known." with a reason.

---

## 17. Licensing and attribution

- **historical-basemaps** (aourednik/historical-basemaps) is licensed **GPL-3.0**. **Resolved:** the whole project is licensed GPL-3.0 (owner's decision), so the data may be imported directly. Keep its attribution in the About page and README.
- **Natural Earth:** public domain.
- **Pleiades:** CC BY. Attribute it on the About page.
- **Ancient World Mapping Center data:** check the license before use.
- Metadata for books, documentaries, videos, films and games is factual. Do not copy publishers', broadcasters', studios' or stores' blurbs; write your own one-line notes. Do not copy or host covers, posters, thumbnails or screenshots: link to official pages instead. YouTube embeds (privacy-enhanced, click to load) are allowed. Never link to unofficial uploads or pirated copies.
- **Images (portraits, illustrations):** public domain, CC0, CC BY or CC BY-SA only, with full credit stored per image and shown on hover and on the About page (7.6). CC BY-SA images keep their license; note this in the README.
- **Fonts:** open licenses only (e.g. SIL Open Font License), bundled locally.
- **Paradox-style UI:** inspired by, never copied (6.0). Use no Paradox assets (graphics, icons, fonts, portraits, sounds, logos), and nothing that could be mistaken for an actual Paradox product.
- All history text is original writing.
- Put a full attribution list on the About page and in `README.md`.

---

## 18. Working agreements for the agent

1. **Ask when unsure about scope** (owner's explicit instruction). Examples of things to ask: adding a lane or many entries not listed here, changing the depth targets, changing the tech stack, licensing choices, anything that costs more than a few hours to undo.
2. **Do not ask** about things this plan already decides (Section 2).
3. Keep `DECISIONS.md` up to date: date, decision, reason, and alternatives considered.
4. Build in the drop order (Section 15). At the end of each drop, give the owner a short summary: what's in, what's out, known issues, and questions.
5. Commit in small, logical commits with clear messages (e.g. `content(rome): add Trajan`, `feat(map): keyframe diff highlighting`). The owner pushes.
6. Never fabricate books, documentaries, videos, films, games, quotations, numbers or sources. If something cannot be verified, leave it out or mark it as uncertain.
7. Write content in batches by era, and run the fact-checking pass per batch.
8. Keep the app working at every commit on the main branch (validation + build pass).

---

## 19. Open questions to raise with the owner (ask before or during M0)

1. ~~License~~ **Answered:** GPL-3.0.
2. ~~Local server details~~ **Answered:** Windows and Linux. Port: agent picks one and logs it.
3. ~~Tech stack~~ **Answered:** approved.
4. ~~Build output~~ **Answered:** generated at build time and gitignored. `npm start` rebuilds it when `content/` changes.
5. **After Drop 1:** is the depth/length of entries right (Section 11.3)?
6. ~~Prehistory date display~~ **Answered:** BC.
7. ~~People data imports~~ **Answered (for now):** no bulk import. Tier D records are created by hand as names come up while writing, and incomplete office lists are marked as incomplete (11.4). Lower tiers get short prose wherever information exists (20.2). The owner may revisit importing later.

---

## 20. People layer: making every historical name reachable

### 20.1 Goal

Kings and rulers are not enough. **Important figures, generals, senators, governors, client kings, local lords, writers, philosophers, religious figures, women of influence and rebels** must all be in the project. The owner's goal: **every historical name should be reachable somehow.** At the same time, the timeline must **not be overwhelmed**. The answer is **layered complexity**: every person exists in the data, but each is shown at a level of detail and visibility that matches their importance and the reader's zoom level.

### 20.2 Tiers of detail (how much is written)

| Tier | Who | What they get | Rome examples |
|---|---|---|---|
| **A — Full entry** | Rulers and the most important figures | Encyclopedic entry (Section 11.2 sections; 1,200–5,000 words) | Augustus, Julius Caesar, Hannibal, Constantine, Cicero |
| **B — Person entry** | Important non-rulers whose actions shaped events | 400–1,500 words: Overview · Life and career · Role in events · Offices held · Death · Legacy · Sources; plus references/fiction | Agrippa, Sejanus, Seneca, Agricola, Arminius, Boudica, Stilicho, Aetius |
| **C — Person card** | Everyone **named in any entry's text**, plus notable office-holders | 50–250 words: who they were, dates, offices, why they matter, which entries mention them | Verres (governor of Sicily), Quinctilius Varus, Suetonius Paulinus, Pontius Pilate (if not B), Calpurnius Piso |
| **D — Index record** | Office-holders from systematic lists (e.g. every consul) and other attested names | Structured data (name, dates, offices with years, family, sources) **plus a short prose `summary` (1–3 sentences) wherever anything is known beyond the bare data** (owner's decision). The app generates a compact card from the data ("Consul 59 BC with Julius Caesar") and shows the summary below it. Only names that are truly nothing more than a name in a list go without prose | The full *Fasti consulares*; known provincial governors; known tribunes and praetors where listed |

A person can be **promoted** from D → C → B → A later without changing their `id`, so links never break.

### 20.3 Visibility layers (how much is shown)

1. **Timeline lanes:** each civilization lane gets an expandable **People sub-lane**, collapsed by default. When expanded, it shows lifespan bars filtered by `importance` and zoom: zoomed out shows only tier A; a century view adds tier B; a decade view adds tier C. Tier D never draws as bars; it's reached through search, offices and cards. Cap density: if more bars would draw than fit, show the most important ones and a "+N more" chip that opens a list.
2. **Reading panel:** every entry has a **"People in this entry"** block listing everyone mentioned, grouped by role (rulers, generals, senators/politicians, governors, family, enemies/foreign figures, writers/thinkers, religious figures). Every name in the body text is a link (20.5). Clicking opens their **character window** (6.8); from there, *Open full entry* opens their entry in the panel.
3. **People browser** (new view, opened from the top bar): a searchable, filterable index of everyone. Filters: lane, period (year range), role/office, tier, gender, and the "alive in year X" toggle. Sort by name, birth, importance. This is where every name can always be found.
4. **Offices view (lists of office-holders):** for each lane, lists such as Roman consuls by year (*Fasti consulares*), dictators, censors, tribunes of note, praetorian prefects, and governors by province and period. Later lanes get their own (Chinese chancellors, Abbasid viziers, Ottoman grand viziers, Japanese shoguns, English/British prime ministers, popes, satraps, daimyō…). Each name links to its card.
5. **Year readout:** the "who ruled where" readout (6.2) can expand to show **"Who held office in this year"**: the consuls of the year, key governors, etc.
6. **Map:** with a province selected at a given year, show the known **governor** (and for later periods, local lords: satraps, dukes, daimyō, emirs) when the data has one. Client kings show on client-kingdom territories.
7. **Search:** includes every person of every tier, with alternative names (e.g. "Octavian", "Gaius Octavius", "Augustus" → one person).

### 20.4 Roman naming and disambiguation

- Roman names repeat endlessly (many "Publius Cornelius Scipio"s, many "Marcus Claudius Marcellus"es). Every person has a **unique id** and a **disambiguating label**: e.g. "Publius Cornelius Scipio Africanus (236–183 BC)" vs. "Publius Cornelius Scipio Aemilianus (185–129 BC)". Where a standard prosopographical number exists (RE number from Pauly-Wissowa, PIR², PLRE, DPRR id), store it.
- Store the name parts (praenomen, nomen, cognomen, agnomen) and the common English name ("Pompey", "Mark Antony") separately. Search matches all of them.
- Store family relations (father, mother, spouse(s), children, adoptive relations) as links. The panel can show a small **family tree** for dynasties and great families (Julii, Claudii, Cornelii Scipiones, Severans, Constantinians).

### 20.5 Linking names in the text

- In Markdown, link people with a short syntax, e.g. `[[p:scipio-africanus]]` or `[[p:scipio-africanus|Scipio]]` for custom display text. The build turns these into links, and the validator **fails the build if a link points to a person that doesn't exist.**
- **Every person named in entry text must be linked** on first mention in each section. `scripts/check-people.ts` scans for likely unlinked names (using the person index's names and alternative names) and reports them.
- When writing a Tier A/B entry, create a Tier C card (or D record) for every newly named person in the same commit.

### 20.6 Person data model

`content/people/<lane>/<id>.md` (Tier A/B/C: frontmatter + Markdown body) or `content/people/<lane>/index-<group>.yaml` (Tier D records, many per file):

```yaml
id: rome-p-agrippa
lane: rome
type: person
tier: B                    # A | B | C | D
importance: 4              # 1–5, drives visibility (20.3)
name: "Marcus Vipsanius Agrippa"
displayName: "Agrippa"
nameParts: { praenomen: Marcus, nomen: Vipsanius, cognomen: Agrippa }
altNames: []
born: { year: -63, approx: true }
died: { year: -12 }
gender: male
roles: [general, admiral, politician, builder]      # controlled vocabulary in content/roles.yaml
offices:                                            # structured; feeds the Offices view and year readout
  - { office: consul, lane: rome, start: -37, end: -37, colleague: rome-p-lucius-caninius-gallus }
  - { office: consul, lane: rome, start: -28, end: -28, colleague: rome-augustus }
  - { office: consul, lane: rome, start: -27, end: -27, colleague: rome-augustus }
  - { office: aedile, lane: rome, start: -33, end: -33 }
family:
  spouses: [rome-p-caecilia-attica, rome-p-claudia-marcella-major, rome-p-julia-elder]
  children: [rome-p-gaius-caesar, rome-p-lucius-caesar, rome-p-agrippina-elder, rome-p-agrippa-postumus]
epithet: null             # e.g. "Optimus Princeps", "the Great"
house: rome-house-vipsanii # gens / family / dynasty id (for emblem and family tree)
relations:                 # shown in the character window (6.8)
  - { type: ally, person: rome-augustus, note: "Lifelong friend and chief general of Augustus" }
  - { type: rival, person: rome-p-sextus-pompeius, note: "Defeated him at Naulochus, 36 BC" }
  - { type: enemy, person: rome-p-mark-antony, note: "Commanded the fleet at Actium, 31 BC" }
deeds:                     # trait-style highlights for the character window
  - { label: "Victor of Actium", entry: rome-battle-actium }
places: { born: "…", died: "…", governed: [], battles: [rome-battle-naulochus, rome-battle-actium] }
image:                     # optional; see 7.6. Omit when none → silhouette is used
  file: assets/portraits/rome-p-agrippa.webp
  kind: bust               # bust | statue | coin | fresco | mosaic | relief | painting | engraving | photograph | later-imaginary
  caption: "Marble bust, early 1st century AD, Louvre"   # verify before use
  source: "https://commons.wikimedia.org/wiki/File:…"
  author: "…"
  license: "CC BY-SA 4.0"
  verified: { date: …, method: "Commons file page" }
silhouette: { culture: roman, period: late-republic, role: general }   # fallback selector
ids: { re: "…", pir: "…", dprr: "…", wikidata: "Q…" }   # where verified
tags: [warfare, building-architecture, politics]
appearsIn: []              # generated by the build from text links; don't edit by hand
references: [ … ]          # optional for A/B
fiction: [ … ]             # optional, e.g. appearances in novels, films, games
confidence: high
---
## Overview
…
```

**Role vocabulary** (`content/roles.yaml`, extend as needed): ruler, co-ruler, usurper, heir, consul, dictator, censor, praetor, tribune, senator, governor, prefect, client-king, local-lord, general, admiral, soldier, rebel, diplomat, jurist, writer, historian, poet, philosopher, scientist, physician, architect, religious-leader, saint, heretic, priest/priestess, empress/queen, noblewoman, merchant, slave/freedman, gladiator, foreign-ruler, foreign-general.

**Character window:** every person, of every tier, opens in the character window described in 6.8. The fields above (`offices`, `roles`, `family`, `relations`, `deeds`, `places`, `image`) feed it directly.

### 20.7 Sources for comprehensive name coverage

- **Roman Republic:** T. R. S. Broughton, *The Magistrates of the Roman Republic* (the standard list of office-holders); the **Digital Prosopography of the Roman Republic (DPRR)**. Check DPRR's license and terms before importing anything.
- **Roman Empire:** *Prosopographia Imperii Romani* (PIR²); for 260–641, *The Prosopography of the Later Roman Empire* (PLRE). Lists of consuls and governors appear in standard reference works.
- **Wikidata (CC0)** can seed Tier D records (names, dates, positions held, family) at world scale. Every imported record must keep its Wikidata id, and its dates and offices must be checked against a scholarly source before a record is shown as fact. Mark unchecked imports `confidence: unverified` and hide them from the timeline (but keep them searchable, with a visible "unverified" label) until checked.
- Log every import in `DECISIONS.md` (source, date, count, license).

### 20.8 Scope by stage (minimum)

- **Drop 1 (Kingdom and Republic):** Tier B entries for the key figures in 20.9 up to 27 BC; a Tier C card for every person named in any Rome text; the **People sub-lane, People browser, Offices view and name linking working**; *Fasti consulares* for 509–27 BC: **no bulk import for now** (owner's decision). Add Tier D records by hand for consuls who come up while writing, and show the list's coverage in the Offices view (e.g. "140 of ~1,000 entered", per 11.4).
- **Drop 2 (Empire):** Tier B for the key figures in 20.9 from 27 BC to AD 476; Tier C for everyone named; consuls 27 BC – AD 476 as Tier D (added by hand as they come up, coverage marked, as in Drop 1); governors of major provinces where reliably known (e.g. Britannia, Syria, Judaea, Africa, Asia, Germania Inferior/Superior), as Tier D or C.
- **Drop 3 (World frame):** Tier C for every person named in world-frame entries; Tier D office lists only where cheap and reliable (e.g. Chinese emperors with their era names, popes, Japanese shoguns). Deeper prosopography for other lanes comes in later stages.
- If the volume grows far beyond these minimums (e.g. thousands of Tier D records from an import), **ask the owner first.**

### 20.9 Key figures for Tier B (Rome; minimum, add as needed)

- **Kingdom and early Republic:** Lucius Junius Brutus · Publius Valerius Publicola · Lucretia · Horatius Cocles · Gaius Mucius Scaevola · Cincinnatus · Gnaeus Marcius Coriolanus · Appius Claudius (decemvir) · Verginia · Marcus Furius Camillus · Brennus (Gallic leader) · Marcus Manlius Capitolinus · Appius Claudius Caecus · Manius Curius Dentatus · Pyrrhus of Epirus (crossover)
- **Expansion overseas:** Marcus Atilius Regulus · Gaius Duilius · Hamilcar Barca, Hasdrubal, Hannibal (crossover) · Quintus Fabius Maximus · Marcus Claudius Marcellus · Archimedes · Scipio Africanus · Masinissa · Philip V of Macedon · Titus Quinctius Flamininus · Antiochus III · Lucius Aemilius Paullus · Perseus of Macedon · Cato the Elder · Scipio Aemilianus · Polybius · Viriathus
- **Late Republic:** Cornelia (mother of the Gracchi) · Tiberius and Gaius Gracchus (if not A) · Jugurtha · Marius · Sulla · Marcus Livius Drusus · Mithridates VI · Lucullus · Quintus Sertorius · Spartacus · Crassus · Pompey · Cicero · Catiline · Cato the Younger · Publius Clodius Pulcher · Titus Annius Milo · Clodia · Vercingetorix · Ariovistus · Ptolemy XIII · Cleopatra VII (crossover) · Marcus Junius Brutus · Gaius Cassius Longinus · Mark Antony · Marcus Aemilius Lepidus · Fulvia · Octavia · Sextus Pompeius · Agrippa · Maecenas · Lucretius · Catullus · Sallust · Varro
- **Principate:** Livia · Julia the Elder · Drusus the Elder · Germanicus · Agrippina the Elder · Arminius · Publius Quinctilius Varus · Virgil · Horace · Ovid · Livy · Sejanus · Herod the Great · Pontius Pilate · Jesus of Nazareth (historical context entry, treated with scholarly neutrality) · Paul of Tarsus · Messalina · Agrippina the Younger · Seneca · Burrus · Gnaeus Domitius Corbulo · Boudica · Gaius Suetonius Paulinus · Caratacus · Poppaea Sabina · Petronius · Lucan · Josephus · Pliny the Elder · Pliny the Younger · Tacitus · Suetonius · Gnaeus Julius Agricola · Decebalus · Plutarch · Epictetus · Juvenal · Martial · Antinous · Simon bar Kokhba · Galen · Faustina the Younger · Avidius Cassius · Julia Domna · Plautianus · Papinian · Ulpian · Julia Maesa · Julia Mamaea
- **Crisis and late Empire:** Shapur I (crossover) · Odaenathus · Zenobia · Postumus · Plotinus · Cyprian of Carthage · Helena · Crispus · Fausta · Eusebius of Caesarea · Arius · Athanasius · Lactantius · Ambrose of Milan · Symmachus · Ausonius · Ammianus Marcellinus · Fritigern · Augustine of Hippo · Jerome · Hypatia · Stilicho · Alaric I · Galla Placidia · Ataulf · Flavius Constantius · Aetius · Bonifatius · Attila · Gaiseric · Pope Leo I · Ricimer · Orestes · Odoacer · Sidonius Apollinaris

## 21. Appendix: seed lists for Rome — references and fiction (each item must be verified before use)

These are starting points recalled during scoping. **Each one must still be verified** (Section 12.2) before it is added to the catalog. Drop any title that cannot be verified, and add others as research turns them up.

### 21.1 Ancient sources (with typical passages)
- **Livy**, *Ab Urbe Condita* — books 1 (kings), 2–10 (early Republic), 21–30 (Second Punic War), 31–45 (eastern wars); *Periochae* for the lost books. Translations: Penguin, Oxford World's Classics, Loeb.
- **Polybius**, *Histories* — Punic Wars, the Roman constitution (book 6), Macedonian wars.
- **Dionysius of Halicarnassus**, *Roman Antiquities* — kings and early Republic.
- **Plutarch**, *Parallel Lives* — Romulus, Numa, Publicola, Coriolanus, Camillus, Fabius Maximus, Marcellus, Cato the Elder, Flamininus, Aemilius Paullus, Tiberius and Gaius Gracchus, Marius, Sulla, Sertorius, Lucullus, Crassus, Pompey, Caesar, Cato the Younger, Cicero, Brutus, Antony, Galba, Otho.
- **Appian**, *Roman History* (the Punic, Iberian, Syrian and Mithridatic books; *Civil Wars*).
- **Sallust**, *The War with Catiline*; *The War with Jugurtha*.
- **Julius Caesar**, *The Gallic War*; *The Civil War*.
- **Cicero**, speeches (e.g. *Against Catiline*, *Philippics*) and letters.
- **Augustus**, *Res Gestae Divi Augusti*.
- **Velleius Paterculus**, *Roman History*.
- **Tacitus**, *Annals*; *Histories*; *Agricola*; *Germania*.
- **Suetonius**, *The Twelve Caesars* (Julius Caesar to Domitian).
- **Josephus**, *The Jewish War*.
- **Pliny the Younger**, *Letters* (book 10, correspondence with Trajan); *Panegyricus*.
- **Cassius Dio**, *Roman History* (many books lost or surviving as epitomes; key for 69 BC – AD 229).
- **Marcus Aurelius**, *Meditations*.
- **Herodian**, *History of the Empire after Marcus*.
- ***Historia Augusta*** (117–284; flag as unreliable).
- **Aurelius Victor**, *De Caesaribus*; **Eutropius**, *Breviarium*.
- **Lactantius**, *On the Deaths of the Persecutors*.
- **Eusebius**, *Ecclesiastical History*; *Life of Constantine*.
- **Ammianus Marcellinus**, *Res Gestae* (353–378).
- **Julian**, *Works* (letters, orations, *Misopogon*).
- **Zosimus**, *New History*.
- **Orosius**, *Seven Books of History against the Pagans*.
- **Priscus**, fragments (embassy to Attila).
- **Jordanes**, *Getica*.
- **Sidonius Apollinaris**, *Letters* and poems.
- **Procopius**, *Wars* (for the end of the West and successors).
- Free online: LacusCurtius (Bill Thayer's site, many Loeb translations in the public domain), Perseus Digital Library, Project Gutenberg, Internet Classics Archive.

### 21.2 Scholarly
- T. J. Cornell, *The Beginnings of Rome* (1995)
- Gary Forsythe, *A Critical History of Early Rome* (2005)
- W. V. Harris, *War and Imperialism in Republican Rome, 327–70 BC* (1979)
- Adrian Goldsworthy, *The Punic Wars* (2000; later *The Fall of Carthage*)
- J. F. Lazenby, *Hannibal's War* (1978); *The First Punic War* (1996)
- Ronald Syme, *The Roman Revolution* (1939)
- Erich S. Gruen, *The Last Generation of the Roman Republic* (1974)
- Robin Seager, *Pompey the Great* (2nd ed. 2002)
- Matthias Gelzer, *Caesar: Politician and Statesman* (English translation 1968)
- Barbara Levick, *Tiberius the Politician*; *Claudius*; *Vespasian*
- Anthony A. Barrett, *Caligula: The Corruption of Power* (later revised as *Caligula: The Abuse of Power*)
- Josiah Osgood, *Claudius Caesar: Image and Power in the Early Roman Empire* (2011)
- Miriam T. Griffin, *Nero: The End of a Dynasty* (1984)
- Edward Champlin, *Nero* (2003)
- Brian W. Jones, *The Emperor Domitian* (1992)
- John D. Grainger, *Nerva and the Roman Succession Crisis of AD 96–99* (2003)
- Julian Bennett, *Trajan: Optimus Princeps* (1997)
- Anthony R. Birley, *Hadrian: The Restless Emperor* (1997); *Marcus Aurelius: A Biography*; *Septimius Severus: The African Emperor*
- Olivier Hekster, *Commodus: An Emperor at the Crossroads* (2002)
- Pat Southern, *The Roman Empire from Severus to Constantine* (2001); *Empress Zenobia*
- David S. Potter, *The Roman Empire at Bay, AD 180–395* (2004); *Constantine the Emperor* (2012)
- J. F. Drinkwater, *The Gallic Empire* (1987)
- Alaric Watson, *Aurelian and the Third Century* (1999)
- Stephen Williams, *Diocletian and the Roman Recovery* (1985)
- Timothy D. Barnes, *Constantine and Eusebius* (1981)
- Noel Lenski, *Failure of Empire: Valens and the Roman State in the Fourth Century AD* (2002)
- G. W. Bowersock, *Julian the Apostate* (1978)
- Stephen Williams and Gerard Friell, *Theodosius: The Empire at Bay* (1994)
- Peter Heather, *The Fall of the Roman Empire: A New History* (2005)
- Bryan Ward-Perkins, *The Fall of Rome and the End of Civilization* (2005)
- Guy Halsall, *Barbarian Migrations and the Roman West, 376–568* (2007)
- Kyle Harper, *The Fate of Rome: Climate, Disease, and the End of an Empire* (2017)
- Michael Kulikowski, *Rome's Gothic Wars* (2007); *Imperial Triumph* (2016); *The Tragedy of Empire* (2019)
- Christopher Kelly, *The End of Empire: Attila the Hun and the Fall of Rome* (2008)
- Fergus Millar, *The Emperor in the Roman World* (1977)
- Richard Duncan-Jones, *Money and Government in the Roman Empire* (1994)
- Walter Scheidel, Ian Morris and Richard Saller (eds.), *The Cambridge Economic History of the Greco-Roman World* (2007)
- Edward N. Luttwak, *The Grand Strategy of the Roman Empire* (1976; note the debate around it)
- *The Cambridge Ancient History*, 2nd ed., vols. VII.2–XIV (cite relevant chapters)

### 21.3 Popular history
- Mary Beard, *SPQR: A History of Ancient Rome* (2015); *Emperor of Rome* (2023)
- Tom Holland, *Rubicon* (2003); *Dynasty* (2015); *Pax* (2023)
- Mike Duncan, *The Storm Before the Storm* (2017)
- Edward J. Watts, *Mortal Republic* (2018)
- Richard Miles, *Carthage Must Be Destroyed* (2010)
- Adrian Goldsworthy, *Caesar: Life of a Colossus* (2006); *Augustus* (2014); *Pax Romana* (2016); *How Rome Fell* (US title; UK: *The Fall of the West*) (2009)
- Barry Strauss, *The Spartacus War* (2009); *The Death of Caesar* (2015); *Ten Caesars* (2019)
- Anthony Everitt, *Cicero* (2001); *Augustus* (2006); *Hadrian and the Triumph of Rome* (2009)
- Edward Gibbon, *The History of the Decline and Fall of the Roman Empire* (1776–1789; classic, dated in places, public domain)
- Chris Scarre, *Chronicle of the Roman Emperors* (1995; reference)

### 21.4 Documentaries (References)
- *Meet the Romans with Mary Beard* (BBC Two, 2012; 3 episodes) — everyday life in imperial Rome
- *Pompeii: Life and Death in a Roman Town* (Mary Beard, BBC, 2010)
- *Caligula with Mary Beard* (BBC Two, 2013)
- *Mary Beard's Ultimate Rome: Empire Without Limit* (BBC Two, 2016; 4 episodes)
- *Rome's Lost Empire* (Dan Snow, BBC One, 2012) — satellite archaeology of the provinces
- *Ancient Rome: The Rise and Fall of an Empire* (BBC One, 2006; 6 episodes; **docudrama**) — the Gracchi, Caesar, Nero, the Jewish revolt, Constantine, the fall
- *Hannibal* (BBC, 2006; **docudrama**, a.k.a. *Hannibal: Rome's Worst Nightmare*)
- *Colosseum: Rome's Arena of Death* (BBC, 2003; **docudrama**)
- *Pompeii: The Last Day* (BBC, 2003; **docudrama**)
- *Roman Empire* (Netflix, 2016–2019; **docudrama**; seasons on Commodus, Julius Caesar, Caligula)
- *The Roman Empire in the First Century* (PBS, *Empires* series, 2001)
- *Engineering an Empire: Rome* (History Channel, 2005)
- *Terry Jones' Barbarians* (BBC Two, 2006) — Rome seen from its enemies; deliberately provocative, note this

### 21.5 Videos, lectures and podcasts (References)
- **Podcast:** Mike Duncan, *The History of Rome* (2007–2012; about 180 episodes, founding to 476). This is the best single match for the Rome story.
- **Podcast:** *Emperors of Rome* (La Trobe University) — an episode series per emperor, with academic guests
- **Podcast:** *The Rest Is History* (Tom Holland and Dominic Sandbrook) — many Rome episodes; pick the specific episodes
- **Podcast:** Paul Cooper, *Fall of Civilizations* — episode on Roman Britain
- **Lecture course:** Garrett G. Fagan, *The History of Ancient Rome* (The Great Courses, 48 lectures)
- **Lecture course:** Garrett G. Fagan, *Emperors of Rome* (The Great Courses)
- **Lecture course:** Kenneth W. Harl, *Rome and the Barbarians* (The Great Courses)
- **Lecture course (free, YouTube):** Yale Open Courses — Diana E. E. Kleiner, *Roman Architecture*; Paul Freedman, *The Early Middle Ages, 284–1000* (covers late Rome and the fall)
- **YouTube:** *Historia Civilis* — the Late Republic, Caesar's campaigns, Senate politics (well researched; strong on 70–44 BC)
- **YouTube:** *Kings and Generals* — animated campaigns and battles
- **YouTube:** *Invicta* — Roman military history, legions, equipment
- **YouTube:** *toldinstone* (Garrett Ryan, PhD) — Roman daily life, myths and misconceptions
- **YouTube:** *Overly Sarcastic Productions* — light, humorous summaries (note: entertaining, simplified)

### 21.6 Fiction: novels
Exclude pornography and erotica (12.2). Mainstream historical novels are fine.

- Robert Graves, *I, Claudius* (1934) and *Claudius the God* (1934)
- Colleen McCullough, *Masters of Rome* series (*The First Man in Rome*, 1990 … *Antony and Cleopatra*, 2007)
- Steven Saylor, *Roma* (2007), *Empire* (2010); the *Roma Sub Rosa* mysteries
- Robert Harris, *Imperium* (2006), *Lustrum* (US: *Conspirata*, 2009), *Dictator* (2015); *Pompeii* (2003)
- Marguerite Yourcenar, *Memoirs of Hadrian* (trans. Grace Frick, 1954)
- Gore Vidal, *Julian* (1964)
- John Williams, *Augustus* (1972)
- Allan Massie, *Augustus* (1986), *Tiberius*, *Caesar*, *Antony*, *Nero's Heirs*, *Caligula*
- Lindsey Davis, the *Falco* series (from *The Silver Pigs*, 1989)
- Conn Iggulden, *Emperor* series (Julius Caesar)
- Ben Kane, *Hannibal* series; *Spartacus* series
- Ross Leckie, *Hannibal* (1995); *Scipio* (1998)
- Howard Fast, *Spartacus* (1951)
- Arthur Koestler, *The Gladiators* (1939)
- Thornton Wilder, *The Ides of March* (1948)
- Henryk Sienkiewicz, *Quo Vadis* (English translations; Nero)
- Lew Wallace, *Ben-Hur* (1880)
- Edward Bulwer-Lytton, *The Last Days of Pompeii* (1834)
- Simon Scarrow, *Eagles of the Empire* series (Claudian Britain onward)
- Harry Sidebottom, *Warrior of Rome* series (third century)
- Ruth Downie, *Medicus* series (Hadrianic Britain)
- Kate Quinn, *Mistress of Rome* (2010) and sequels

### 21.7 Fiction: movies and TV series
- *Spartacus* (film, 1960, Stanley Kubrick) — Spartacus' revolt, 73–71 BC
- *Ben-Hur* (film, 1959, William Wyler) — Judaea under Tiberius
- *Quo Vadis* (film, 1951, Mervyn LeRoy) — Nero and the fire of 64
- *Julius Caesar* (film, 1953, Joseph L. Mankiewicz; Shakespeare's play)
- *Cleopatra* (film, 1963, Joseph L. Mankiewicz) — Caesar, Antony, Actium
- *The Fall of the Roman Empire* (film, 1964, Anthony Mann) — Marcus Aurelius and Commodus
- *Gladiator* (film, 2000, Ridley Scott) — Marcus Aurelius and Commodus (accuracy: loose); *Gladiator II* (2024; very loose: Geta and Caracalla)
- *The First King* (*Il primo re*, film, 2019, Matteo Rovere; Archaic Latin with English subtitles) — Romulus and Remus
- *Centurion* (film, 2010, Neil Marshall) and *The Eagle* (film, 2011, Kevin Macdonald) — Roman Britain and the Ninth Legion legend
- *Agora* (film, 2009, Alejandro Amenábar) — Hypatia and Alexandria, c. 391–415
- *The Last Legion* (film, 2007) — Romulus Augustulus, 476 (accuracy: fantastical)
- *Pompeii* (film, 2014, Paul W. S. Anderson) — eruption of 79 (accuracy: loose)
- *I, Claudius* (TV series, BBC, 1976) — from Augustus to Claudius, after Graves' novels
- *Rome* (TV series, HBO/BBC, 2005–2007) — 52–30 BC, Caesar to Octavian
- *Spartacus* (TV series, Starz, 2010–2013) — accuracy: loose
- *Domina* (TV series, Sky, 2021–2023) — Livia
- *Those About to Die* (TV series, Peacock, 2024) — Vespasian and Titus, the Colosseum (accuracy: loose)
- *Masada* (TV miniseries, 1981) — the siege of Masada, AD 73/74
- *Barbarians* (TV series, Netflix, 2020–2022; German with English dub/subtitles) — Arminius and the Teutoburg Forest, AD 9
- *Romulus* (TV series, Sky Italia, 2020–2022; Archaic Latin with English subtitles) — founding era

### 21.8 Fiction: video games (trivia)
- *Rome: Total War* (2004, Creative Assembly) and expansions *Barbarian Invasion* (2005; late empire) and *Alexander* (2006); *Total War: Rome Remastered* (2021)
- *Total War: Rome II* (2013, Creative Assembly) — main campaign from 272 BC; campaign packs: *Caesar in Gaul*, *Hannibal at the Gates* (Second Punic War), *Imperator Augustus* (Second Triumvirate), *Rise of the Republic* (early Republic), *Empire Divided* (AD 190s–3rd-century crisis)
- *Total War: Attila* (2015, Creative Assembly) — from AD 395, the fall of the West, Huns
- *Imperator: Rome* (2019, Paradox Development Studio) — grand strategy from 304 BC
- *Expeditions: Rome* (2022, Logic Artists) — tactical RPG in the Late Republic
- *Assassin's Creed Origins* (2017, Ubisoft) — Ptolemaic Egypt c. 49–43 BC, Caesar, Cleopatra and the assassination of Caesar
- *Hegemony Rome: The Rise of Caesar* (2014, Longbow Games) — Caesar's Gallic War
- *Praetorians* (2003, Pyro Studios; *Praetorians – HD Remaster*, 2020) — Caesar's campaigns
- *Shadow of Rome* (2005, Capcom, PS2) — conspiracy around Caesar's assassination (accuracy: fantastical)
- *Ryse: Son of Rome* (2013, Crytek) — Nero era, Britain (accuracy: fantastical)
- *Caesar III* (1998, Impressions Games), *Caesar IV* (2006), *Grand Ages: Rome* (2009) — Roman city-builders (general period)
- *Age of Empires: The Rise of Rome* (1998); *Age of Empires II: Definitive Edition – Return of Rome* (2023) — Roman campaigns
- *Civilization* series (Firaxis) — Rome as a playable civilization (generic; trivia)

### 21.9 Examples beyond Rome (for the world frame; verify before use)
- **Documentaries:** *The World at War* (ITV, 1973–1974); Ken Burns, *The Civil War* (PBS, 1990); Ken Burns and Lynn Novick, *The Vietnam War* (PBS, 2017); *Apocalypse: The Second World War* (2009); *Civilisations* (BBC, 2018); Niall Ferguson, *The Ascent of Money* (2008; ideal for the money thread)
- **Movies and TV:** *Lawrence of Arabia* (1962); *Kingdom of Heaven* (2005); *Apocalypto* (2006; accuracy: mixed); *Lincoln* (2012); *The Last Emperor* (1987); *Schindler's List* (1993); *Saving Private Ryan* (1998); *Dunkirk* (2017); *Oppenheimer* (2023); *Napoleon* (2023; accuracy: loose); *Braveheart* (1995; accuracy: loose); *Shōgun* (FX, 2024; fictionalized Sengoku politics); *Vikings* (History, 2013–2020; loose)
- **Video games:** *Assassin's Creed Odyssey* (Peloponnesian War), *Valhalla* (Viking England), *Unity* (French Revolution), *III* (American Revolution), *Shadows* (Sengoku Japan); *Ghost of Tsushima* (Mongol invasion of 1274); *Kingdom Come: Deliverance* (Bohemia, 1403) and *Kingdom Come: Deliverance II* (2025); *Total War: Three Kingdoms*, *Shogun 2*, *Medieval II*, *Napoleon*, *Pharaoh* (Bronze Age collapse); *Crusader Kings III*, *Europa Universalis IV*, *Victoria 3*, *Hearts of Iron IV*; *Battlefield 1* (WWI); *Red Dead Redemption 2* (American frontier, 1899; mostly invented)
