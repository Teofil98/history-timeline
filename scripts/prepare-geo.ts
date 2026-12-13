/*
 * npm run prepare-geo — download and simplify geodata (developer tool; the outputs are committed).
 *
 *   Natural Earth vectors (public domain)    → geo/base/*.topo.json (land, lakes, rivers with names,
 *                                              mountain ranges and peaks)
 *   aourednik/historical-basemaps (GPL-3.0)  → geo/historical-basemaps/<year>.topo.json + index.json
 *   Natural Earth I shaded relief (PD)       → geo/relief/<level>/<col>_<row>.webp, pre-projected
 *                                              into the map's world space (src/map/projection.ts)
 *   + Terrain Tiles (AWS Open Data; SRTM,    → extra-detail relief levels 5–7 over the Mediterranean
 *     GMTED, ETOPO1, EU-DEM…)                  and Italy (Natural Earth colours, finer hill shading)
 *   Terrain Tiles bathymetry (zoom 5)        → geo/palaeo/shelf-<depth>.topo.json: sea floor exposed
 *                                              when the sea stood <depth> m lower (Ice Age coastlines)
 *   Spratt & Lisiecki 2016 sea-level stack   → geo/palaeo/sea-level.json (0–798 ka)
 *   PaleoMIST 1.0 ice margins (CC BY 4.0)    → geo/palaeo/ice-<age>.topo.json (0–80 ka, 2.5 ka steps)
 *
 * Raw downloads are cached in geo/.cache (gitignored). Flags:
 *   --refresh        download again
 *   --only=<part>    run one part: vectors | basemaps | relief | relief-detail | palaeo-coast | sea-level | palaeo-ice
 */
import fs from 'node:fs';
import path from 'node:path';
// @ts-expect-error mapshaper ships no type declarations
import mapshaper from 'mapshaper';
import AdmZip from 'adm-zip';
import sharp from 'sharp';
import { contours } from 'd3-contour';
import zlib from 'node:zlib';
import { GEO } from './lib/paths';
import {
  RELIEF_BASE,
  RELIEF_DETAIL_REGION,
  RELIEF_EXTRA_LEVELS,
  RELIEF_MAX_LEVEL,
  RELIEF_TILE,
  WORLD_W,
  makeProjection,
  reliefLevelSize,
} from '../src/map/projection';

const CACHE = path.join(GEO, '.cache');
const REFRESH = process.argv.includes('--refresh');
const NE = 'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson';
const HB = 'https://raw.githubusercontent.com/aourednik/historical-basemaps/master';

async function download(url: string, dest: string, quiet = false): Promise<string> {
  if (!REFRESH && fs.existsSync(dest) && fs.statSync(dest).size > 0) return dest;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  if (!quiet) console.log(`  downloaded ${path.basename(dest)}`);
  return dest;
}

async function shape(cmd: string): Promise<void> {
  await mapshaper.runCommands(cmd);
}

const q = (p: string) => JSON.stringify(p);

/**
 * English names for rivers that Natural Earth names in a local language (or with lost
 * characters), so the map uses the names an English reader knows.
 */
const RIVER_NAMES: Record<string, string> = {
  'Al Furat': 'Euphrates',
  Firat: 'Euphrates',
  Dicle: 'Tigris',
  Rhein: 'Rhine',
  Rhne: 'Rhône',
  Tajo: 'Tagus',
  Duero: 'Douro',
  Dnepre: 'Dnieper',
  Amazonas: 'Amazon',
  Huang: 'Yellow River',
  Yellow: 'Yellow River',
  Ertis: 'Irtysh',
  Bénoué: 'Benue',
  Pnuco: 'Pánuco',
  'Gta lv': 'Göta älv',
  Glma: 'Glomma',
  'Ro Grande de Santiago': 'Río Grande de Santiago',
  'Mahäna Nadï': 'Mahanadi',
  Godävari: 'Godavari',
  Drau: 'Drava',
  Abay: 'Blue Nile',
  'R. des Outaouais': 'Ottawa',
  Xi: 'Xi River',
  Tevere: 'Tiber',
};

/** Rewrite the `name` property of every feature in a TopoJSON file. */
function renameFeatures(file: string, rename: (name: string) => string): void {
  const topo = JSON.parse(fs.readFileSync(file, 'utf8')) as { objects: Record<string, { geometries: { properties?: { name?: string } }[] }> };
  for (const obj of Object.values(topo.objects))
    for (const g of obj.geometries) if (g.properties?.name) g.properties.name = rename(g.properties.name);
  fs.writeFileSync(file, JSON.stringify(topo));
}

async function naturalEarth(): Promise<void> {
  console.log('Natural Earth base layers');
  const out = path.join(GEO, 'base');
  fs.mkdirSync(out, { recursive: true });
  const layers: [string, string, string][] = [
    // [source file, output name, mapshaper options]
    ['ne_50m_land.geojson', 'land-50m', '-simplify 40% keep-shapes -filter-fields scalerank'],
    [
      'ne_50m_lakes.geojson',
      'lakes-50m',
      '-filter "scalerank <= 3" -simplify 40% keep-shapes -filter-fields name,scalerank',
    ],
    [
      'ne_50m_rivers_lake_centerlines.geojson',
      'rivers-50m',
      '-filter "scalerank <= 5" -simplify 40% -filter-fields name,scalerank',
    ],
    // Physical map: rivers with names and size rank (zoomed in), mountain ranges and peaks.
    [
      'ne_10m_rivers_lake_centerlines.geojson',
      'rivers-10m',
      `-filter "scalerank <= 8" -each "name = name_en || name || ''" -simplify 30% -filter-fields name,scalerank,min_label`,
    ],
    [
      'ne_10m_geography_regions_polys.geojson',
      'ranges-10m',
      `-filter "FEATURECLA == 'Range/mtn'" -each "name = NAME_EN || NAME, scalerank = SCALERANK, min_label = MIN_LABEL" -simplify 8% keep-shapes -filter-fields name,scalerank,min_label`,
    ],
    [
      'ne_10m_geography_regions_elevation_points.geojson',
      'peaks-10m',
      `-filter "featurecla == 'mountain' && !!(name_en || name)" -each "name = name_en || name" -filter-fields name,elevation,scalerank,min_zoom`,
    ],
    ['ne_10m_land.geojson', 'land-10m', '-simplify 15% keep-shapes -filter-fields scalerank'],
  ];
  for (const [src, name, opts] of layers) {
    const raw = await download(`${NE}/${src}`, path.join(CACHE, 'natural-earth', src));
    await shape(
      `-i ${q(raw)} ${opts} -o ${q(path.join(out, `${name}.topo.json`))} format=topojson quantization=1e5 force`,
    );
  }
  // Tidy names: collapse doubled spaces, use English names for rivers.
  const tidy = (n: string) => n.replace(/\s+/g, ' ').trim();
  renameFeatures(path.join(out, 'rivers-10m.topo.json'), (n) => RIVER_NAMES[tidy(n)] ?? tidy(n));
  renameFeatures(path.join(out, 'ranges-10m.topo.json'), (n) => tidy(n).replace(/ mountains$/, ' Mountains'));
  renameFeatures(path.join(out, 'peaks-10m.topo.json'), tidy);
}

interface HbYear {
  year: number;
  filename: string;
  countries: string[];
}

async function historicalBasemaps(): Promise<void> {
  console.log('historical-basemaps snapshots');
  const out = path.join(GEO, 'historical-basemaps');
  fs.mkdirSync(out, { recursive: true });
  const indexFile = await download(
    `${HB}/index.json`,
    path.join(CACHE, 'historical-basemaps', 'index.json'),
  );
  const index = JSON.parse(fs.readFileSync(indexFile, 'utf8')) as { years: HbYear[] };
  await download(`${HB}/LICENSE`, path.join(out, 'LICENSE'));

  const years: { year: number; file: string; names: string[] }[] = [];
  for (const y of index.years) {
    // The dataset numbers years astronomically-ish (e.g. -1 for 1 BC); keep its number but never 0.
    if (y.year === 0)
      throw new Error('historical-basemaps has a year 0 snapshot; map it explicitly.');
    const raw = await download(
      `${HB}/geojson/${y.filename}`,
      path.join(CACHE, 'historical-basemaps', y.filename),
    );
    const name = `${y.year}.topo.json`;
    await shape(
      `-i ${q(raw)} -clean -simplify 12% keep-shapes -filter-fields NAME,SUBJECTO,PARTOF,BORDERPRECISION ` +
        `-o ${q(path.join(out, name))} format=topojson quantization=1e5 force`,
    );
    years.push({ year: y.year, file: name, names: [...y.countries].sort() });
  }
  years.sort((a, b) => a.year - b.year);
  fs.writeFileSync(
    path.join(out, 'index.json'),
    JSON.stringify(
      {
        source: 'https://github.com/aourednik/historical-basemaps',
        license: 'GPL-3.0',
        note: 'Simplified with mapshaper by scripts/prepare-geo.ts. Borders change only at snapshot years.',
        years,
      },
      null,
      1,
    ),
  );
  const allNames = [...new Set(years.flatMap((y) => y.names))].sort();
  fs.writeFileSync(path.join(out, 'names.txt'), allNames.join('\n') + '\n');
  console.log(
    `  ${years.length} snapshots, ${allNames.length} distinct polygon names (see names.txt)`,
  );
}

async function relief(): Promise<void> {
  console.log('Shaded relief tiles');
  const zip = await download(
    'https://naciscdn.org/naturalearth/10m/raster/NE1_HR_LC_SR_W.zip',
    path.join(CACHE, 'relief', 'NE1_HR_LC_SR_W.zip'),
  );
  const tif = path.join(CACHE, 'relief', 'NE1_HR_LC_SR_W.tif');
  if (!fs.existsSync(tif)) {
    const entry = new AdmZip(zip).getEntries().find((e) => e.entryName.endsWith('.tif'));
    if (!entry) throw new Error('No .tif in the relief zip');
    fs.writeFileSync(tif, entry.getData());
  }
  sharp.cache(false);
  const out = path.join(GEO, 'relief');
  fs.rmSync(out, { recursive: true, force: true });
  const proj = makeProjection();

  // World-space bounding box of the detail region (sampled along its edges).
  const r = RELIEF_DETAIL_REGION;
  const edge: [number, number][] = [];
  for (let i = 0; i <= 20; i++) {
    const lon = r.west + ((r.east - r.west) * i) / 20;
    const lat = r.south + ((r.north - r.south) * i) / 20;
    edge.push([lon, r.south], [lon, r.north], [r.west, lat], [r.east, lat]);
  }
  const pts = edge.map((ll) => proj(ll)!);
  const detail = {
    x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])),
    y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])),
  };

  const index: { level: number; width: number; height: number; cols: number; rows: number; tiles: string[] }[] = [];
  for (let level = 0; level <= RELIEF_MAX_LEVEL; level++) {
    const { width, height, cols, rows } = reliefLevelSize(level);
    // Pre-shrink the source so sampling never skips pixels (no aliasing at low levels).
    const ew = Math.min(21600, Math.round(width * 1.3));
    const eh = Math.round(ew / 2);
    const { data: src } = await sharp(tif, { limitInputPixels: false })
      .resize(ew, eh, { kernel: 'lanczos3' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const unit = WORLD_W / width; // world units per tile pixel
    const tiles: string[] = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const wx0 = col * RELIEF_TILE * unit, wy0 = row * RELIEF_TILE * unit;
        const wx1 = wx0 + RELIEF_TILE * unit, wy1 = wy0 + RELIEF_TILE * unit;
        if (level === RELIEF_MAX_LEVEL && (wx1 < detail.x0 || wx0 > detail.x1 || wy1 < detail.y0 || wy0 > detail.y1)) continue;
        const buf = Buffer.alloc(RELIEF_TILE * RELIEF_TILE * 4);
        let any = false;
        for (let y = 0; y < RELIEF_TILE; y++) {
          for (let x = 0; x < RELIEF_TILE; x++) {
            const wx = wx0 + (x + 0.5) * unit, wy = wy0 + (y + 0.5) * unit;
            if (wy > height * unit) continue;
            const ll = proj.invert!([wx, wy]);
            if (!ll || !Number.isFinite(ll[0])) continue;
            const back = proj(ll);
            if (!back || Math.abs(back[0] - wx) > unit || Math.abs(back[1] - wy) > unit) continue; // outside the globe
            // Bilinear sample from the equirectangular source.
            const sx = ((ll[0] + 180) / 360) * ew - 0.5;
            const sy = ((90 - ll[1]) / 180) * eh - 0.5;
            const ix = Math.max(0, Math.min(ew - 2, Math.floor(sx)));
            const iy = Math.max(0, Math.min(eh - 2, Math.floor(sy)));
            const fx = Math.min(1, Math.max(0, sx - ix)), fy = Math.min(1, Math.max(0, sy - iy));
            const o = (y * RELIEF_TILE + x) * 4;
            for (let c = 0; c < 3; c++) {
              const p00 = src[(iy * ew + ix) * 3 + c]!, p10 = src[(iy * ew + ix + 1) * 3 + c]!;
              const p01 = src[((iy + 1) * ew + ix) * 3 + c]!, p11 = src[((iy + 1) * ew + ix + 1) * 3 + c]!;
              buf[o + c] = Math.round(p00 * (1 - fx) * (1 - fy) + p10 * fx * (1 - fy) + p01 * (1 - fx) * fy + p11 * fx * fy);
            }
            buf[o + 3] = 255;
            any = true;
          }
        }
        if (!any) continue;
        const file = path.join(out, String(level), `${col}_${row}.webp`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await sharp(buf, { raw: { width: RELIEF_TILE, height: RELIEF_TILE, channels: 4 } })
          .webp({ quality: level >= 3 ? 72 : 80, alphaQuality: 60, effort: 5 })
          .toFile(file);
        tiles.push(`${col}_${row}`);
      }
    }
    index.push({ level, width, height, cols, rows, tiles });
    console.log(`  level ${level}: ${tiles.length} tiles (${width}×${height})`);
  }
  fs.writeFileSync(
    path.join(out, 'index.json'),
    JSON.stringify({ source: 'Natural Earth I with Shaded Relief, Land Cover and Water (10m), public domain', tile: RELIEF_TILE, base: RELIEF_BASE, levels: index }),
  );
}

// ---------- extra-detail relief ----------

const TERRAIN = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
const R_EARTH = 6378137;

const lonToX = (lon: number, z: number) => ((lon + 180) / 360) * 2 ** z;
const latToY = (lat: number, z: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(Math.PI / 4 + r / 2)) / Math.PI) / 2) * 2 ** z;
};

/** A Web Mercator elevation mosaic (metres) at terrain-tile zoom z. */
interface Dem {
  z: number;
  ox: number; // pixel origin of the mosaic at zoom z
  oy: number;
  w: number;
  h: number;
  elev: Float32Array;
}

async function loadDem(z: number, r: { west: number; east: number; south: number; north: number }): Promise<Dem> {
  const n = 2 ** z;
  const tx0 = Math.max(0, Math.floor(lonToX(r.west, z)) - 1), tx1 = Math.min(n - 1, Math.floor(lonToX(r.east, z)) + 1);
  const ty0 = Math.max(0, Math.floor(latToY(r.north, z)) - 1), ty1 = Math.min(n - 1, Math.floor(latToY(r.south, z)) + 1);
  const w = (tx1 - tx0 + 1) * 256, h = (ty1 - ty0 + 1) * 256;
  const elev = new Float32Array(w * h);
  const jobs: [number, number][] = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) jobs.push([tx, ty]);
  const worker = async () => {
    for (let j = jobs.shift(); j; j = jobs.shift()) {
      const [tx, ty] = j;
      const file = await download(`${TERRAIN}/${z}/${tx}/${ty}.png`, path.join(CACHE, 'terrain', String(z), `${tx}_${ty}.png`), true);
      const { data } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const ox = (tx - tx0) * 256, oy = (ty - ty0) * 256;
      for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
          const i = (y * 256 + x) * 3;
          elev[(oy + y) * w + ox + x] = data[i]! * 256 + data[i + 1]! + data[i + 2]! / 256 - 32768;
        }
    }
  };
  await Promise.all(Array.from({ length: 8 }, worker));
  return { z, ox: tx0 * 256, oy: ty0 * 256, w, h, elev };
}

/** Halve a DEM's resolution `times` times (box filter). */
function shrinkDem(d: Dem, times: number): Dem {
  let { w, h, elev } = d;
  for (let k = 0; k < times; k++) {
    const nw = w >> 1, nh = h >> 1;
    const out = new Float32Array(nw * nh);
    for (let y = 0; y < nh; y++)
      for (let x = 0; x < nw; x++) {
        const i = 2 * y * w + 2 * x;
        out[y * nw + x] = (elev[i]! + elev[i + 1]! + elev[i + w]! + elev[i + w + 1]!) / 4;
      }
    w = nw; h = nh; elev = out;
  }
  return { z: d.z - times, ox: d.ox / 2 ** times, oy: d.oy / 2 ** times, w, h, elev };
}

/**
 * Hill shading (Horn's method), light from the north-west at 45°, with vertical exaggeration.
 * Returns values around sin(45°) ≈ 0.71 for flat ground.
 */
function hillshade(d: Dem, exaggeration: number): Float32Array {
  const { w, h, elev, z, oy } = d;
  const out = new Float32Array(w * h);
  const az = (315 * Math.PI) / 180, alt = Math.PI / 4;
  const E = (x: number, y: number) => elev[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!;
  for (let y = 0; y < h; y++) {
    const lat = Math.atan(Math.sinh(Math.PI * (1 - (2 * (oy + y + 0.5)) / (256 * 2 ** z))));
    const cell = (2 * Math.PI * R_EARTH * Math.cos(lat)) / (256 * 2 ** z);
    for (let x = 0; x < w; x++) {
      const dzdx = ((E(x + 1, y - 1) + 2 * E(x + 1, y) + E(x + 1, y + 1)) - (E(x - 1, y - 1) + 2 * E(x - 1, y) + E(x - 1, y + 1))) / (8 * cell);
      const dzdy = ((E(x - 1, y + 1) + 2 * E(x, y + 1) + E(x + 1, y + 1)) - (E(x - 1, y - 1) + 2 * E(x, y - 1) + E(x + 1, y - 1))) / (8 * cell);
      const slope = Math.atan(exaggeration * Math.hypot(dzdx, dzdy));
      const aspect = Math.atan2(dzdy, -dzdx);
      out[y * w + x] = Math.max(0, Math.sin(alt) * Math.cos(slope) + Math.cos(alt) * Math.sin(slope) * Math.cos(az - Math.PI / 2 - aspect));
    }
  }
  return out;
}

function sampleGrid(g: Float32Array, w: number, h: number, x: number, y: number): number {
  const ix = Math.max(0, Math.min(w - 2, Math.floor(x))), iy = Math.max(0, Math.min(h - 2, Math.floor(y)));
  const fx = Math.min(1, Math.max(0, x - ix)), fy = Math.min(1, Math.max(0, y - iy));
  return (
    g[iy * w + ix]! * (1 - fx) * (1 - fy) + g[iy * w + ix + 1]! * fx * (1 - fy) +
    g[(iy + 1) * w + ix]! * (1 - fx) * fy + g[(iy + 1) * w + ix + 1]! * fx * fy
  );
}

/**
 * Levels 5–7: Natural Earth colours (with its own coarse shading) multiplied by the *detail* of a
 * hill shade from real elevation data: fine shade ÷ shade at Natural Earth's resolution. Coarse
 * relief therefore looks the same as on levels 0–4 and zooming in adds valleys and ridges.
 */
async function reliefDetail(): Promise<void> {
  console.log('Extra-detail relief tiles');
  const tif = path.join(CACHE, 'relief', 'NE1_HR_LC_SR_W.tif');
  if (!fs.existsSync(tif)) throw new Error('Run --only=relief first (needs the Natural Earth raster)');
  sharp.cache(false);
  const proj = makeProjection();
  const indexFile = path.join(GEO, 'relief', 'index.json');
  const index = JSON.parse(fs.readFileSync(indexFile, 'utf8')) as { source: string; levels: { level: number }[] } & Record<string, unknown>;
  index.levels = index.levels.filter((l) => l.level <= RELIEF_MAX_LEVEL);
  const NE_W = 21600, NE_H = 10800; // Natural Earth I HR: 60 px per degree (about 1.85 km)

  for (const spec of RELIEF_EXTRA_LEVELS) {
    const { level, dem: z, region: r } = spec;
    console.log(`  level ${level} (terrain zoom ${z})`);
    // Natural Earth crop for the region (with a margin).
    const left = Math.max(0, Math.floor(((r.west - 1 + 180) / 360) * NE_W));
    const top = Math.max(0, Math.floor(((90 - r.north - 1) / 180) * NE_H));
    const cw = Math.min(NE_W - left, Math.ceil(((r.east - r.west + 2) / 360) * NE_W));
    const ch = Math.min(NE_H - top, Math.ceil(((r.north - r.south + 2) / 180) * NE_H));
    const ne = await sharp(tif, { limitInputPixels: false }).extract({ left, top, width: cw, height: ch }).removeAlpha().raw().toBuffer();

    const { width, height, cols, rows } = reliefLevelSize(level);
    const unit = WORLD_W / width;
    const corners: [number, number][] = [];
    for (let i = 0; i <= 20; i++) {
      const lon = r.west + ((r.east - r.west) * i) / 20, lat = r.south + ((r.north - r.south) * i) / 20;
      corners.push([lon, r.south], [lon, r.north], [r.west, lat], [r.east, lat]);
    }
    const pts = corners.map((ll) => proj(ll)!);
    const box = { x0: Math.min(...pts.map((p) => p[0])), x1: Math.max(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), y1: Math.max(...pts.map((p) => p[1])) };
    const dir = path.join(GEO, 'relief', String(level));
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    const tiles: string[] = [];
    const span = RELIEF_TILE * unit;
    const col0 = Math.max(0, Math.floor(box.x0 / span)), col1 = Math.min(cols - 1, Math.floor(box.x1 / span));
    const row0 = Math.max(0, Math.floor(box.y0 / span)), row1 = Math.min(rows - 1, Math.floor(box.y1 / span));
    // Work in blocks of BLOCK × BLOCK tiles, so that one block's elevation mosaic fits in memory.
    const BLOCK = 6;
    for (let br = row0; br <= row1; br += BLOCK) {
      for (let bc = col0; bc <= col1; bc += BLOCK) {
        const bc1 = Math.min(col1, bc + BLOCK - 1), br1 = Math.min(row1, br + BLOCK - 1);
        // Lon/lat box of the block, from points along its edges.
        const edge: [number, number][] = [];
        for (let i = 0; i <= 16; i++) {
          const ex = (bc + ((bc1 + 1 - bc) * i) / 16) * span, ey = (br + ((br1 + 1 - br) * i) / 16) * span;
          const ps: [number, number][] = [[ex, br * span], [ex, (br1 + 1) * span], [bc * span, ey], [(bc1 + 1) * span, ey]];
          for (const p of ps) {
            const ll = proj.invert!(p);
            if (ll && Math.abs(ll[0]) <= 180 && Math.abs(ll[1]) <= 85) edge.push(ll);
          }
        }
        if (!edge.length) continue;
        const bb = {
          west: Math.min(...edge.map((e) => e[0])), east: Math.max(...edge.map((e) => e[0])),
          south: Math.min(...edge.map((e) => e[1])), north: Math.max(...edge.map((e) => e[1])),
        };
        // Skip all-sea blocks, checked on the coarse (zoom 5) elevation, which is cheap to fetch.
        const probe = await loadDem(5, bb);
        if (!probe.elev.some((v) => v > 1)) continue;
        const fine = await loadDem(z, bb);
        // Natural Earth's own shading is at ~1.85 km; match it with the shrunk DEM (zoom 6 ≈ 2.4 km at the equator, 1.8 km at 40°N).
        const coarse = shrinkDem(fine, z - 6);
        const hsF = hillshade(fine, 2.5);
        const hsC = hillshade(coarse, 2.5);
        for (let row = br; row <= br1; row++) {
          for (let col = bc; col <= bc1; col++) {
            const buf = Buffer.alloc(RELIEF_TILE * RELIEF_TILE * 3);
            let land = false;
            for (let y = 0; y < RELIEF_TILE; y++) {
              for (let x = 0; x < RELIEF_TILE; x++) {
                const ll = proj.invert!([(col * RELIEF_TILE + x + 0.5) * unit, (row * RELIEF_TILE + y + 0.5) * unit])!;
                // Natural Earth colour.
                const sx = ((ll[0] + 180) / 360) * NE_W - left - 0.5, sy = ((90 - ll[1]) / 180) * NE_H - top - 0.5;
                const ix = Math.max(0, Math.min(cw - 2, Math.floor(sx))), iy = Math.max(0, Math.min(ch - 2, Math.floor(sy)));
                const fx = Math.min(1, Math.max(0, sx - ix)), fy = Math.min(1, Math.max(0, sy - iy));
                // Shade ratio on land only (the DEM has sea-floor depths; Natural Earth's water is flat).
                const mx = lonToX(ll[0], z) * 256 - fine.ox - 0.5, my = latToY(ll[1], z) * 256 - fine.oy - 0.5;
                const el = sampleGrid(fine.elev, fine.w, fine.h, mx, my);
                let ratio = 1;
                if (el > 1) {
                  land = true;
                  const f = sampleGrid(hsF, fine.w, fine.h, mx, my);
                  const c = sampleGrid(hsC, coarse.w, coarse.h, (mx + 0.5) / 2 ** (z - 6) - 0.5, (my + 0.5) / 2 ** (z - 6) - 0.5);
                  ratio = Math.min(1.45, Math.max(0.55, (f + 0.3) / (c + 0.3)));
                  ratio = 1 + (ratio - 1) * Math.min(1, el / 40); // fade out at the coast
                }
                const o = (y * RELIEF_TILE + x) * 3;
                for (let k = 0; k < 3; k++) {
                  const v =
                    ne[(iy * cw + ix) * 3 + k]! * (1 - fx) * (1 - fy) + ne[(iy * cw + ix + 1) * 3 + k]! * fx * (1 - fy) +
                    ne[((iy + 1) * cw + ix) * 3 + k]! * (1 - fx) * fy + ne[((iy + 1) * cw + ix + 1) * 3 + k]! * fx * fy;
                  buf[o + k] = Math.max(0, Math.min(255, Math.round(v * ratio)));
                }
              }
            }
            // All-sea tiles are left out: the map draws the coarser level there, which looks the same.
            if (!land) continue;
            await sharp(buf, { raw: { width: RELIEF_TILE, height: RELIEF_TILE, channels: 3 } })
              .webp({ quality: 70, effort: 5 })
              .toFile(path.join(dir, `${col}_${row}.webp`));
            tiles.push(`${col}_${row}`);
          }
        }
      }
      console.log(`    rows ${br}–${Math.min(row1, br + BLOCK - 1)} of ${row0}–${row1}: ${tiles.length} tiles`);
    }
    index.levels.push({ level, width, height, cols, rows, tiles } as { level: number });
    console.log(`    ${tiles.length} tiles`);
  }
  index.source =
    'Natural Earth I with Shaded Relief, Land Cover and Water (10m), public domain; levels 5–7 add hill shading from Terrain Tiles (AWS Open Data: SRTM, GMTED2010, ETOPO1, EU-DEM and others; see geo/README.md)';
  fs.writeFileSync(indexFile, JSON.stringify(index));
}

// ---------- Ice Age coastlines ----------

/** Sea-level steps (metres below today) for which exposed-shelf outlines are made. */
export const SHELF_STEPS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130];

/**
 * Sea floor that was dry land when the sea stood lower: for each step, the present-day sea area
 * (cells below 0 m connected to the open ocean) whose depth is less than the step. Present-day
 * bathymetry only: no isostatic or tectonic correction, no sediment change (see geo/README.md).
 */
async function palaeoCoast(): Promise<void> {
  console.log('Ice Age coastlines (exposed shelves)');
  const dem = await loadDem(5, { west: -180, east: 179.99, south: -80, north: 84 });
  const RES = 0.05; // degrees per cell
  const LAT0 = 84, LAT1 = -80;
  const W = Math.round(360 / RES), H = Math.round((LAT0 - LAT1) / RES);
  const g = new Float32Array(W * H);
  const world = 256 * 2 ** dem.z;
  for (let j = 0; j < H; j++) {
    const lat = LAT0 - (j + 0.5) * RES;
    const py = latToY(lat, dem.z) * 256 - dem.oy;
    for (let i = 0; i < W; i++) {
      const lon = -180 + (i + 0.5) * RES;
      let px = ((lon + 180) / 360) * world - dem.ox;
      if (px < 0) px += world;
      g[j * W + i] = sampleGrid(dem.elev, dem.w, dem.h, px, py);
    }
  }
  // Present-day sea: cells below 0 m flood-filled from the open oceans (and the Black Sea, whose
  // narrow straits the grid cannot resolve). Inland basins below sea level (the Caspian, the Dead
  // Sea, Qattara) are not sea and so never turn into "exposed shelf".
  const sea = new Uint8Array(W * H);
  const seeds: [number, number][] = [[-150, 0], [-30, 30], [-30, -30], [80, -20], [0, 85 - 2], [35, 43.2], [-150, -60]];
  const stack: number[] = [];
  for (const [lon, lat] of seeds) {
    const i = Math.floor((lon + 180) / RES), j = Math.floor((LAT0 - lat) / RES);
    if (j >= 0 && j < H && g[j * W + i]! < 0) stack.push(j * W + i);
  }
  while (stack.length) {
    const k = stack.pop()!;
    if (sea[k] || g[k]! >= 0) continue;
    sea[k] = 1;
    const i = k % W, j = (k - i) / W;
    stack.push(j * W + ((i + 1) % W), j * W + ((i - 1 + W) % W));
    if (j > 0) stack.push(k - W);
    if (j < H - 1) stack.push(k + W);
  }
  const out = path.join(GEO, 'palaeo');
  fs.mkdirSync(out, { recursive: true });
  const toLonLat = (ring: number[][]) => ring.map(([x, y]) => [Math.max(-180, Math.min(180, -180 + x! * RES)), Math.max(LAT1, Math.min(LAT0, LAT0 - y! * RES))]);
  const mask = new Float64Array(W * H);
  const files: { depth: number; file: string }[] = [];
  for (const depth of SHELF_STEPS) {
    for (let k = 0; k < W * H; k++) mask[k] = sea[k] && g[k]! >= -depth ? 1 : 0;
    const [mp] = contours().size([W, H]).smooth(true).thresholds([0.5])(mask as unknown as number[]);
    const feature = {
      type: 'Feature',
      properties: { depth },
      geometry: { type: 'MultiPolygon', coordinates: mp!.coordinates.map((poly) => poly.map(toLonLat)) },
    };
    const tmp = path.join(CACHE, 'palaeo', `shelf-${depth}.geojson`);
    fs.mkdirSync(path.dirname(tmp), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify({ type: 'FeatureCollection', features: [feature] }));
    const name = `shelf-${depth}.topo.json`;
    await shape(`-i ${q(tmp)} -filter-slivers min-area=30km2 -simplify 8% keep-shapes -clean -rename-layers shelf -o ${q(path.join(out, name))} format=topojson quantization=1e5 force`);
    files.push({ depth, file: name });
    console.log(`  ${depth} m: ${(fs.statSync(path.join(out, name)).size / 1024).toFixed(0)} KB`);
  }
  fs.writeFileSync(
    path.join(out, 'index.json'),
    JSON.stringify({
      steps: files,
      source: 'Present-day bathymetry from Terrain Tiles (AWS Open Data; ETOPO1 / GEBCO-derived in the oceans), zoom 5, resampled to 0.05°; no isostatic or tectonic correction.',
    }),
  );
}

// ---------- sea-level curve ----------

/**
 * Global mean sea level for the map, from the Spratt & Lisiecki (2016) sea-level stack (NOAA NCEI):
 * the "short" stack of seven records for 0–430 ka, the "long" stack of five records for 431–798 ka.
 * The stack reads +2 to +8 m for the last 4,000 years, an artefact of its scaling, so the curve is
 * set to 0 from 5 ka on. Before 798 ka there is no curve and the map shows today's coastline.
 */
async function seaLevel(): Promise<void> {
  console.log('Sea-level curve');
  const raw = await download(
    'https://www.ncei.noaa.gov/pub/data/paleo/contributions_by_author/spratt2016/spratt2016-noaa.txt',
    path.join(CACHE, 'sealevel', 'spratt2016-noaa.txt'),
  );
  const rows = fs
    .readFileSync(raw, 'utf8')
    .split('\n')
    .filter((l) => /^\d/.test(l))
    .map((l) => l.split('\t').map(Number));
  const pts: [number, number][] = [];
  for (const r of rows) {
    const ka = r[0]!, short = r[1]!, long = r[5]!;
    const m = ka <= 5 ? 0 : ka <= 430 && Number.isFinite(short) ? short : long;
    if (!Number.isFinite(m)) continue;
    // Ages are before AD 1950; astronomical year 1950 − 1000·ka → historical numbering (no year 0).
    const astro = 1950 - ka * 1000;
    pts.push([astro <= 0 ? astro - 1 : astro, Math.round(m * 10) / 10]);
  }
  pts.sort((a, b) => a[0] - b[0]);
  pts.push([2030, 0]);
  const out = path.join(GEO, 'palaeo');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(
    path.join(out, 'sea-level.json'),
    JSON.stringify({
      points: pts,
      source:
        'Spratt, R. M. & Lisiecki, L. E. (2016), A Late Pleistocene sea level stack, Climate of the Past 12: 1079–1092, doi:10.5194/cp-12-1079-2016; data NOAA NCEI doi:10.25921/rd66-5820 (accessed 2026-12-13). Short stack 0–430 ka, long stack 431–798 ka, 1,000-year steps; set to 0 m after 5 ka.',
    }),
  );
  console.log(`  ${pts.length} points`);
}

// ---------- ice sheets ----------

const PALEOMIST = 'https://hs.pangaea.de/Maps/Global_Ice_Sheets/Gowan_ice_reconstruction.zip';
const ICE_REGIONS = ['North_America', 'Eurasia', 'Antarctica', 'Patagonia'];

async function rangeGet(url: string, a: number, b: number): Promise<Buffer> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, { headers: { Range: `bytes=${a}-${b}` } });
    if (res.status === 206) return Buffer.from(await res.arrayBuffer());
    if (attempt >= 3) throw new Error(`Range request failed (${res.status}): ${url}`);
    await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
  }
}

/** Members of a remote (zip64) archive, read from its central directory with range requests. */
async function remoteZipEntries(url: string): Promise<Map<string, { method: number; csize: number; off: number }>> {
  const size = Number((await fetch(url, { method: 'HEAD' })).headers.get('content-length'));
  const tail = await rangeGet(url, size - 65536, size - 1);
  const eocd = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  let cdOff = tail.readUInt32LE(eocd + 16), cdSize = tail.readUInt32LE(eocd + 12);
  const loc = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 0x06, 0x07]));
  if (loc >= 0) {
    const z64 = Number(tail.readBigUInt64LE(loc + 8));
    const rec = await rangeGet(url, z64, z64 + 55);
    cdSize = Number(rec.readBigUInt64LE(40));
    cdOff = Number(rec.readBigUInt64LE(48));
  }
  const cd = await rangeGet(url, cdOff, cdOff + cdSize - 1);
  const out = new Map<string, { method: number; csize: number; off: number }>();
  for (let p = 0; p + 46 <= cd.length && cd.readUInt32LE(p) === 0x02014b50; ) {
    const method = cd.readUInt16LE(p + 10);
    let csize = cd.readUInt32LE(p + 20), usize = cd.readUInt32LE(p + 24), off = cd.readUInt32LE(p + 42);
    const nlen = cd.readUInt16LE(p + 28), xlen = cd.readUInt16LE(p + 30), clen = cd.readUInt16LE(p + 32);
    const name = cd.toString('utf8', p + 46, p + 46 + nlen);
    for (let x = p + 46 + nlen; x < p + 46 + nlen + xlen; ) {
      const id = cd.readUInt16LE(x), l = cd.readUInt16LE(x + 2);
      let q = x + 4;
      if (id === 1) {
        if (usize === 0xffffffff) { usize = Number(cd.readBigUInt64LE(q)); q += 8; }
        if (csize === 0xffffffff) { csize = Number(cd.readBigUInt64LE(q)); q += 8; }
        if (off === 0xffffffff) off = Number(cd.readBigUInt64LE(q));
      }
      x += 4 + l;
    }
    out.set(name, { method, csize, off });
    p += 46 + nlen + xlen + clen;
  }
  return out;
}

/** OGR-GMT polygons (lon/lat): "# @P" starts an outer ring, "# @H" a hole, ">" a new feature. */
function parseOgrGmt(text: string): number[][][][] {
  const polys: number[][][][] = [];
  let ring: number[][] | null = null;
  for (const line of text.split('\n')) {
    if (line.startsWith('# @P')) {
      ring = [];
      polys.push([ring]);
    } else if (line.startsWith('# @H')) {
      ring = [];
      polys[polys.length - 1]?.push(ring);
    } else if (line.startsWith('>') || line.startsWith('#')) {
      continue;
    } else if (ring) {
      const [x, y] = line.trim().split(/\s+/).map(Number);
      if (Number.isFinite(x) && Number.isFinite(y)) ring.push([x!, y!]);
    }
  }
  return polys.map((p) => p.filter((r) => r.length >= 4)).filter((p) => p.length);
}

/** Ice-sheet outlines, 80 ka to today in 2.5 ka steps, from PaleoMIST 1.0 (Gowan et al. 2021). */
async function palaeoIce(): Promise<void> {
  console.log('Ice sheets (PaleoMIST 1.0)');
  const entries = await remoteZipEntries(PALEOMIST);
  const out = path.join(GEO, 'palaeo');
  fs.mkdirSync(out, { recursive: true });
  const steps: { age: number; file: string }[] = [];
  for (let age = 2500; age <= 80000; age += 2500) {
    const coords: number[][][][] = [];
    for (const region of ICE_REGIONS) {
      const name = `ice_reconstruction/margins/${region}/${age}.gmt`;
      const cached = path.join(CACHE, 'paleomist', region, `${age}.gmt`);
      if (!fs.existsSync(cached) || REFRESH) {
        const e = entries.get(name);
        if (!e) throw new Error(`Missing in archive: ${name}`);
        const b = await rangeGet(PALEOMIST, e.off, e.off + 30 + 1024 + e.csize);
        const start = 30 + b.readUInt16LE(26) + b.readUInt16LE(28);
        const raw = b.subarray(start, start + e.csize);
        fs.mkdirSync(path.dirname(cached), { recursive: true });
        fs.writeFileSync(cached, e.method === 8 ? zlib.inflateRawSync(raw) : raw);
      }
      coords.push(...parseOgrGmt(fs.readFileSync(cached, 'utf8')));
    }
    const tmp = path.join(CACHE, 'paleomist', `ice-${age}.geojson`);
    fs.writeFileSync(
      tmp,
      JSON.stringify({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: { age }, geometry: { type: 'MultiPolygon', coordinates: coords } }] }),
    );
    const file = `ice-${age}.topo.json`;
    await shape(`-i ${q(tmp)} -clean -dissolve2 -filter-slivers min-area=200km2 -simplify 4% keep-shapes -rename-layers ice -o ${q(path.join(out, file))} format=topojson quantization=1e5 force`);
    steps.push({ age, file });
    console.log(`  ${age} BP: ${(fs.statSync(path.join(out, file)).size / 1024).toFixed(0)} KB`);
  }
  fs.writeFileSync(
    path.join(out, 'ice-index.json'),
    JSON.stringify({
      steps,
      source:
        'Ice sheets: PaleoMIST 1.0 (Gowan, E. J. et al. 2021, Nature Communications 12: 1199, doi:10.1038/s41467-021-21469-w; data doi:10.1594/PANGAEA.905800), CC BY 4.0; margins for North America, Eurasia, Antarctica and Patagonia, simplified (modified). Mountain glaciers are not included.',
    }),
  );
}

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
if (!only || only === 'vectors') await naturalEarth();
if (!only || only === 'basemaps') await historicalBasemaps();
if (!only || only === 'relief') await relief();
if (!only || only === 'relief' || only === 'relief-detail') await reliefDetail();
if (!only || only === 'palaeo-coast') await palaeoCoast();
if (!only || only === 'sea-level') await seaLevel();
if (!only || only === 'palaeo-ice') await palaeoIce();
console.log('✓ Geodata prepared.');
