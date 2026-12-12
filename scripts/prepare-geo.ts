/*
 * npm run prepare-geo — download and simplify geodata (developer tool; the outputs are committed).
 *
 *   Natural Earth vectors (public domain)    → geo/base/*.topo.json
 *   aourednik/historical-basemaps (GPL-3.0)  → geo/historical-basemaps/<year>.topo.json + index.json
 *   Natural Earth I shaded relief (PD)       → geo/relief/<level>/<col>_<row>.webp, pre-projected
 *                                              into the map's world space (src/map/projection.ts)
 *
 * Raw downloads are cached in geo/.cache (gitignored). Flags:
 *   --refresh        download again
 *   --only=<part>    run one part: vectors | basemaps | relief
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

async function download(url: string, dest: string): Promise<string> {
  if (!REFRESH && fs.existsSync(dest) && fs.statSync(dest).size > 0) return dest;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}): ${url}`);
  fs.writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
  console.log(`  downloaded ${path.basename(dest)}`);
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

const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7);
if (!only || only === 'vectors') await naturalEarth();
if (!only || only === 'basemaps') await historicalBasemaps();
if (!only || only === 'relief') await relief();
console.log('✓ Geodata prepared.');
