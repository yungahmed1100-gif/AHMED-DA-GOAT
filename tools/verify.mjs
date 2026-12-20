// Uses the built page like a visitor and checks what usually breaks.
//   npm run build && npm run verify            checks dist/
//   npm run verify -- --url http://localhost:5173
//   npm run verify -- --only checkCards        runs a single check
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

const { values } = parseArgs({ options: { url: { type: 'string' }, only: { type: 'string' } } });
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
/** Waits for a moment in the headline's cycle, such as '2 resolving' or 'held'. */
const waitForHeadline = (page, moment) =>
  page.waitForFunction((wanted) => document.querySelector('.hero canvas').dataset.headline?.endsWith(wanted), moment, { timeout: 30000, polling: 'raf' });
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
  await waitForHeadline(page, '1 held');
  const struck = await wallDraws(page);
  check('The tubes flicker on load', struck > 10, `${struck} wall redraws`);
  await passFrames(page, IDLE_FRAMES);
  check('While a phrase is held, the wall is never relit', (await wallDraws(page)) === struck);
  await page.getByRole('switch', { name: /Headline/ }).click();      // the rest compares pictures, so the words must stay
  await page.screenshot({ path: `${OUT}/desktop.png` });

  const heading = await page.locator('h1').boundingBox();
  const letters = { x: heading.x, y: heading.y, width: 280, height: heading.height };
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
  await page.mouse.move(340, startY - 18, { steps: 8 });
  await page.mouse.up();
  await passFrames(page, 2);
  const movedY = await findBar(page, 300, 60, heading.y);
  check('Dragging moves the bar', movedY !== null && Math.abs(movedY - (startY - 22)) < 10, `y ${startY} to ${movedY}`);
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
  const [faceX, faceY, tall] = figure;
  const [half, high] = [tall * 0.104, tall * 0.0625];
  const clip = { x: faceX - half, y: faceY - high, width: half * 2, height: high * 2 };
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
    clip: getComputedStyle(document.querySelector('.sign-phrase[data-shown]')).backgroundClip,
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
  await waitForHeadline(page, '1 held');
  const heading = await page.locator('h1').boundingBox();
  const level = await brightness(page, { x: heading.x, y: heading.y, width: heading.width, height: heading.height });
  check('Phone: the headline is lit', level > 45, level.toFixed(0));
  await context.close();
}

/** Hides the copy, then compares its colour with the wall pixels behind every line. */
async function weakCopy(page, selector) {
  const blocks = await page.evaluate((query) =>
    [...document.querySelectorAll(query)].filter((element) => element.offsetParent).map((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return { text: element.textContent.slice(0, 20), color: getComputedStyle(element).color, lines: [...range.getClientRects()].filter(({ top, bottom, width, height }) => width >= 1 && height >= 1 && top >= 0 && bottom <= window.innerHeight).map(({ x, y, width, height }) => ({ x, y, width, height })) };
    }), selector);
  const veil = await page.addStyleTag({ content: `:is(${selector}) { color: transparent !important; transition: none !important }` });
  const shot = (await page.screenshot()).toString('base64');
  await veil.evaluate((element) => element.remove());
  return page.evaluate(async ({ blocks, shot, minimum, maxShare }) => {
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
      return { text, share: total ? bad / total : 0 };
    }).filter(({ share }) => share > maxShare).map(({ text, share }) => `"${text}" ${Math.round(share * 100)}%`);
  }, { blocks, shot, minimum: MIN_CONTRAST, maxShare: MAX_WEAK_SHARE });
}

async function checkContrast(options) {
  const { width, height } = options.viewport;
  const { page, context } = await open(options);
  await waitForLights(page);
  const uplight = page.getByRole('switch', { name: /Uplight/ });
  await uplight.click();
  await page.evaluate(() => {      // reaching the switch may have pulled the next section over the panel
    const end = document.querySelector('.hero').offsetHeight - window.innerHeight;
    if (window.scrollY > end) window.scrollTo({ top: end, behavior: 'instant' });
  });
  await waitForLights(page);
  await passFrames(page, 3);
  const weak = await weakCopy(page, '.hero-copy p, .hero nav a, .hero form p:not([role=status])');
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
    await project.evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await settled(page, index);
    await page.waitForFunction((position) => [...document.querySelectorAll('#work li')[position].querySelectorAll('img')].every((image) => image.complete && image.naturalWidth), index);
    await page.screenshot({ path: `${OUT}/work-${index + 1}.png` });
  }
  await page.locator('#more').evaluate((element) => element.scrollIntoView({ behavior: 'instant' }));
  for (const image of await page.locator('#more img, #profile img').all()) await image.scrollIntoViewIfNeeded();
  const broken = await page.waitForFunction(() => [...document.images].every((image) => image.complete && image.naturalWidth), null, { timeout: 15000 }).then(() => false, () => true);
  check('Every project image loads', !broken);

  const visits = await page.locator('#work li, #more li').evaluateAll((items) => items.map((item) => [...item.querySelectorAll('a')].find((link) => link.textContent.startsWith('Visit'))?.href));
  check('Every project has its own visit link', visits.length === 15 && visits.every((href) => href?.startsWith('https://')) && new Set(visits).size === visits.length, visits.join(' '));
  const still = [];
  for (const [index, project] of (await page.locator('#work li').all()).entries()) {
    const film = project.locator('video');
    if (!(await film.count())) continue;
    await project.evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await settled(page, index);
    const id = await project.getAttribute('id');
    const reaches = (state) => page.waitForFunction(([name, wanted]) => {
      const video = document.querySelector(`#${name} video`);
      return wanted === 'playing' ? video.currentTime > 0.1 && !video.paused : video.paused;
    }, [id, state], { timeout: 20000 }).then(() => true, () => false);
    const isPlaying = await reaches('playing');
    const others = await page.evaluate((name) => [...document.querySelectorAll('video')].filter((video) => !video.paused && !video.closest(`#${name}`)).length, id);
    await project.getByRole('button', { name: /^Pause the/ }).click();
    if (!isPlaying || others || !(await reaches('paused'))) still.push(`${id} plays ${isPlaying}, others playing ${others}`);
  }
  check('Every film plays in view, alone, and can be paused', still.length === 0, still.join(' | '));
  const logos = await page.evaluate(async () => {
    const width = (query) => document.querySelector(query)?.getBoundingClientRect().width ?? 0;
    const icons = await Promise.all([...document.querySelectorAll('link[rel$=icon]')].map(async ({ href }) => (await fetch(href)).headers.get('content-type')?.startsWith('image/')));
    return { header: [...document.querySelectorAll('.hero header a[aria-label] svg')].filter((logo) => logo.getBoundingClientRect().width > 20).length, footer: width('#contact svg[role=img]') / window.innerWidth, icons };
  });
  check('Both logos show, and the tab has its icon', logos.header === 2 && logos.footer > 0.8 && logos.icons.length === 2 && logos.icons.every(Boolean), JSON.stringify(logos));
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
    await page.waitForFunction((position) => [...document.querySelectorAll('#profile section')[position].querySelectorAll('[data-reveal]')]
      .filter((element) => element.getBoundingClientRect().top < window.innerHeight * 0.8)
      .every((element) => getComputedStyle(element).opacity === '1'), index);
    await page.screenshot({ path: `${OUT}/profile-${index + 1}.png` });
  }
  const weak = [];
  for (const part of ['header', '#quotes', '#commitments', '#proofs', '#experience']) {
    await section.locator(part).first().evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await page.waitForFunction(() => [...document.querySelectorAll('#profile [data-reveal]')].filter((element) => { const box = element.getBoundingClientRect(); return box.bottom > 0 && box.top < window.innerHeight * 0.8; }).every((element) => getComputedStyle(element).opacity === '1'));
    weak.push(...(await weakCopy(page, '#profile :is(p, h3, h4, blockquote, strong, .proof-row span)')));
  }
  check('Profile is readable', weak.length === 0, weak.join(', '));
  const badges = await section.locator('img').evaluateAll(async (images) => {
    await Promise.all(images.map((image) => image.decode()));
    return images.filter((image) => Math.abs(image.naturalWidth / image.naturalHeight - image.width / image.height) < 0.02).length;
  });
  check('All three certificates show undistorted', badges === 3, `${badges}`);
  const checks = await section.getByRole('link', { name: /^Verify/ }).evaluateAll((links) => links.map((link) => link.href));
  const direct = await page.locator('a[href^="tel:"], a[href^="mailto:"]').evaluateAll((links) => links.map((link) => [link.getAttribute('href').replace(/^\w+:/, ''), link.textContent.replace(/\s/g, '')]));
  check('The phone number and email shown are the ones they open', direct.length === 4 && direct.every(([address, shown]) => shown.endsWith(address)), direct.join(' | '));
  check('Both Claude Academy certificates link to their proof', checks.length === 2 && checks.every((href) => href.startsWith('https://academy.claude.com/verify/')));
  await context.close();
}

/** Share of a part of the screen that is clearly red. */
async function redShare(page, clip) {
  const shot = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const context = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    context.drawImage(image, 0, 0);
    const { data: pixels } = context.getImageData(0, 0, image.width, image.height);
    let red = 0;
    for (let index = 0; index < pixels.length; index += 4) if (pixels[index] > 90 && pixels[index] > 2 * pixels[index + 1] && pixels[index] > 1.4 * pixels[index + 2]) red += 1;
    return red / (pixels.length / 4);
  }, shot);
}

async function checkHeadline() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await page.getByRole('switch', { name: /Grazer/ }).click();      // its red light would count as red letters
  const places = () => page.evaluate(() => ['h1', '.hero-copy', '.hero form'].map((query) => {
    const { x, y, width, height } = document.querySelector(query).getBoundingClientRect();
    return [x, y, width, height].map(Math.round).join(' ');
  }).join(' | '));
  const start = await places();
  const clip = await page.locator('h1').boundingBox();
  const [seen, moved, red] = [[], [], { resolving: [], held: [] }];
  for (const phrase of [2, 3, 4, 1]) {
    await waitForHeadline(page, `${phrase} resolving`);
    await passFrames(page, 22);
    red.resolving.push(await redShare(page, clip));
    if (phrase === 2) await page.screenshot({ path: `${OUT}/headline-resolving.png` });
    await waitForHeadline(page, `${phrase} held`);
    await passFrames(page, 2);
    red.held.push(await redShare(page, clip));
    seen.push(await page.locator('.sign-phrase[data-shown]').evaluate((element) => [...element.children].map((line) => line.textContent).join(' ')));
    if ((await places()) !== start) moved.push(phrase);
  }
  check('The headline goes through all its phrases, and nothing around it moves', new Set(seen).size === 4 && moved.length === 0, seen.join(' / '));
  check('Only letters that are still resolving are red', Math.min(...red.resolving) > 0.015 && Math.max(...red.held) < 0.002, `${red.resolving.map((share) => (share * 100).toFixed(1))}% against ${red.held.map((share) => (share * 100).toFixed(1))}%`);
  const heard = await page.locator('h1').evaluate((element) => [...element.children].filter((child) => child.getAttribute('aria-hidden') !== 'true').map((child) => child.textContent).join(''));
  check('Screen readers hear one steady headline', heard === 'It’s AHMED.', heard);

  const staysFor = async (frames) => {
    const now = () => page.evaluate(() => `${document.querySelector('.hero canvas').dataset.headline} ${document.querySelector('.hero canvas').dataset.wallDraws}`);
    const before = await now();
    await passFrames(page, frames);
    return before === (await now());
  };
  const longerThanAHold = 200;
  const headline = page.getByRole('switch', { name: /Headline/ });
  await headline.click();
  const isSwitchedOff = await staysFor(longerThanAHold);
  await headline.click();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const isPausedWhenHidden = await staysFor(longerThanAHold);
  await page.evaluate(() => { delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); });
  await page.evaluate(() => window.scrollTo({ top: document.querySelector('#work').getBoundingClientRect().top + window.scrollY, behavior: 'instant' }));
  await passFrames(page, 5);
  const isPausedWhenCovered = await staysFor(longerThanAHold);
  check('The headline stops with its switch, in a hidden tab, and under the next section', isSwitchedOff && isPausedWhenHidden && isPausedWhenCovered, `${isSwitchedOff}, ${isPausedWhenHidden}, ${isPausedWhenCovered}`);
  await context.close();
}

async function checkMenu() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  const faces = await page.evaluate(() => [...document.fonts].filter(({ status }) => status === 'loaded').map(({ family }) => family));
  const strays = await page.evaluate(() => [...document.querySelectorAll('body *')].map((element) => getComputedStyle(element).fontFamily).filter((family) => !/^"?(Sign|Label)"?,/.test(family)));
  check('One typeface everywhere, in its two widths', ['Sign', 'Label'].every((family) => faces.includes(family)) && strays.length === 0, strays[0] ?? faces.join(', '));
  const links = page.locator('.hero header :is(nav a, a[href="#contact"])');
  const places = () => links.evaluateAll((all) => all.map((link) => { const { x, width } = link.getBoundingClientRect(); return [x, width]; }).flat());
  const rest = await places();
  const faults = [];
  for (const [index, link] of (await links.all()).entries()) {
    const name = await link.getAttribute('aria-label');
    if (index % 2) await link.focus();
    else await link.hover();
    const isDecoding = await page.waitForFunction((position) => document.querySelectorAll('.hero header :is(nav a, a[href="#contact"])')[position].querySelector('[data-state=resolving]'), index, { timeout: 2000 }).then(() => true, () => false);
    const drift = Math.max(...(await places()).map((value, position) => Math.abs(value - rest[position])));
    await page.waitForFunction((position) => !document.querySelectorAll('.hero header :is(nav a, a[href="#contact"])')[position].querySelector('.scramble-cell'), index, { timeout: 4000 });
    if (!isDecoding || drift > 0.6 || (await link.textContent()) !== name) faults.push(`${name}: ${isDecoding}, ${drift.toFixed(2)} px`);
  }
  check('Menu links decode in place, by mouse and keyboard', faults.length === 0, faults.join(' | '));
  await context.close();
}

/** The hero waits under the next section, and the wheel glides without getting in the way of links. */
async function checkFlow() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await page.evaluate(() => window.scrollTo({ top: window.innerHeight / 2, behavior: 'instant' }));
  await passFrames(page, 60);
  const cover = await page.evaluate(() => ({ hero: document.querySelector('.hero').getBoundingClientRect(), next: document.querySelector('#work').getBoundingClientRect().top }));
  await page.screenshot({ path: `${OUT}/hero-covered.png` });
  check('The hero stays and sinks back while the next section slides over it', cover.hero.top >= 0 && cover.hero.top < 40 && cover.hero.width < 1410 && Math.abs(cover.next - 450) < 2, `hero at ${cover.hero.top.toFixed(0)}, next at ${cover.next.toFixed(0)}`);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.waitForFunction(() => document.documentElement.classList.contains('lenis'), null, { timeout: 8000 });

  const roll = () => page.evaluate(() => document.querySelector('.hero').dispatchEvent(new WheelEvent('wheel', { deltaY: 5, deltaMode: WheelEvent.DOM_DELTA_LINE, bubbles: true, cancelable: true })));
  await roll();
  const path = [];
  for (let step = 0; step < 12; step += 1) {
    await passFrames(page, 2);
    path.push(await page.evaluate(() => window.scrollY));
  }
  check('A stepped wheel glides', new Set(path.map(Math.round)).size > 6 && path.every((top, index) => index === 0 || top >= path[index - 1]), path.map(Math.round).join(' '));
  const missed = [];
  for (const name of ['More work', 'Selected work', 'ABOUT ME', 'Profile']) {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await roll();
    const link = page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name, exact: true });
    await link.click();
    const target = await link.getAttribute('href');
    const hasLanded = await page.waitForFunction((query) => Math.abs(document.querySelector(query).getBoundingClientRect().top) < 2, target, { timeout: 8000 }).then(() => true, () => false);
    await passFrames(page, 30);
    const top = await page.locator(target).evaluate((element) => element.getBoundingClientRect().top);
    if (!hasLanded || Math.abs(top) > 2) missed.push(`${name} at ${top.toFixed(0)}`);
  }
  check('Menu links land exactly, even in the middle of a glide', missed.length === 0, missed.join(', '));
  await context.close();
}

/** Reads the About section from top to bottom, the way a visitor scrolls, and watches every text decode. */
async function checkAbout() {
  for (const options of [{ viewport: DESKTOP }, { ...PHONE, deviceScaleFactor: 1 }]) {
    const { page, context } = await open(options);
    const { width, height } = options.viewport;
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => {
      window.texts = [...document.querySelectorAll('#about .decode')].map((element) => ({ holder: element.parentElement, text: element.textContent, tall: element.parentElement.offsetHeight, drift: 0, ran: false }));
      const watch = () => {
        window.texts.forEach((entry) => {
          const now = entry.holder.querySelector('.decode');
          entry.ran ||= now.dataset.decode === 'running' && Boolean(now.querySelector('[data-state=resolving]'));
          entry.drift = Math.max(entry.drift, Math.abs(entry.holder.offsetHeight - entry.tall));
        });
        window.watching = requestAnimationFrame(watch);
      };
      watch();
    });
    const { top, bottom } = await page.evaluate(() => { const box = document.querySelector('#about').getBoundingClientRect(); return { top: box.top + window.scrollY, bottom: box.bottom + window.scrollY }; });
    for (let place = top - height / 2; place < bottom; place += height / 8) {
      await page.evaluate((to) => window.scrollTo({ top: to, behavior: 'instant' }), place);
      await passFrames(page, 10);
    }
    await page.waitForFunction(() => window.texts.every(({ holder }) => holder.querySelector('.decode').dataset.decode === 'done'), null, { timeout: 8000 }).catch(() => {});
    const faults = await page.evaluate(() => {
      cancelAnimationFrame(window.watching);
      return window.texts.filter(({ holder, text, drift, ran }) => !ran || drift > 1 || holder.textContent !== text || holder.querySelector('.decode').dataset.decode !== 'done')
        .map(({ text, drift, ran }) => `"${text.slice(0, 18)}" ran ${ran}, moved ${drift}px`);
    });
    const count = await page.evaluate(() => window.texts.length);
    check(`About decodes from beginning to end without moving at ${width}x${height}`, count > 18 && faults.length === 0, faults.join(' | ') || `${count} texts`);
    const weak = [];
    for (const part of ['#about', '.curve-scene', '#about ol', '#about [data-figure]', '#about .pill']) {
      await page.locator(part).first().evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await passFrames(page, 60);
      weak.push(...(await weakCopy(page, '#about :is(p, h2, h3, h4)')));
    }
    check(`About is readable at ${width}x${height}`, weak.length === 0, weak.join(', '));
    await context.close();
  }
  const { page, context } = await open({ viewport: DESKTOP, reducedMotion: 'reduce' });
  const isPlain = await page.evaluate(() => [...document.querySelectorAll('#about .decode')].every((element) => element.dataset.decode === 'done' && getComputedStyle(element).opacity === '1') && !document.querySelector('.curve-track') && getComputedStyle(document.querySelector('[data-drawn] svg')).clipPath.includes(' 0% '));
  check('With reduced motion, About is simply there and the line is drawn', isPlain);
  await context.close();
}

async function recordFrames(page) {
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
}

async function reportFrames(page, name) {
  const times = await page.evaluate(() => [...window.frameTimes].sort((one, other) => one - other));
  const slow = times.filter((time) => time > SLOW_FRAME_MS).length;
  check(name, slow / times.length <= MAX_SLOW_SHARE, `median ${times[Math.floor(times.length / 2)].toFixed(1)} ms, ${slow} slow of ${times.length}`);
}

/** Waits until a project card has landed and both its bars burn steadily. */
const settled = (page, index) =>
  page.waitForFunction((position) => {
    const item = document.querySelectorAll('#work li')[position];
    const top = item.querySelector('article').getBoundingClientRect().top;
    const copyShift = getComputedStyle(item.querySelector('.project-copy')).transform;
    const bars = [...item.querySelectorAll('[data-lit]')];
    return Math.abs(top) < 2 && (copyShift === 'none' || Math.abs(new DOMMatrix(copyShift).f) < 0.5) && bars.length === 2 && bars.every((bar) => getComputedStyle(bar).opacity === '1' && getComputedStyle(bar.parentElement).opacity > 0.99);
  }, index, { timeout: 15000 });

async function checkStack() {
  const { page, context } = await open({ viewport: DESKTOP });
  const state = () => page.evaluate(() => [...document.querySelectorAll('#work li')].slice(0, 2).map((item) => {
    const card = item.querySelector('article');
    const box = card.getBoundingClientRect();
    return { top: box.top, width: box.width, shade: Number(getComputedStyle(card.lastElementChild).opacity) };
  }));
  const scrollTo = (screens) => page.evaluate((count) => {
    const start = document.querySelector('#work li').getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: start + count * window.innerHeight, behavior: 'instant' });
  }, screens);
  await scrollTo(0);
  await settled(page, 0);
  await scrollTo(0.35);
  await passFrames(page, 60);
  const [held, waiting] = await state();
  check('A project card holds still', Math.abs(held.top) < 1 && held.width === 1440 && held.shade === 0 && waiting.top >= 900, `top ${held.top}, next at ${waiting.top}`);
  await scrollTo(0.95);
  await passFrames(page, 90);
  await page.screenshot({ path: `${OUT}/stack-middle.png` });
  const [sinking, rising] = await state();
  check('The next card slides over it while it sinks back', sinking.width < 1410 && sinking.shade > 0.2 && rising.top > 300 && rising.top < 600 && rising.width === 1440, `width ${sinking.width.toFixed(0)}, shade ${sinking.shade.toFixed(2)}, next at ${rising.top.toFixed(0)}`);

  const landsOnTower = async () => {
    await page.waitForFunction(() => Math.abs(document.querySelector('#parametric-tower').getBoundingClientRect().top) < 2, null, { timeout: 8000 });
    return settled(page, 1).then(() => true, () => false);
  };
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.locator('.hero-copy').getByRole('link', { name: 'ABOUT ME' }).click();
  const opensAbout = await page.waitForFunction(() => Math.abs(document.querySelector('#about').getBoundingClientRect().top) < 2, null, { timeout: 8000 }).then(() => true, () => false);
  check('The ABOUT ME button in the hero opens that section', opensAbout);
  await page.evaluate(() => { window.scrollTo({ top: 0, behavior: 'instant' }); window.location.hash = '#parametric-tower'; });
  const fromAbove = await landsOnTower();
  await page.locator('#contact').evaluate((element) => element.scrollIntoView({ behavior: 'instant' }));
  await passFrames(page, 30);      // nobody follows a link in the same frame as a jump of 25 screens
  await page.evaluate(() => { window.location.hash = ''; window.location.hash = '#parametric-tower'; });
  const fromBelow = await landsOnTower();
  check('A link to a project lands on it, from above and from below', fromAbove && fromBelow, `${fromAbove}, ${fromBelow}`);

  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await page.locator('#bznsflow a').focus();
  const isBack = await settled(page, 0).then(() => true, () => false);
  check('Keyboard: a link on a covered card comes back into view', isBack);
  await context.close();
}

/** Every card on common screens: it fits, its bars keep clear of the copy, and the copy is readable between them. */
async function checkCards() {
  const faults = [];
  for (const options of [{ viewport: { width: 375, height: 667 } }, PHONE, { viewport: { width: 768, height: 1024 } }, { viewport: { width: 1024, height: 768 } }, { viewport: { width: 1280, height: 720 } }, { viewport: { width: 1920, height: 1080 } }]) {
    const { width, height } = options.viewport;
    const { page, context } = await open({ ...options, deviceScaleFactor: 1 });
    const count = await page.locator('#work li').count();
    for (let index = 0; index < count; index += 1) {
      await page.locator('#work li').nth(index).evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await settled(page, index);
      const found = await page.evaluate((position) => {
        const item = document.querySelectorAll('#work li')[position];
        const box = (element) => element.getBoundingClientRect();
        const copy = box(item.querySelector('.project-copy'));
        const layers = [...item.querySelectorAll('.project-copy, .project-scene img, .project-scene video, .light-bar')].map(box);
        const isCut = layers.some(({ top, bottom, left, right }) => top < 0 || bottom > window.innerHeight || left < -1 || right > window.innerWidth + 1);
        const isCrossed = [...item.querySelectorAll('.light-bar')].map(box).some((bar) => bar.left < copy.right && bar.right > copy.left && bar.top < copy.bottom && bar.bottom > copy.top);
        item.dataset.checked = 'now';
        return [isCut && 'cut off', isCrossed && 'bar over copy'].filter(Boolean);
      }, index);
      const weak = await weakCopy(page, '[data-checked=now] :is(p, h3, .project-copy a)');
      await page.evaluate(() => { document.querySelector('[data-checked=now]').dataset.checked = 'done'; });
      [...found, ...weak].forEach((fault) => faults.push(`${width}x${height} card ${index + 1}: ${fault}`));
    }
    await page.screenshot({ path: `${OUT}/card-${width}.png` });
    await context.close();
  }
  check('Every card fits its screen, with readable copy and clear of the bars', faults.length === 0, faults.join(', '));
}

async function checkLooseCards() {
  for (const [name, options] of [['reduced motion', { viewport: DESKTOP, reducedMotion: 'reduce' }], ['a phone on its side', { viewport: { width: 844, height: 390 } }]]) {
    const { page, context } = await open(options);
    const cards = await page.locator('#work article').evaluateAll((all) => all.map((card) => ({ position: getComputedStyle(card).position, gap: card.getBoundingClientRect().bottom - (card.parentElement.nextElementSibling?.getBoundingClientRect().top ?? card.getBoundingClientRect().bottom) })));
    await page.locator('#madrasaty').evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
    const isLit = await page.waitForFunction(() => [...document.querySelectorAll('#madrasaty [data-lit]')].every((bar) => getComputedStyle(bar).opacity === '1') && [...document.querySelectorAll('#madrasaty img')].every((image) => image.complete && image.naturalWidth), null, { timeout: 5000 }).then(() => true, () => false);
    await page.screenshot({ path: `${OUT}/loose-${options.viewport.width}.png` });
    const narrowest = await page.locator('#work .project-scene').evaluateAll((scenes) => Math.min(...scenes.map((scene) => scene.offsetWidth / window.innerWidth)));
    check(`With ${name} the cards simply follow each other, bars on`, isLit && narrowest > 0.45 && cards.every(({ position, gap }) => position !== 'sticky' && Math.abs(gap) < 1), `narrowest picture ${Math.round(narrowest * 100)}% of the screen`);
    await context.close();
  }
}

/** Frame times while the wheel runs through the whole pile. Runs alone, like the other timing check. */
async function checkStackPacing() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await waitForPoses(page);
  await page.locator('#work li').first().evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await settled(page, 0);
  await page.mouse.move(700, 450);
  await recordFrames(page);
  const bottom = () => page.evaluate(() => document.querySelector('#more').getBoundingClientRect().top);
  for (let turn = 0; turn < 200 && (await bottom()) > 0; turn += 1) await page.mouse.wheel(0, 90);
  await reportFrames(page, 'The whole pile scrolls smoothly');
  await context.close();
}

/** Frame times while the figure follows the mouse. Runs alone, so nothing else skews it. */
async function checkFramePacing() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await waitForPoses(page);
  await recordFrames(page);
  for (const [x, y] of [[200, 200], [1300, 800], [500, 700], [1000, 100]]) await page.mouse.move(x, y, { steps: 30 });
  await reportFrames(page, 'The head follows the mouse smoothly');
  await context.close();
}

/** Frame times over two changes of the headline. Runs alone. */
async function checkDecodePacing() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await waitForPoses(page);
  await recordFrames(page);
  for (const phrase of [2, 3]) await waitForHeadline(page, `${phrase} held`);
  await reportFrames(page, 'The headline decodes smoothly');
  await context.close();
}

/** Frame times while the wheel runs through About. Runs alone. */
async function checkAboutPacing() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await page.locator('#about').evaluate((element) => window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY - 500, behavior: 'instant' }));
  await page.mouse.move(700, 450);
  await recordFrames(page);
  for (let turn = 0; turn < 160 && (await page.evaluate(() => document.querySelector('#profile').getBoundingClientRect().top > 0)); turn += 1) {
    await page.mouse.wheel(0, 45);
    await passFrames(page, 2);
  }
  await reportFrames(page, 'About scrolls smoothly while it decodes');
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
    checkLights, checkHeadline, checkMenu, checkFlow, checkAbout, checkHead, checkWork, checkStack, checkCards, checkLooseCards, checkProfile, checkKeyboard, checkReducedMotion, checkWithoutWebGL, checkPhone, checkWidths,
    ...[[1024, 768], [1280, 720], [1440, 900], [1920, 1080]].map(([width, height]) => () => checkContrast({ viewport: { width, height } })),
    () => checkContrast({ ...PHONE, deviceScaleFactor: 1 }),
  ];
  const isWanted = ({ name }) => !values.only || (name || 'checkContrast') === values.only;
  queue.splice(0, queue.length, ...queue.filter(isWanted));
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (queue.length) {
      const task = queue.shift();
      await run(task, task.name || 'checkContrast');
    }
  }));
  for (const timing of [checkFramePacing, checkDecodePacing, checkAboutPacing, checkStackPacing].filter(isWanted)) await run(timing);
  check('No errors in the console', problems.length === 0, problems.join(' | '));
} finally {
  await browser.close();
  await server?.close();
}

for (const { name, passed, detail } of results) console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
const failed = results.filter(({ passed }) => !passed).length;
console.log(`\n${results.length - failed} of ${results.length} passed. Screenshots: ${OUT}/`);
process.exit(failed ? 1 : 0);
