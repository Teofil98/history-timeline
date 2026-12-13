/**
 * The map's fixed "world space". Everything (relief tiles, borders, markers) is projected
 * once into this space with Equal Earth; zooming and panning are a plain affine transform
 * on top (d3-zoom), so cached paths and pre-projected relief tiles stay valid.
 * Shared by the app and scripts/prepare-geo.ts — change it only together with the tiles.
 */
import { geoEqualEarth, type GeoProjection } from 'd3-geo';

/** World-space width in units. */
export const WORLD_W = 4096;

export function makeProjection(): GeoProjection {
  return geoEqualEarth().fitWidth(WORLD_W, { type: 'Sphere' });
}

const proj = makeProjection();
const bounds = (() => {
  // Height of the sphere in world units.
  const top = proj([0, 90])!;
  const bottom = proj([0, -90])!;
  return { top: top[1], bottom: bottom[1] };
})();

/** World-space height in units. */
export const WORLD_H = Math.ceil(bounds.bottom);

/** Relief tile pyramid: level L is RELIEF_BASE * 2^L pixels across the world. */
export const RELIEF_TILE = 512;
export const RELIEF_BASE = 1024;
export const RELIEF_MAX_LEVEL = 4;
/** Region (lon/lat box) that gets the most detailed Natural Earth relief level. */
export const RELIEF_DETAIL_REGION = { west: -25, east: 95, south: 0, north: 66 };

/**
 * Extra-detail relief levels above RELIEF_MAX_LEVEL, each over a smaller region, built from
 * elevation data (see scripts/prepare-geo.ts). `dem` is the terrain-tile zoom sampled for the level.
 */
export const RELIEF_EXTRA_LEVELS = [
  { level: 5, dem: 7, region: { west: -25, east: 95, south: 0, north: 66 } }, // same as level 4
  { level: 6, dem: 8, region: { west: -15, east: 75, south: 5, north: 60 } }, // Europe, North Africa, the Near East and Persia
  { level: 7, dem: 9, region: { west: -10, east: 50, south: 14, north: 52 } }, // Mediterranean, Nile to Meroe, Mesopotamia
] as const;

export function reliefLevelSize(level: number): { width: number; height: number; cols: number; rows: number } {
  const width = RELIEF_BASE * 2 ** level;
  const height = Math.ceil((width * WORLD_H) / WORLD_W);
  return { width, height, cols: Math.ceil(width / RELIEF_TILE), rows: Math.ceil(height / RELIEF_TILE) };
}
