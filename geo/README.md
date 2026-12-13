# Geodata

| Folder | Source | License | How it is made |
|---|---|---|---|
| `base/` | [Natural Earth](https://www.naturalearthdata.com/) vector data (via [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector)) | Public domain | `npm run prepare-geo` |
| `historical-basemaps/` | [aourednik/historical-basemaps](https://github.com/aourednik/historical-basemaps) by André Ourednik and contributors | GPL-3.0 (see `historical-basemaps/LICENSE`) | `npm run prepare-geo` |
| `relief/0`–`4` | [Natural Earth I with Shaded Relief, Land Cover and Water](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-natural-earth-1/) (10m), pre-projected into 512 px WebP tiles | Public domain | `npm run prepare-geo -- --only=relief` |
| `relief/5`–`7` | Natural Earth colours as above, with finer hill shading computed from [Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/) (Mapzen/Tilezen). Level 5 covers the same region as level 4 (25°W–95°E, 0–66°N), level 6 Europe, North Africa, the Near East and Persia (15°W–75°E, 5–60°N), level 7 the Mediterranean, the Nile down to Meroe and Mesopotamia (10°W–50°E, 14–52°N). Tiles that are all sea are left out (the coarser level shows there) | Elevation sources include SRTM, GMTED2010 and ETOPO1 (public domain, USGS/NASA/NOAA) and EU-DEM: "Produced using Copernicus data and information funded by the European Union - EU-DEM layers"; see the [attribution list](https://github.com/tilezen/joerd/blob/master/docs/attribution.md) | `npm run prepare-geo -- --only=relief-detail` |
| `keyframes/<lane>/` | Hand-made territory keyframes; sources listed in each feature's `sources` property | GPL-3.0 (this project) | By hand |
| `lane-mapping.yaml` | Maps historical-basemaps polygon names to lanes | GPL-3.0 (this project) | By hand |

`prepare-geo` downloads the raw files into `.cache/` (gitignored) and writes simplified TopoJSON here. Only the simplified files are committed. Coastlines are modern; this is a simplification.

Snapshot borders change only at the dataset's snapshot years (`historical-basemaps/index.json`), and the app always says which snapshot it is showing.
