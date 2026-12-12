/*
 * npm run prepare-geo — download and simplify geodata (developer tool; the outputs are committed).
 *
 *   Natural Earth (public domain)            → geo/base/*.topo.json
 *   aourednik/historical-basemaps (GPL-3.0)  → geo/historical-basemaps/<year>.topo.json + index.json
 *
 * Raw downloads are cached in geo/.cache (gitignored). Pass --refresh to download again.
 */
import fs from 'node:fs';
import path from 'node:path';
// @ts-expect-error mapshaper ships no type declarations
import mapshaper from 'mapshaper';
import { GEO } from './lib/paths';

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

await naturalEarth();
await historicalBasemaps();
console.log('✓ Geodata prepared.');
