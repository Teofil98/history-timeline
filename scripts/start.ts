/*
 * npm start — the one command for everyday reading (PLAN.md 3):
 *   1. rebuild public/data if content changed,
 *   2. rebuild the app into dist/ if the app or data changed,
 *   3. serve dist/ on http://localhost:4173 and open the browser.
 * Pure Node, so it behaves the same on Windows and Linux.
 *   --no-open   do not open a browser window
 */
import fs from 'node:fs';
import path from 'node:path';
import { build, preview } from 'vite';
import { buildContent, contentIsStale } from './build-content';
import { hashPaths } from './lib/fsutil';
import { ROOT } from './lib/paths';

const APP_INPUTS = [
  'src',
  'index.html',
  'vite.config.ts',
  'svelte.config.js',
  'package-lock.json',
  'public',
];
const APP_HASH = path.join(ROOT, 'dist', '.app-hash');

if (contentIsStale()) {
  console.log('Content changed: building public/data …');
  if (!buildContent()) process.exit(1);
} else {
  console.log('✓ Content unchanged.');
}

const appHash = hashPaths(ROOT, APP_INPUTS);
const builtHash = fs.existsSync(APP_HASH) ? fs.readFileSync(APP_HASH, 'utf8') : '';
if (appHash !== builtHash) {
  console.log('Building the app …');
  await build({ root: ROOT, logLevel: 'warn' });
  fs.writeFileSync(APP_HASH, appHash);
  console.log('✓ App built.');
} else {
  console.log('✓ App unchanged.');
}

const server = await preview({
  root: ROOT,
  preview: { open: !process.argv.includes('--no-open') },
});
server.printUrls();
console.log('Press Ctrl+C to stop.');
