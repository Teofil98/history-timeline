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

check(errors.length === 0, `no page errors${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
await browser.close();
console.log(`\n${passed} passed, ${failures.length} failed.`);
process.exit(failures.length ? 1 : 0);
