// Uses the built page like a visitor and checks what usually breaks.
//   npm run build && npm run verify            checks dist/
//   npm run verify -- --url http://localhost:5173
// Screenshots go to verify-output/.
import { mkdirSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { preview } from 'vite';
import { launchBrowser } from './browser.mjs';

const MIN_TOUCH_PX = 44;
const MIN_CONTRAST = 4.5;
const MAX_WEAK_SHARE = 0.01;
const SLOW_FRAME_MS = 50;
const MAX_SLOW_SHARE = 0.05;
const IDLE_FRAMES = 60;
const PARALLEL = 3;
const OUT = 'verify-output';
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 };

const { values } = parseArgs({ options: { url: { type: 'string' } } });
const server = values.url ? null : await preview({ preview: { port: 4317 }, logLevel: 'error' });
const url = values.url ?? server.resolvedUrls.local[0];
mkdirSync(OUT, { recursive: true });

const results = [];
const check = (name, passed, detail = '') => results.push({ name, passed: Boolean(passed), detail: String(detail) });
const browser = await launchBrowser({ args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
const problems = [];

async function open(options, prepare) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  if (prepare) await page.addInitScript(prepare);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.locator('h1').waitFor();
  return { page, context };
}

const waitForLights = (page) =>
  page.waitForFunction(() => {
    const canvas = document.querySelector('.hero canvas');
    return canvas?.dataset.figure === 'ready' && canvas.dataset.lights === 'steady' && getComputedStyle(document.querySelector('.hero-copy')).opacity === '1';
  }, null, { timeout: 30000 });
const HEAD_POSES = '15';
const waitForPoses = (page) =>
  page.waitForFunction((count) => document.querySelector('.hero canvas').dataset.views === count, HEAD_POSES, { timeout: 60000 });
const wallDraws = (page) => page.evaluate(() => Number(document.querySelector('.hero canvas').dataset.wallDraws));
const passFrames = (page, count) =>
  page.evaluate((frames) => new Promise((resolve) => {
    const step = (left) => (left ? requestAnimationFrame(() => step(left - 1)) : resolve());
    step(frames);
  }), count);

/** Mean brightness, 0 to 255, of a part of the screen. */
async function brightness(page, clip) {
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, image.width, image.height).data;
    let sum = 0;
    for (let index = 0; index < pixels.length; index += 4) sum += (pixels[index] + pixels[index + 1] + pixels[index + 2]) / 3;
    return sum / (pixels.length / 4);
  }, shot);
}

/** Finds a bar the way a visitor does: by moving down until the cursor offers to grab. */
async function findBar(page, x, fromY, toY) {
  for (let y = fromY; y < toY; y += 6) {
    await page.mouse.move(x, y);
    if (await page.evaluate(() => document.querySelector('.hero canvas').style.cursor === 'grab')) return y;
  }
  return null;
}

async function checkLights() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  const struck = await wallDraws(page);
  check('The tubes flicker on load', struck > 10, `${struck} wall redraws`);
  await passFrames(page, IDLE_FRAMES);
  check('An idle page never relights the wall', (await wallDraws(page)) === struck);
  await page.screenshot({ path: `${OUT}/desktop.png` });

  const heading = await page.locator('h1').boundingBox();
  const letters = { x: heading.x, y: heading.y, width: 500, height: heading.height };
  const lit = await brightness(page, letters);
  const washer = page.getByRole('switch', { name: /Wall washer/ });
  await washer.click();
  await waitForLights(page);
  await passFrames(page, 2);
  const unlit = await brightness(page, letters);
  check('Switching the washer off darkens the letters', unlit < lit * 0.5, `${lit.toFixed(0)} to ${unlit.toFixed(0)}`);
  check('Switches are announced', (await page.locator('form p[role=status]').textContent()) === 'Wall washer off.');
  await washer.click();
  await waitForLights(page);

  const startY = await findBar(page, 300, 90, heading.y);
  check('A bar can be picked up', startY !== null, `at y ${startY}`);
  await page.mouse.move(300, startY + 4);
  await page.mouse.down();
  await page.mouse.move(340, startY - 70, { steps: 8 });
  await page.mouse.up();
  await passFrames(page, 2);
  const movedY = await findBar(page, 300, 90, heading.y);
  check('Dragging moves the bar', movedY !== null && Math.abs(movedY - (startY - 74)) < 14, `y ${startY} to ${movedY}`);
  await page.screenshot({ path: `${OUT}/desktop-dragged.png` });
  await page.getByRole('button', { name: 'Reset' }).click();
  await passFrames(page, 2);
  check('Reset puts the bar back', (await findBar(page, 300, 90, heading.y)) === startY);
  await context.close();
}

/** Where the bright rims of the glasses sit on screen, which tells how the head is held. */
async function findGlasses(page, clip) {
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
    let [x, y, count] = [0, 0, 0];
    for (let index = 0; index < pixels.length; index += 4) {
      // the lenses are the only large area on the face that is nearly black
      if (pixels[index] + pixels[index + 1] + pixels[index + 2] > 75) continue;
      x += (index / 4) % image.width;
      y += Math.floor(index / 4 / image.width);
      count += 1;
    }
    return { x: x / count, y: y / count };
  }, shot);
}

async function checkHead() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await waitForPoses(page);
  const figure = await page.evaluate(() => document.querySelector('.hero canvas').dataset.face.split(' ').map(Number));
  const [faceX, faceY] = figure;
  const clip = { x: faceX - 75, y: faceY - 45, width: 150, height: 90 };
  const look = async (x, y, name) => {
    await page.mouse.move(x, y);
    await passFrames(page, 100);
    if (name) await page.screenshot({ path: `${OUT}/look-${name}.png` });
    return findGlasses(page, clip);
  };
  const front = await look(faceX, faceY, 'front');
  const left = await look(30, faceY, 'left');
  const right = await look(1430, faceY, 'right');
  const up = await look(faceX, 5, 'up');
  const down = await look(faceX, 890, 'down');
  check('The head turns to a cursor on the left and right', left.x < right.x - 6, `lenses at ${left.x.toFixed(0)} and ${right.x.toFixed(0)}`);
  check('The head tilts to a cursor above and below', up.y < down.y - 4, `lenses at ${up.y.toFixed(0)} and ${down.y.toFixed(0)}`);
  await look(30, 5);
  await page.evaluate(() => document.documentElement.dispatchEvent(new PointerEvent('pointerleave')));
  await passFrames(page, 110);
  const rested = await findGlasses(page, clip);
  check('The head faces front again when the cursor leaves', Math.hypot(rested.x - front.x, rested.y - front.y) < 2.5, `${Math.hypot(rested.x - front.x, rested.y - front.y).toFixed(1)} px off`);
  await context.close();
}

async function checkKeyboard() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await page.keyboard.press('Tab');
  check('Keyboard: the skip link comes first', await page.evaluate(() => document.activeElement.getAttribute('href') === '#work'));
  const uplight = page.getByRole('switch', { name: /Uplight/ });
  await uplight.focus();
  await page.keyboard.press('Space');
  const hasRing = await uplight.evaluate((element) => getComputedStyle(element).outlineStyle !== 'none');
  check('Keyboard: Space works a switch, with a focus ring', (await uplight.isChecked()) && hasRing);
  await page.getByLabel('Dimmer').focus();
  await page.keyboard.press('Home');
  check('Keyboard: the dimmer reports its level', (await page.locator('output').textContent()) === '5%');
  await waitForLights(page);
  await page.screenshot({ path: `${OUT}/desktop-dimmed.png` });
  await context.close();
}

async function checkReducedMotion() {
  const { page, context } = await open({ viewport: DESKTOP, reducedMotion: 'reduce' });
  await waitForLights(page);
  const draws = await wallDraws(page);
  check('Reduced motion: the bars are simply on', draws <= 4, `${draws} wall redraws`);
  const clip = { x: 60, y: 300, width: 500, height: 120 };
  const before = (await page.screenshot({ clip })).toString('base64');
  await passFrames(page, 30);
  check('Reduced motion: nothing drifts', before === (await page.screenshot({ clip })).toString('base64'));
  await context.close();
}

async function checkWithoutWebGL() {
  const { page, context } = await open({ viewport: DESKTOP }, () => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(kind, ...rest) {
      return kind.startsWith('webgl') ? null : original.call(this, kind, ...rest);
    };
  });
  await page.locator('.still-wall').waitFor({ state: 'attached' });
  const state = await page.evaluate(() => ({
    hasCanvas: Boolean(document.querySelector('.hero canvas')),
    clip: getComputedStyle(document.querySelector('h1')).backgroundClip,
  }));
  check('Without WebGL: still version, panel hidden', !state.hasCanvas && state.clip === 'text' && !(await page.locator('form').isVisible()));
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.hero-copy')).opacity === '1');
  await page.screenshot({ path: `${OUT}/no-webgl.png` });
  await context.close();
}

async function checkPhone() {
  const { page, context } = await open(PHONE);
  await waitForLights(page);
  await page.screenshot({ path: `${OUT}/phone.png` });
  const small = await page.evaluate((minimum) =>
    [...document.querySelectorAll('.hero a, .hero button, .hero label:has(input), main a, main button, footer a')]
      .map((element) => ({ element, height: element.offsetHeight }))
      .filter(({ height }) => height > 0 && height < minimum)
      .map(({ element, height }) => `${element.textContent.trim().slice(0, 16)} ${height}`), MIN_TOUCH_PX);
  check(`Phone: touch targets are at least ${MIN_TOUCH_PX} px tall`, small.length === 0, small.join(', '));
  const heading = await page.locator('h1').boundingBox();
  const level = await brightness(page, { x: heading.x, y: heading.y, width: heading.width, height: heading.height });
  check('Phone: the headline is lit', level > 45, level.toFixed(0));
  await context.close();
}

/** Hides the copy, then compares its colour with the wall pixels behind every line. */
async function checkContrast(options) {
  const { width, height } = options.viewport;
  const { page, context } = await open(options);
  await waitForLights(page);
  const uplight = page.getByRole('switch', { name: /Uplight/ });
  await uplight.click();
  await waitForLights(page);
  const blocks = await page.evaluate(() =>
    [...document.querySelectorAll('.hero-copy p, .hero nav a, .hero form p:not([role=status])')].filter((element) => element.offsetParent).map((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return { text: element.textContent.slice(0, 20), color: getComputedStyle(element).color, lines: [...range.getClientRects()].map(({ x, y, width, height }) => ({ x, y, width, height })) };
    }));
  await page.addStyleTag({ content: '.hero-copy p, .hero nav a, .hero form p { color: transparent !important; transition: none !important }' });
  const shot = (await page.screenshot()).toString('base64');
  const weak = await page.evaluate(async ({ blocks, shot, minimum, maxShare }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${shot}`;
    await image.decode();
    const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d', { willReadFrequently: true });
    const channel = (value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4);
    const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    return blocks.map(({ text, color, lines }) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      const ink = luminance(context.getImageData(0, 0, 1, 1).data);
      context.drawImage(image, 0, 0);
      let [bad, total] = [0, 0];
      for (const { x, y, width, height } of lines) {
        const { data } = context.getImageData(x, y, width, height);
        for (let index = 0; index < data.length; index += 16) {
          const wall = luminance([data[index], data[index + 1], data[index + 2]]);
          total += 1;
          if ((Math.max(ink, wall) + 0.05) / (Math.min(ink, wall) + 0.05) < minimum) bad += 1;
        }
      }
      return { text, share: bad / total };
    }).filter(({ share }) => share > maxShare).map(({ text, share }) => `"${text}" ${Math.round(share * 100)}%`);
  }, { blocks, shot, minimum: MIN_CONTRAST, maxShare: MAX_WEAK_SHARE });
  check(`Copy is readable with every light on at ${width}x${height}`, weak.length === 0, weak.join(', '));
  await context.close();
}

async function checkWidths() {
  const { page, context } = await open({ viewport: DESKTOP, reducedMotion: 'reduce' });
  const wide = [];
  for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await waitForLights(page);
    await passFrames(page, 3);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const cut = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, p, a, form')].filter((element) => {
      const box = element.getBoundingClientRect();
      return box.width > 1 && getComputedStyle(element).position !== 'fixed' && (box.right > window.innerWidth + 1 || box.left < -1);
    }).map((element) => element.textContent.slice(0, 16)));
    if (spill > 0 || cut.length) wide.push(`${width}: ${spill}px ${cut.join('/')}`);
    await page.screenshot({ path: `${OUT}/width-${width}.png` });
  }
  check('Nothing is cut off from 320 to 1920 px', wide.length === 0, wide.join(', '));
  await context.close();
}

async function checkWork() {
  const { page, context } = await open({ viewport: DESKTOP });
  const anchors = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((link) => link.getAttribute('href')).filter((href) => !document.querySelector(href)));
  check('Every in-page link has a target', anchors.length === 0, anchors.join(', '));
  for (const [index, project] of (await page.locator('#work li').all()).entries()) {
    await project.scrollIntoViewIfNeeded();
    await project.evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForFunction((position) => {
      const item = document.querySelectorAll('#work li')[position];
      return getComputedStyle(item.querySelector('article')).opacity === '1' && [...item.querySelectorAll('img')].every((image) => image.complete && image.naturalWidth);
    }, index);
    await page.screenshot({ path: `${OUT}/work-${index + 1}.png` });
  }
  await page.locator('#more').evaluate((element) => element.scrollIntoView({ behavior: 'instant' }));
  for (const image of await page.locator('#more img, #profile img').all()) await image.scrollIntoViewIfNeeded();
  const broken = await page.waitForFunction(() => [...document.images].every((image) => image.complete && image.naturalWidth), null, { timeout: 15000 }).then(() => false, () => true);
  check('Every project image loads', !broken);

  await page.locator('video').evaluate((video) => video.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const isPlaying = await page.waitForFunction(() => document.querySelector('video').currentTime > 0.1, null, { timeout: 20000 }).then(() => true, () => false);
  await page.getByRole('button', { name: 'Pause the film' }).click();
  const isPaused = await page.waitForFunction(() => document.querySelector('video').paused, null, { timeout: 5000 }).then(() => true, () => false);
  check('The film plays in view and can be paused', isPlaying && isPaused, `plays ${isPlaying}, pauses ${isPaused}`);
  await page.locator('#more').evaluate((element) => element.scrollIntoView({ behavior: 'instant' }));
  await passFrames(page, 3);
  await page.screenshot({ path: `${OUT}/more.png` });
  await context.close();
}

async function checkProfile() {
  const { page, context } = await open({ viewport: DESKTOP });
  const section = page.locator('#profile');
  for (const [index, chapter] of (await section.locator('section').all()).entries()) {
    await chapter.evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await page.waitForFunction((position) => getComputedStyle(document.querySelectorAll('#profile section > div')[position]).opacity === '1', index);
    await page.screenshot({ path: `${OUT}/profile-${index + 1}.png` });
  }
  const badges = await section.locator('img').evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode()));
    return images.filter((image) => Math.abs(image.naturalWidth / image.naturalHeight - image.width / image.height) < 0.02).length;
  });
  check('Both certificates show undistorted', badges === 2, `${badges}`);
  const checks = await section.getByRole('link', { name: /^Verify/ }).evaluateAll((links) => links.map((link) => link.href));
  check('Each certificate links to its proof', checks.length === 2 && checks.every((href) => href.startsWith('https://academy.claude.com/verify/')));
  await context.close();
}

/** Frame times while the figure follows the mouse. Runs alone, so nothing else skews it. */
async function checkFramePacing() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await waitForPoses(page);
  await page.evaluate(() => {
    window.frameTimes = [];
    let previous = performance.now();
    const record = (now) => {
      window.frameTimes.push(now - previous);
      previous = now;
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  });
  for (const [x, y] of [[200, 200], [1300, 800], [500, 700], [1000, 100]]) await page.mouse.move(x, y, { steps: 30 });
  const times = await page.evaluate(() => [...window.frameTimes].sort((one, other) => one - other));
  const slow = times.filter((time) => time > SLOW_FRAME_MS).length;
  check('The head follows the mouse smoothly', slow / times.length <= MAX_SLOW_SHARE, `median ${times[Math.floor(times.length / 2)].toFixed(1)} ms, ${slow} slow of ${times.length}`);
  await context.close();
}

async function run(task, name = task.name) {
  try {
    await task();
  } catch (error) {
    check(`${name} ran to the end`, false, error.message.split('\n')[0]);
  }
}

try {
  const queue = [
    checkLights, checkHead, checkWork, checkProfile, checkKeyboard, checkReducedMotion, checkWithoutWebGL, checkPhone, checkWidths,
    ...[[1024, 768], [1280, 720], [1440, 900], [1920, 1080]].map(([width, height]) => () => checkContrast({ viewport: { width, height } })),
    () => checkContrast({ ...PHONE, deviceScaleFactor: 1 }),
  ];
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (queue.length) {
      const task = queue.shift();
      await run(task, task.name || 'checkContrast');
    }
  }));
  await run(checkFramePacing);
  check('No errors in the console', problems.length === 0, problems.join(' | '));
} finally {
  await browser.close();
  await server?.close();
}

for (const { name, passed, detail } of results) console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
const failed = results.filter(({ passed }) => !passed).length;
console.log(`\n${results.length - failed} of ${results.length} passed. Screenshots: ${OUT}/`);
process.exit(failed ? 1 : 0);
