/*
 * npm run prepare-geo — download and simplify geodata (developer tool; the outputs are committed).
 *
 *   Natural Earth vectors (public domain)    → geo/base/*.topo.json
 *   aourednik/historical-basemaps (GPL-3.0)  → geo/historical-basemaps/<year>.topo.json + index.json
 *   Natural Earth I shaded relief (PD)       → geo/relief/<level>/<col>_<row>.webp, pre-projected
 *                                              into the map's world space (src/map/projection.ts)
 *   + Terrain Tiles (AWS Open Data; SRTM,    → extra-detail relief levels 5–7 over the Mediterranean
 *     GMTED, ETOPO1, EU-DEM…)                  and Italy (Natural Earth colours, finer hill shading)
 *
 * Raw downloads are cached in geo/.cache (gitignored). Flags:
 *   --refresh        download again
 *   --only=<part>    run one part: vectors | basemaps | relief | relief-detail
 */
import fs from 'node:fs';
import path from 'node:path';
// @ts-expect-error mapshaper ships no type declarations
import mapshaper from 'mapshaper';
import AdmZip from 'adm-zip';
import sharp from 'sharp';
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
    ['ne_10m_land.geojson', 'land-10m', '-simplify 15% keep-shapes -filter-fields scalerank'],
  ];
  for (const [src, name, opts] of layers) {
    const raw = await download(`${NE}/${src}`, path.join(CACHE, 'natural-earth', src));
    await shape(
      `-i ${q(raw)} ${opts} -o ${q(path.join(out, `${name}.topo.json`))} format=topojson quantization=1e5 force`,
    );
  }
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
  const tx0 = Math.floor(lonToX(r.west, z)) - 1, tx1 = Math.floor(lonToX(r.east, z)) + 1;
  const ty0 = Math.floor(latToY(r.north, z)) - 1, ty1 = Math.floor(latToY(r.south, z)) + 1;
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

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
if (!only || only === 'vectors') await naturalEarth();
if (!only || only === 'basemaps') await historicalBasemaps();
if (!only || only === 'relief') await relief();
if (!only || only === 'relief' || only === 'relief-detail') await reliefDetail();
console.log('✓ Geodata prepared.');
