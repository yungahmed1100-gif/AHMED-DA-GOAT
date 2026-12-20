import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { preview } from 'vite';
import { launchBrowser } from '../browser.mjs';

export const OUT = 'verify-output';
export const DESKTOP = { width: 1440, height: 900 };
export const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

export const { values } = parseArgs({ options: { url: { type: 'string' }, only: { type: 'string' }, quick: { type: 'boolean' } } });
const server = values.url ? null : await preview({ preview: { port: 4317 }, logLevel: 'error' });
const url = values.url ?? server.resolvedUrls.local[0];
mkdirSync(OUT, { recursive: true });

export const results = [];
export const problems = [];
export const check = (name, passed, detail = '') => results.push({ name, passed: Boolean(passed), detail: String(detail) });
const browser = await launchBrowser({ args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });

export async function close() {
  await browser.close();
  await server?.close();
}

export async function open(options, prepare) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  if (prepare) await page.addInitScript(prepare);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('h1').waitFor();
  return { page, context };
}

export const waitForLights = (page) =>
  page.waitForFunction(() => {
    const canvas = document.querySelector('.hero canvas');
    return canvas?.dataset.figure === 'ready' && canvas.dataset.lights === 'steady' && getComputedStyle(document.querySelector('.hero-copy')).opacity === '1';
  }, null, { timeout: 30000 });

const HEAD_POSES = '15';

export const waitForPoses = (page) =>
  page.waitForFunction((count) => document.querySelector('.hero canvas').dataset.views === count, HEAD_POSES, { timeout: 60000 });

/** Waits for a moment in the headline's cycle, such as '2 resolving' or 'held'. */
export const waitForHeadline = (page, moment) =>
  page.waitForFunction((wanted) => document.querySelector('.hero canvas').dataset.headline?.endsWith(wanted), moment, { timeout: 30000, polling: 'raf' });

/** Waits for a moment in the look over the glasses that phones show: front, moving, over or shut. */
export const waitForGlance = (page, moment) =>
  page.waitForFunction((wanted) => document.querySelector('.hero canvas').dataset.glance === wanted, moment, { timeout: 30000, polling: 'raf' });

export const wallDraws = (page) => page.evaluate(() => Number(document.querySelector('.hero canvas').dataset.wallDraws));

export const passFrames = (page, count) =>
  page.evaluate((frames) => new Promise((resolve) => {
    const step = (left) => (left ? requestAnimationFrame(() => step(left - 1)) : resolve());
    step(frames);
  }), count);

/** Waits until a project card has landed and both its bars burn steadily. */
export const settled = (page, index) =>
  page.waitForFunction((position) => {
    const item = document.querySelectorAll('#work li')[position];
    const top = item.querySelector('article').getBoundingClientRect().top;
    const copyShift = getComputedStyle(item.querySelector('.project-copy')).transform;
    const bars = [...item.querySelectorAll('[data-lit]')];
    return Math.abs(top) < 2 && (copyShift === 'none' || Math.abs(new DOMMatrix(copyShift).f) < 0.5) && bars.length === 2 && bars.every((bar) => getComputedStyle(bar).opacity === '1' && getComputedStyle(bar.parentElement).opacity > 0.99);
  }, index, { timeout: 15000 });

/** After the long way back to the top, the hero still has to rise into place. */
export const heroRests = (page) => page.evaluate(() => new Promise((resolve) => {
  const hero = document.querySelector('.hero');
  const watch = (last, calm) => requestAnimationFrame(() => {
    const now = hero.style.transform;
    if (now === last && calm > 20) resolve();
    else watch(now, now === last ? calm + 1 : 0);
  });
  watch('', 0);
}));
