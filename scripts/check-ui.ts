/// <reference lib="dom" />
/*
 * npm run check:ui — drives the built app in a headless browser and checks what unit tests cannot:
 * the timeline following the current time, stories starting at chapter 1, and hand-made borders
 * appearing at their keyframe years. A report; exits with 1 if a check fails.
 *
 * Needs the app served first, e.g. `npm run build && npx vite preview --port 4179`.
 * Options: --url=http://localhost:4179 (default), and the environment variable CHROMIUM_PATH to use
 * an installed Chromium instead of Playwright's own browser.
 */
import { chromium, type Page } from '@playwright/test';
import { loadCorpus } from './lib/content';
import { formatYear } from '../src/util/years';

const base = process.argv.find((a) => a.startsWith('--url='))?.slice(6) ?? 'http://localhost:4179';
const corpus = loadCorpus();
const failures: string[] = [];
let passed = 0;
const check = (ok: boolean, what: string) => {
  if (ok) passed++;
  else failures.push(what);
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`);
};

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));

async function go(hash: string, wait = 1500) {
  await page.evaluate((h) => (location.hash = h), hash);
  await page.waitForTimeout(wait);
}

/** Is the current-time handle inside the visible track of the bottom strip? */
async function cursorInView(p: Page): Promise<boolean> {
  const handle = await p.locator('footer.strip .handle').first().boundingBox();
  const strip = await p.locator('footer.strip').boundingBox();
  if (!handle || !strip) return false;
  const x = handle.x + handle.width / 2;
  return x >= strip.x + 200 && x <= strip.x + strip.width - 16; // the strip's left gutter is 200 px
}

await page.goto(base + '/');
await page.waitForTimeout(3500);

// 1. Stories chosen in the story book start at chapter 1, for every period they appear in.
for (const story of corpus.stories.map((s) => s.data)) {
  const lane = corpus.lanes?.data.lanes.find((l) => l.id === story.lane);
  if (!lane) continue;
  await go('#year=-753');
  await page.keyboard.press('b');
  await page.waitForTimeout(400);
  const slices = corpus.lanes?.data.slices ?? [];
  let opened = false;
  for (const sl of slices) {
    const tab = page.locator('.book .toc button').filter({ hasText: sl.name }).first();
    if (!(await tab.count())) continue;
    await tab.click();
    await page.waitForTimeout(200);
    const card = page.locator('.book button.card').filter({ has: page.locator('.t', { hasText: story.title }) }).first();
    if (!(await card.count())) continue;
    await card.click();
    await page.waitForTimeout(1200);
    const hash = await page.evaluate(() => location.hash);
    const firstOverview = corpus.entries.find((e) => e.data.id === story.chapters[0]?.entry)?.data.type === 'overview';
    // The first period a story appears in must open it at chapter 1 when chapter 1 is the overview.
    if (firstOverview) check(/chapter=1(&|$)/.test(hash), `story "${story.title}" from ${sl.name} opens at chapter 1 (${hash})`);
    check(await cursorInView(page), `story "${story.title}": timeline cursor in view after opening`);
    opened = true;
    break;
  }
  if (!opened) console.log(`skip story "${story.title}": not listed in any period`);
  await page.keyboard.press('Escape');
}

// 2. The timeline follows jumps: far chapters, typed years in both directions.
for (const story of corpus.stories.map((s) => s.data).slice(0, 4)) {
  for (const ch of [1, story.chapters.length, Math.ceil(story.chapters.length / 2)]) {
    await go(`#story=${story.id}&chapter=${ch}`);
    check(await cursorInView(page), `timeline cursor in view at ${story.id} chapter ${ch}`);
  }
}
for (const y of [-4400, 117, -2004, 1500, -753]) {
  await go(`#year=${y}`);
  check(await cursorInView(page), `timeline cursor in view after jumping to ${formatYear(y)}`);
}

// 3. Hand-made borders: each keyframe year says so in the map's border note.
for (const k of corpus.keyframes) {
  const lane = corpus.lanes?.data.lanes.find((l) => l.id === k.lane);
  await go(`#year=${k.year}`, 1200);
  const note = await page.locator('text=/hand-made map of/').allInnerTexts();
  const want = `${lane?.name}: hand-made map of ${formatYear(k.year)}`;
  check(note.some((t) => t.startsWith(want)), `border note at ${formatYear(k.year)} names the ${k.lane} keyframe`);
  if (k.until !== undefined) {
    await go(`#year=${k.until}`, 1200);
    const after = await page.locator('text=/hand-made map of/').allInnerTexts();
    check(!after.some((t) => t.startsWith(`${lane?.name}:`)), `${k.lane} keyframe ${formatYear(k.year)} ends at ${formatYear(k.until)}`);
  }
}

// 4. Clicking a territory opens its country window without moving the time (owner, 2026-12-16). The test hovers a
// grid of points until the hover card offers a lane territory ("Click for details"), then clicks there.
for (const [year, lon, lat] of [
  [-2240, 45.5, 32.0],
  [-300, 12.8, 42.3],
  [117, 12.5, 42.5],
] as const) {
  await go(`#year=${year}&map=${lon},${lat},8`, 2500);
  const box = await page.locator('canvas.interactive').boundingBox();
  let target: [number, number] | null = null;
  let laneName = '';
  if (box) {
    search: for (let fy = 0.25; fy <= 0.7; fy += 0.05)
      for (let fx = 0.4; fx <= 0.8; fx += 0.03) {
        const x = box.x + box.width * fx;
        const y = box.y + box.height * fy;
        await page.mouse.move(x, y);
        await page.waitForTimeout(60);
        const card = await page.locator('.hovercard').allInnerTexts();
        const hit = card.find((c) => c.includes('Click for details'));
        if (hit) {
          target = [x, y];
          laneName = hit.trim().split('\n')[0]!.trim();
          break search;
        }
      }
  }
  if (!target) {
    check(false, `found a lane territory to click at ${formatYear(year)}`);
    continue;
  }
  await page.mouse.click(target[0], target[1]);
  await page.waitForTimeout(800);
  const hash = await page.evaluate(() => location.hash);
  const win = await page.locator('.window .country').count();
  check(
    hash.includes(`year=${year}`) && win > 0,
    `clicking ${laneName || 'a territory'} at ${formatYear(year)} opens its country window and keeps the year (${hash})`,
  );
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
}

// 5. Clicking a marker that is on the map opens it without moving the time (owner, 2026-12-16): e.g.
// the Cloaca Maxima at 300 BC used to jump to Tarquinius Priscus in 616 BC.
for (const [year, lon, lat] of [
  [-300, 12.49, 41.89],
  [-2240, 46.0, 31.5],
] as const) {
  await go(`#year=${year}&map=${lon},${lat},14`, 2500);
  const box = await page.locator('canvas.interactive').boundingBox();
  let clicked = '';
  if (box)
    search: for (let fy = 0.25; fy <= 0.75; fy += 0.04)
      for (let fx = 0.4; fx <= 0.8; fx += 0.02) {
        const x = box.x + box.width * fx;
        const y = box.y + box.height * fy;
        await page.mouse.move(x, y);
        await page.waitForTimeout(120);
        const card = (await page.locator('.hovercard').allInnerTexts())[0];
        const [kicker, title] = (card ?? '').split('\n');
        if (kicker && /^(city|monument|battle|siege|site|route)\b/i.test(kicker.trim())) {
          await page.mouse.click(x, y);
          clicked = title ?? kicker;
          break search;
        }
      }
  await page.waitForTimeout(800);
  const hash = await page.evaluate(() => location.hash);
  check(!!clicked && hash.includes(`year=${year}`), `clicking the marker "${clicked}" at ${formatYear(year)} keeps the year (${hash})`);
  await page.keyboard.press('Escape');
}

// 6. Lane territory only in the lane's years (owner, 2026-12-16; src/map/laneYears.ts): the 700 BC
// snapshot's Babylonia is Mesopotamia's in 560 BC and gone after the lane ends in 539 BC; the Franks of
// AD 450, before the France lane begins in 481, are drawn uncoloured, as a people.
/** Hover cards met over a grid of the map, as "KICKER | title". */
async function sweep(year: number, lon: number, lat: number, z: number): Promise<Set<string>> {
  await go(`#year=${year}&map=${lon},${lat},${z}`, 2500);
  const box = await page.locator('canvas.interactive').boundingBox();
  const seen = new Set<string>();
  if (box)
    for (let fy = 0.1; fy <= 0.8; fy += 0.05)
      for (let fx = 0.25; fx <= 0.95; fx += 0.035) {
        await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy);
        await page.waitForTimeout(80);
        const card = (await page.locator('.hovercard').allInnerTexts())[0];
        if (card) seen.add(card.split('\n').slice(0, 2).map((s) => s.trim()).join(' | '));
      }
  return seen;
}
{
  const before = await sweep(-560, 45, 33, 10);
  check(before.has('MESOPOTAMIA | Babylonia'), `560 BC: Babylonia is drawn as Mesopotamia's territory`);
  const after = await sweep(-520, 45, 33, 10);
  const left = [...after].filter((c) => /\| (Assyria|Babylonia|Elam|Hittites)$/.test(c));
  check(left.length === 0, `520 BC, after the Mesopotamia lane ends: no Assyria, Babylonia, Elam or Hittites${left.length ? ` (${left.join(', ')})` : ''}`);
  const franks = await sweep(450, 6.7, 51.5, 20);
  check(franks.has('TERRITORY | Franks'), `AD 450, before the France lane begins: the Franks are drawn uncoloured`);
}

// 7. Country windows list the sourced relations (content/relations/): Mari as Sargon's subject in 2300 BC
// (Sargon's inscription), and the Latin League bound to Rome by the Foedus Cassianum in 396 BC.
/** Hovers a grid of the map until the hover card's title matches, clicks there, returns the window text. */
async function countryText(year: number, lon: number, lat: number, z: number, title: RegExp): Promise<string> {
  await go(`#year=${year}&map=${lon},${lat},${z}`, 2500);
  const box = await page.locator('canvas.interactive').boundingBox();
  if (box)
    for (let fy = 0.25; fy <= 0.75; fy += 0.03)
      for (let fx = 0.45; fx <= 0.8; fx += 0.02) {
        const x = box.x + box.width * fx;
        const y = box.y + box.height * fy;
        await page.mouse.move(x, y);
        await page.waitForTimeout(60);
        const card = (await page.locator('.hovercard').allInnerTexts())[0] ?? '';
        if (!title.test(card.split('\n')[1]?.trim() ?? '')) continue;
        await page.mouse.click(x, y);
        await page.waitForTimeout(800);
        const text = (await page.locator('.window .country').allInnerTexts()).join('\n');
        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        return text;
      }
  return '';
}
{
  const mari = await countryText(-2300, 40.9, 34.55, 40, /^Mari/);
  check(/Subject of\s+Akkad/.test(mari), `2300 BC: Mari's country window says it is subject of Akkad${mari ? '' : ' (window not found)'}`);
  const latins = await countryText(-396, 12.7, 41.8, 22, /Latin/);
  check(/Foedus Cassianum/.test(latins), `396 BC: the Latin League's country window lists the Foedus Cassianum${latins ? '' : ' (window not found)'}`);
}

check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
console.log(`\n${passed} passed, ${failures.length} failed.`);
process.exit(failures.length ? 1 : 0);
