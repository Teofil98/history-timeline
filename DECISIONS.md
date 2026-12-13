# Decisions

Implementation decisions made while building the project, as `PLAN.md` §18 asks. Each one gives the date, the decision, the reason and the alternatives considered. Owner decisions are recorded in `PLAN.md` §2 and §19; this file covers the agent's choices.

## 2026-12-12 — M0 Foundations

### Stack and tooling
- **UI framework: Svelte 5** (runes), on Vite 8 + TypeScript.
  *Why:* the interface needs many stateful floating windows (reading panel, character windows, ledgers, tooltips). Svelte compiles to small, fast code without a virtual DOM and keeps components short.
  *Alternatives:* vanilla TypeScript (too much hand-written DOM bookkeeping for this many windows); Preact (fine, but more runtime and boilerplate for the same result).
- **Fonts:** Cinzel (display) and EB Garamond (body), both SIL Open Font License, bundled through the `@fontsource` packages, so they work offline.
- **Scripts run with `tsx`**, so they are TypeScript without a separate compile step.
- **Playwright is deferred to M1.** It needs a browser download, and M0 has no UI to test yet. The M0 screenshot check used the system's headless Chromium.
- **Lint and format:** ESLint (flat config, typescript-eslint, eslint-plugin-svelte) and Prettier. Content and geodata are excluded from formatting.
- **`markdown-it` bundles its own types** (v15), so `@types/markdown-it` is not installed.

### Running locally
- **`npm start`** runs `scripts/start.ts`, plain Node so it behaves the same on Windows and Linux. It (1) rebuilds `public/data` if anything in `content/`, `schemas/`, `geo/`, `scripts/` or the year utilities changed (compared by content hash), (2) rebuilds `dist/` if the app or the data changed, then (3) serves `dist/` with `vite preview` and opens the browser.
- **Ports:** `npm start` uses **4173**; `npm run dev` uses **5173**. If a port is taken, Vite moves to the next free one and prints it.
- **`public/data/` is gitignored** (owner's decision). `npm start`, `npm run dev` and `npm run build` all regenerate it.
- **License id:** `GPL-3.0-only` in `package.json`, matching the owner's "GPL-3.0". The full text is in `LICENSE`.

### Years and dates
- **Prehistory uses BC** (owner's decision). Numbers of 10,000 and above get a thousands separator ("10,000 BC", "c. 300,000 BC"); smaller ones don't ("3000 BC"), following common style.
- **A typed "-44" means 44 BC** (historical numbering, matching the data), not the astronomical year −44.
- **Continuous timeline positions use astronomical numbering** (`toAstro`/`fromAstro` in `src/util/years.ts`), so scrubbing and scale maths are plain subtraction. Only display and data use historical years.
- **Traditional dates** render as "753 BC (traditional date)".

### Content format
- **YAML is parsed with the YAML 1.2 core schema**, also for Markdown frontmatter. Dates like `2026-12-12` stay strings, and `no`/`yes` stay strings.
- **Link syntax:** `[[p:person-id]]` or `[[p:person-id|text]]` for people, and `[[e:entry-id]]` or `[[e:entry-id|text]]` for entries. The validator fails the build on links that don't resolve. Raw HTML in Markdown is disabled; the browser sanitizes again with DOMPurify.
- **Tier A people have two files:** the person record (`content/people/<lane>/`) with `entry:`, and the full entry (`content/entries/<lane>/`) with `person:`. The validator checks that each points to the other. This keeps one person model for the character window while long entries stay with the other entries.
- **Office-holders are listed on person records, not in the office files.** `content/offices/<lane>.yaml` defines the offices; the Offices view builds year-by-year lists from the people's `offices:`. Each holding is written once. `holdersPerYear` lets the app show list coverage (e.g. "140 of ~1,000 consuls").
- **Tier D records** live in `content/people/<lane>/index-*.yaml`, with an optional `summary` field for the short prose the owner asked for.
- **References and fiction share one id namespace**, so an id can never be ambiguous. Entries and people may not share an id either.
- **Routes are markers** (`type: route` with `waypoints:` in YAML) rather than separate GeoJSON files, so all markers validate the same way. The app turns them into lines.
- **Keyframe files are named by signed year:** `geo/keyframes/rome/-753.geojson`, `geo/keyframes/rome/117.geojson`.

### Schema additions beyond the plan's examples
- **Entry types** add `overview`, `economy` and `institution` (for lane overviews, the economy entries and "how the Republic worked").
- **`completeness` / `completenessNote`** on entries, people, lanes and offices (owner's rule, `PLAN.md` §11.4).
- **`confidence: unverified`**, for imported or not yet checked records (§20.7).
- **Roles** add `builder`, `reformer`, `martyr` (named in §6.8) and `legendary` (for figures like Romulus). Role ids are kebab-case, so "priest/priestess" is `priest`, "empress/queen" is `empress-queen`, and "slave/freedman" is `slave-freedman`.
- **Keyframe features** carry `status: core | province | client | ally | breakaway`, which drives the lighter fills for allies and clients (§7.3) and the three blocs of AD 271.

### Validation rules (how the plan's rules are enforced)
- **Required sections** (§11.2) are enforced for `full` and `partial` entries. Ruler headings are: Overview · Background and rise to power · Reign and domestic politics · Wars and foreign policy · Economy, finance and coinage · Law and administration · Building and culture · Religion · Family and succession · Death · Legacy and historiography · Sources and reliability. Sieges use "The siege" instead of "The battle". Lane overviews use the period headings.
- **`brief` entries** need an Overview, and the validator warns outside 150–400 words.
- **`planned` entries and people must have no body text.** They exist so the timeline can show the gap.
- **Placeholder text** (TODO, TBD, FIXME, XXX, lorem ipsum) fails the build anywhere in content.
- **Word-count targets** are warnings, not errors (Tier C 50–250, Tier B 400–1,500).
- **A child entry that runs outside its parent's span** is a warning, not an error (co-emperors and usurpers really do this).

### Lanes
- **36 lanes in 10 groups, following `PLAN.md` §14.** All are `completeness: planned` for now. Lane start/end dates are approximate drawing frames; entries carry the precise dates.
- **Dynasties stay inside their region's lane:** Parthia and the Sasanians are in `persia`, and Ptolemaic Egypt is in `egypt`. Crossovers therefore point to `lane: persia` / `lane: egypt`, not to separate `parthia` lanes as in the plan's example. `carthage`, `egypt` and `persia` are marked as stub lanes for Drop 1.
- **"Modern Africa"** is its own lane (`africa-modern`), because §14 lists it as a separate block.
- **Open:** Drop 2 needs crossovers to Dacia, the Goths and the Vandals, which have no lane in §14. I'll ask the owner before M2 whether to add lanes for them or to treat them as entries in other lanes.

### Geodata
- **Natural Earth** (public domain): 50m land, lakes (scalerank ≤ 3) and rivers (scalerank ≤ 5) for the world view, plus 10m land for zooming in. Simplified with mapshaper into TopoJSON in `geo/base/` (1.2 MB).
- **historical-basemaps** (GPL-3.0): the 54 snapshots listed in the dataset's `index.json` (from 123,000 BC to AD 2010), simplified to 12% into `geo/historical-basemaps/<year>.topo.json` (6.2 MB in total). Five files in the repository are not in its index (1871, 1872, 1873, 1879, 2012) and are skipped for now. The dataset's year `-1` is read as 1 BC.
- **Only simplified outputs are committed.** Raw downloads sit in `geo/.cache/` (gitignored), and `npm run prepare-geo` reproduces everything.
- **`geo/lane-mapping.yaml`** maps 163 polygon names to lanes, a first pass over the main states of each lane, to be extended in M3. The validator checks that every name exists in the dataset and is mapped only once.
- **The shaded-relief raster is deferred to M1**, where the painted map look is built.

## 2026-12-13 — M1 Drop 1: interface and the Kingdom

### Interface
- **Svelte 5 with runes.** Shared state lives in `.svelte.ts` modules (`src/state/app.svelte.ts`, `src/data/store.svelte.ts`); navigation actions are in `src/state/nav.svelte.ts`. The map draws on two canvases (base and overlay) in a fixed world space (Equal Earth fitted to 4,096 units) under one d3-zoom transform.
- **Shaded relief** is a pre-projected tile pyramid (levels 0–4, 512 px WebP tiles; level 4 only over Europe, North Africa and western Asia), recoloured per map mode with a canvas `filter`.
- **Snapshot rule:** the borders shown are the latest historical-basemaps snapshot at or before the current year; the map says which ("snapshot of 700 BC (nearest available)"). A lane's hand-made keyframe replaces its snapshot polygons.
- **Polygon winding:** keyframe files follow GeoJSON (RFC 7946, exterior rings anticlockwise). The loader rewinds rings for d3-geo, which needs the opposite.
- **Markers declutter:** capitals first, then the open entry's markers, battles, cities, monuments. Overlapping markers fold into their neighbour ("+n") and fan out on a ring with leader lines when zoomed in. Monuments inside Rome (all within about 1 km) can only be told apart this way, because the world map's maximum zoom is 64×. A city inset map would be the real fix; it is not planned yet.
- **Speeds 1–5** are rates in timeline units (piecewise scale), so a speed feels the same in prehistory and in the Roman period: 1, 5, 20, 50, 200 units per second.
- **Character windows** open beside the window that was clicked; a family member's window opens next to the current one.
- **Statesman entries** (`type: person`, e.g. Cicero) need the ruler headings (§11.2) and draw in the People sub-lane, not as bars.
- **Glossary terms** are linked as `[[t:id]]` and defined in `content/glossary.yaml`; they show as tooltips.
- **Port 4174** is used only for my visual checks (`vite preview`); `npm start` uses 4173.

### Content (the Kingdom batch)
- **Twelve entries at full depth:** the lane overview, the Kingdom, the founding, the seven kings, the fall of the monarchy and the Etruscan influence, 1,100–1,950 words each (about 18,400 in total). The kings are written as "very short reign / poorly documented" rulers with every heading present; the length sits at the top of or above that band (400–1,000) because tradition says a lot about them even if little is history. **This is the depth to check before the Republic is written.**
- **Confidence:** the first four kings, the founding and the Kingdom period are `legendary`; the Tarquins, Servius and the fall of the monarchy are `low`; the Etruscan entry is `medium`.
- **Map views** for entries inside Rome use zoom 64 (the maximum); entries about Latium use 28–36.
- **Keyframes** for 753 BC (a schematic 8 km radius round the Palatine, `low`) and 509 BC (about 800 km², after Beloch's estimate, `low`). Rome's leadership of the Latins in 509 BC is hegemony, not territory, and is not drawn.
- **Portraits:** eleven public-domain woodcut medallions from Guillaume Rouillé's *Promptuarii Iconum Insigniorum* (Lyon, 1553; Lucretia from the 1581 French edition), labelled "later imaginary depiction". Stored as one 384 px WebP each (the sources are about 400 px, so no 512 px copy). No Romulus or Brutus image was found; they use silhouettes.
- **People:** Tier A records for the seven kings; Tier B entries for Lucius Junius Brutus and Lucretia; 30 Tier C cards; Tier D records for minor names. Key figures of later batches who are mentioned now (Livy, Polybius, Plutarch, Varro, Horatius Cocles…) get **planned Tier B records with a summary**, and the statesmen with stub entries get planned Tier A records. Emperors mentioned in passing are **Tier D placeholders** in `index-later.yaml`, to be promoted with the same id in Drop 2.
- **Greek figures** mentioned in Roman texts go into the `greece` lane (`greece-p-…`), Cleopatra into `egypt`.
- **Not added (could not verify):** the Italian TV series *Romulus* (no verified English release), any documentary or video game specifically about the kings. *Il primo re* is included: TMDB lists a UK DVD release (2020, BBFC 18) of the Latin-language film, which must be subtitled.

## 2026-12-13 — Owner feedback on Drop 1 (first look)

The owner confirmed the writing depth of the Kingdom batch. Fixes and additions from the first look:
- **Sharper relief when zoomed in.** Relief levels 5–7 add hill shading from Terrain Tiles (AWS Open Data) to Natural Earth's colours: level 5 over the Roman world, 6 over the Mediterranean core, 7 over Italy. The fine shading is applied as a ratio to a shading computed at Natural Earth's own resolution, so the look does not jump between levels. The map loads a coarser tile wherever a finer level has no coverage. Adds about 7 MB to the repository. Rome itself is still only about 10 px across at maximum zoom: a city inset map is the real fix, not yet planned.
- **Windows stay inside the screen** (height limited to the space below their top edge), and scrolling inside a window no longer scrolls the panel underneath.
- **Step buttons** are labelled −100 −10 −1 +1 +10 +100. The timeline zooms in to about three months, with month ticks.
- **Dates inside a year.** Time positions now include month and day where an entry has them (a plain 365-day year; it places events, it is not a calendar converter). Jumping to a dated event shows the full date ("21 April 753 BC"); otherwise the readout is as precise as the timeline zoom.
- **Story playback stops at events.** In Story mode, Play runs time to the next chapter's date, stops, and opens that chapter. A chapter that starts earlier than the current one (an era or theme) is moved to at once. Explore-mode playback does not stop.
- **Places.** A gazetteer (`content/places/*.yaml`, linked as `[[l:id]]`) gives every hill, town, river and region a tooltip with a short description; clicking flies the map there and drops a pin. Coordinates are from Pleiades. Places whose site is unknown (Caenina, Apiolae, Politorium, Suessa Pometia) have no location and say so. The validator now also checks `[[t:]]` and `[[l:]]` links.
- **Wars and battles** get their own entries and map markers as they come (already in the plan).

## 2026-12-13 — Owner feedback on Drop 1 (second look)

- **Detailed relief over the whole ancient Near East and Mediterranean.** Thrace was still soft at full zoom (level 6 only) and Kush had no detail at all (south of level 5, so level 4 stretched about 9×, with a visible edge at 22°N). The detail levels now cover: level 5 the same region as level 4 (25°W–95°E, 0–66°N), level 6 Europe, North Africa, the Near East and Persia (15°W–75°E, 5–60°N), level 7 the Mediterranean, the Nile to Meroe and Mesopotamia (10°W–50°E, 14–52°N). All-sea tiles are skipped (the coarser level shows through). The generator works in blocks of 6×6 tiles so memory stays bounded. Cost: the relief grows from about 14 MB to 42 MB in the repository (levels 5–7: 2,332 tiles, 38 MB); the elevation download cache is about 1.1 GB and is not committed. Further regions (India, China, the Americas) get the same treatment when their lanes are written.
- **Map labels for lanes made of several states.** The snapshot borders name real states (Assyria, Babylonia, Elam in 700 BC), not the lane. Labels of lane states now take priority over unmapped peoples (Assyria and Babylonia were hidden behind the Arameans' label), and each lane's main state (the first of its names in `geo/lane-mapping.yaml` on the map) carries the lane name in small italics underneath, e.g. ASSYRIA / *Mesopotamia*.
- **`#map=lon,lat,zoom`** in the URL shows a given map view (for checking and sharing; it is not written back).
- **Story playback also stops at wars, battles, sieges and events** of the story's lane that fall between two chapters: it opens that entry and flies to it, and the chapter stays the same.
- **Starting a story begins at chapter 1** (or where the reader left that story in this session). It used to start at the chapter containing the current year, which sent a reader at 753 BC straight to Romulus. "Follow their story" in a character window opens that person's chapter.
- **More portraits (owner's request).** 43 more people now have pictures, found through their Wikidata items and Wikimedia Commons, each with source page, author, license and caption recorded, and cropped to a square 384 px WebP. Ancient depictions where they exist: busts (Cicero, Caesar's Tusculum portrait, Pompey, Augustus, Claudius, Caracalla, Constantine, Cleopatra VII, Herodotus, the Capitoline "Brutus", the Volubilis Cato) and coins (Sulla on his grandson's denarius, Brutus' Ides of March denarius, Antony, Theodosius I, Romulus Augustulus, Odoacer). Uncertain identifications say so in the caption (the so-called Marius, the bust conjectured to be Crassus, the "Patrician Torlonia" sometimes called Cato the Elder). Legendary and literary figures get later imaginary depictions, labelled as such: Rouillé woodcuts, Nuremberg Chronicle woodcuts (1493), Goltzius' Roman Heroes (1586), Ghirlandaio's Mucius Scaevola, the Certosa di Pavia medallion of Romulus and Remus (used for both), engravings for the historians, and the 89 BC denarius with the head of King Tatius. Rejected: images under licenses outside PLAN 7.6 (the Istanbul head of Diocletian, "Attribution" only), modern sculptures with unclear rights (a Cleisthenes bust), unlabelled or unidentifiable files (Livy, Lucretius, the Fonte Gaia statue), and crowded paintings where the person cannot be cropped out (Appius Claudius Caecus). People without a usable image keep the silhouette.
- **Republic batch 1 (509–264 BC) keyframes:** hand-made Rome territory for 396, 338, 290 and 264 BC, each with a `core` layer (Roman land) and an `ally` layer (Latin League, Latin colonies, treaty allies, communities with citizenship without the vote). Drawn as rough outlines and clipped to the Natural Earth 10m coastline; all `confidence: low`, with sources and notes in each file. Beloch's territory figures are cited; the outlines for 338 and 264 are smaller than his totals because they count some communities as allies. Where a hand-made keyframe exists, other states' snapshot polygons are clipped out of its area on the map (the 300 BC snapshot otherwise shows unrelated peoples inside Roman Italy).
- **Subchapters were tried and removed.** Story subchapters (episodes of a chapter with their own playback stops) were built and then dropped at the owner's request as too fine-grained. Instead, chapters show the flow of time through **date links** in the text (see below).
- **Date links** (`[[d:YEAR]]`, `[[d:YEAR-MM-DD]]`, optional `|text`): a date in the text that moves the timeline to that date when clicked, with a small tooltip. In the Kingdom entries every event date in the narrative sections is linked (about 130), plus dates implied by the text (the regnal year of a king's death, 7 July 716 BC, 13 September 509 BC). Episodes inside the reigns are dated from the regnal years that Dionysius, Plutarch and Livy give (read in the Loeb translations on LacusCurtius and Roberts' Livy on Wikisource, 2026-12-13): e.g. the Sabine women in the fourth month (Fabius, in Plutarch) or the fourth year (Gellius, in Dionysius) of Romulus' reign, the falling shield in Numa's eighth year, Ancus' Latin campaigns year by year, Tarquin's arrival in Ancus' first or eighth year. A regnal year N of a king who began in year Y (traditional, Varronian dates) is linked as Y−(N−1) BC, marked "in the traditional chronology"; where the sources disagree, both versions are given. Dates that depend on an undated starting point ("the following year") are not turned into years. Dionysius dates the Capitoline dedication to the third year of the Republic (507 BC), against Livy's first year and Plutarch's Ides of September; both are now in the text. Dates in the scholarly sections ("Sources and reliability", "Legacy and historiography", "How the story was made", "Interpretation") are not linked, because they date writers rather than events.

## 2026-12-13 — M1 Drop 1: the Early and Middle Republic (509–264 BC)

- **Batches by era.** The Republic is written in three batches following PLAN §13.2–13.4 (509–264, 264–133, 133–27 BC), each stopping for the owner's review. This batch covers §13.2: 19 entries (the era, the founding of the Republic, Lake Regillus, the Conflict of the Orders, the wars with Veii and the siege of Veii, the Gallic sack and the Allia, the Latin War, the Samnite Wars, the Caudine Forks, Sentinum, Appius Claudius Caecus, the Pyrrhic War with Heraclea, Asculum and Beneventum, the Republic's institutions, the early economy).
- **How it was written.** Five writers drafted in parallel from one brief (depth and linking as in the Kingdom batch, date links for every event date, places and markers per battle, people records for every name), then three independent fact-checkers re-read every entry and person record against the ancient texts (LacusCurtius, Latin Library, Perseus), Pleiades and the DPRR, correcting attributions, numbers and dates and hedging what could not be confirmed. No copyrighted material was downloaded.
- **People.** New Tier B records for the §20.9 figures of this era (Publicola, Horatius Cocles, Mucius Scaevola, Cincinnatus, Coriolanus, Appius Claudius the decemvir, Verginia, Camillus, Brennus, Manlius Capitolinus, Curius Dentatus, the younger Decius Mus, Fabricius, Pyrrhus), Tier C cards for other named figures, and Tier D records (consuls and others as they come up) in `index-republic-*.yaml`. Generations of a family with the same name get the year of a defining act in the id (`rome-p-decius-mus-340`, `-295`, `-279`).
- **Offices** added: master of the horse, military tribune with consular power, decemvir, interrex, aedile and quaestor.
- **Glossary** grows to 78 terms; the first use of a term in an entry is linked.
- **Territory figures** in the texts and keyframes follow the estimates used by Cornell (Beloch for the regal period, Afzelius for 338 and 264 BC); the Veii-stage figure is given as a range because published numbers differ.
- **Varronian dates** are used for the timeline and date links, with the Greek-based alternatives given in the text (e.g. the Allia, 18 July 390 BC, or 387/386 BC after Polybius).

## 2026-12-13 — Owner direction: the timeline from the beginning

- **Order of work changes.** With the Kingdom and 509–264 BC done as the prototype, the owner wants to take the timeline from its beginning. Rome pauses after 264 BC (§13.3–13.4 resume later). Work now runs forward in time from prehistory.
- **The timeline starts c. 7 million BC** (owner's choice over 300,000 BC or 3.3 million BC), so the human lineage from the earliest hominins is covered. The logarithmic part of the time scale now runs from 7 million BC to 10,000 BC; round millions are written "c. 7 million BC" (still BC throughout).
- **Prehistory is written at full depth first** (the whole "Human origins & prehistory" lane, c. 7 million – 3200 BC), then the civilizations.
- **Civilizations in two passes** (owner): for each slice of time, first a brief pass over every lane in that slice (world-frame entries of 150–400 words, `completeness: brief`) so the map and lanes fill in, then a deep pass that brings the main stories of the slice to Rome-level depth (`full`). What is full and what is not is always tracked: every entry, person and lane carries `completeness`, and the new **Coverage view** (top bar, key C) lists per lane how many entries are full, partial, brief and planned, with the entries themselves.
- **The Ice Age map is part of the prehistory batch** (owner): sea level that changes with the year (exposed shelves such as Beringia, Sahul and Doggerland) and ice-sheet outlines where openly licensed data exists.
- **Map resolution target** (owner, standing): as fine as the Imperator: Rome 304 BC start date — individual Greek city-states, Epirus, the Gallic, Iberian and Italic peoples, the Indian states, and so on. The world snapshot dataset has only about 80 shapes per year (all of Gaul is "Celts" around 300 BC; Epirus is not drawn), so finer states must be drawn by hand from scholarly sources (Barrington Atlas, Pleiades, regional studies), region by region as lanes are deepened. Nothing is copied from the game's files; it is a target for granularity only.
- **Prehistory needs its own entry shapes.** New entry types `species` (a human species), `culture` (an archaeological culture) and `site` (an archaeological site), each with required sections (CONTENT_GUIDE). Prehistoric `period` and `overview` entries in the prehistory lane use their own section list (climate, humans, way of life, technology, art and belief, key sites) instead of the political one. New marker type `site` (a hand-axe icon), shown while the site was in use; marker time windows widen with the time scale in deep time.
- **Research articles as references.** Prehistory rests on excavation reports, dating studies and genome papers rather than ancient texts, so the catalog gains a fourth kind, `article` (category `research` for primary publications, `review` for syntheses; journal and DOI). Coverage rule for prehistory entries: at least one research article, one scholarly book or review article and one popular book; sites need a research article and a scholarly work.
- **Tags** added: `human-evolution`, `archaeology`.

## 2026-12-13 — The Ice Age map

- **Sea level** changes with the year from 798,000 years ago: the Spratt & Lisiecki (2016) sea-level stack, the standard compilation for the late Pleistocene. Its data file on NOAA NCEI has no explicit licence (the article is CC BY 3.0, the data only asks to be cited), so it is used as cited scientific data with full attribution; if the owner prefers an explicitly licensed source, Berends et al. 2021 (CC BY 4.0, model-based, LGM only −97 m) or a short list of values quoted from Lambeck et al. 2014 could replace it.
- **Coastlines**: the sea floor that was dry at that sea level, from today's bathymetry (the "bathtub" model, flood-filled from the open ocean), in 10 m steps. Today's coastline stays visible as a dashed line. Known limits (no isostatic or tectonic correction) are listed in geo/README.md.
- **Ice sheets**: PaleoMIST 1.0 (Gowan et al. 2021, CC BY 4.0), every 2,500 years for the last 80,000 years. Rejected for licence reasons: Batchelor et al. 2019 (no licence on the data, though it reaches back 3.6 million years), ICE-6G_C/ICE-7G and GLAC-1D (no licence), PATICE (non-commercial), Dalton et al. 2020 and Ehlers et al. 2011 (publisher-only). Finer deglaciation steps (NADI-1, DATED-1, both open) can be added later.
- **No border snapshot before 10,000 BC.** The world-border dataset's 123,000 BC map is a rough sketch of three hominin species and was being shown for everything from 7 million to 10,000 BC. Deep prehistory is mapped with site markers, migration routes, coastlines and ice instead.
- **Lanes with overlapping entries** (prehistory has several human species and cultures at once): overlapping periods get separate label lines, and species and cultures are stacked in up to four rows like rulers' bars. Rome's lane is unchanged.
