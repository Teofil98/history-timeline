# History Timeline

An interactive timeline of human history that you can read in depth. A full-screen world map shows civilizations growing and shrinking as you move through time. Civilization lanes show who existed at the same time, and a Story mode follows one civilization chapter by chapter. Every entry has a detailed reading panel with two separate lists of real works: **References** (books, documentaries, lectures) and **Fiction** (novels, films and series, video games).

Rome (753 BC – AD 476) is the first civilization written in full depth. The rest of the world starts as a lighter frame, to be filled in to the same depth over time. Anything not yet at full depth is marked as such in the app.

The full brief is in [`PLAN.md`](PLAN.md). Implementation decisions are in [`DECISIONS.md`](DECISIONS.md).

**Status:** M0 (foundations). The UI arrives in Drop 1.

## Running it

It runs locally on your PC (Windows or Linux). Nothing is hosted publicly.

Requirements: [Node.js](https://nodejs.org/) 20 or newer.

```sh
npm install     # once, and after pulling dependency changes
npm start       # builds what changed, serves http://localhost:4173 and opens the browser
```

`npm start` rebuilds the content and the app only when something changed, so later starts take a moment. Once dependencies are installed, everything works offline, apart from external links and video embeds.

## Commands

| Command | What it does |
|---|---|
| `npm start` | Build content and app if changed, then serve and open the browser (port 4173) |
| `npm run dev` | Development server with hot reload (port 5173) |
| `npm run validate` | Validate all content against the schemas and integrity rules |
| `npm run check:references` | Report reference and fiction coverage gaps |
| `npm run check:people` | Report person names in the text that are not linked |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` / `npm run lint` | Type checks / lint |
| `npm run prepare-geo` | Re-download and simplify the geodata (developer tool; outputs are committed) |

## Adding content

All history content lives in `content/` as Markdown and YAML text files, so it can be read, diffed and edited by hand. See [`CONTENT_GUIDE.md`](CONTENT_GUIDE.md) for where things go, the required sections, how to link people, and the rules for references and fiction. After editing, run `npm run validate`.

The build compiles `content/` into `public/data/` (generated, not committed).

## Layout

```
content/    history content (entries, people, references, fiction, markers, stories)
schemas/    JSON Schemas for all content
geo/        prepared geodata (base map, snapshot borders, hand-made keyframes)
scripts/    content build, validation, reports, geodata preparation, npm start
src/        the app (Svelte + TypeScript)
tests/      unit tests
```

## License and attribution

This project is licensed under the **GNU General Public License v3.0**; see [`LICENSE`](LICENSE).

- **Snapshot borders:** [historical-basemaps](https://github.com/aourednik/historical-basemaps) by André Ourednik and contributors, GPL-3.0.
- **Base map:** [Natural Earth](https://www.naturalearthdata.com/), public domain.
- **Detailed hill shading** (zoomed-in relief over the Mediterranean): elevation from [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) (SRTM, GMTED2010, ETOPO1, EU-DEM and others). EU-DEM: "Produced using Copernicus data and information funded by the European Union - EU-DEM layers". Full list in [`geo/README.md`](geo/README.md).
- **Place coordinates:** [Pleiades](https://pleiades.stoa.org/) gazetteer, CC BY 3.0.
- **Ice sheets:** PaleoMIST 1.0, Gowan et al. 2021, *Nature Communications* 12: 1199, doi:[10.1038/s41467-021-21469-w](https://doi.org/10.1038/s41467-021-21469-w); data doi:[10.1594/PANGAEA.905800](https://doi.org/10.1594/PANGAEA.905800), CC BY 4.0 (simplified).
- **Ice Age sea level:** Spratt & Lisiecki 2016, *Climate of the Past* 12: 1079–1092, doi:[10.5194/cp-12-1079-2016](https://doi.org/10.5194/cp-12-1079-2016); data NOAA NCEI doi:[10.25921/rd66-5820](https://doi.org/10.25921/rd66-5820). Ice Age coastlines are computed from Terrain Tiles bathymetry (see [`geo/README.md`](geo/README.md)).
- **Fonts:** [Cinzel](https://fonts.google.com/specimen/Cinzel) and [EB Garamond](https://fonts.google.com/specimen/EB+Garamond), SIL Open Font License.
- **Portraits** (from Drop 1) are public domain, CC0, CC BY or CC BY-SA, each credited individually. CC BY-SA images keep their own license.
- The interface is inspired by grand strategy games but uses no assets from any of them.

All history text is original writing.
