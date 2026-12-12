import { fileURLToPath } from 'node:url';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const CONTENT = path.join(ROOT, 'content');
export const SCHEMAS = path.join(ROOT, 'schemas');
export const GEO = path.join(ROOT, 'geo');
export const ASSETS = path.join(ROOT, 'assets');
export const OUT = path.join(ROOT, 'public', 'data');

export function rel(p: string): string {
  return path.relative(ROOT, p).split(path.sep).join('/');
}
