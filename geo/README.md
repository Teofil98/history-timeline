# Geodata

| Folder | Source | License | How it is made |
|---|---|---|---|
| `base/` | [Natural Earth](https://www.naturalearthdata.com/) vector data (via [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector)) | Public domain | `npm run prepare-geo` |
| `historical-basemaps/` | [aourednik/historical-basemaps](https://github.com/aourednik/historical-basemaps) by André Ourednik and contributors | GPL-3.0 (see `historical-basemaps/LICENSE`) | `npm run prepare-geo` |
| `keyframes/<lane>/` | Hand-made territory keyframes; sources listed in each feature's `sources` property | GPL-3.0 (this project) | By hand |
| `lane-mapping.yaml` | Maps historical-basemaps polygon names to lanes | GPL-3.0 (this project) | By hand |

`prepare-geo` downloads the raw files into `.cache/` (gitignored) and writes simplified TopoJSON here. Only the simplified files are committed. Coastlines are modern; this is a simplification.

Snapshot borders change only at the dataset's snapshot years (`historical-basemaps/index.json`), and the app always says which snapshot it is showing.
