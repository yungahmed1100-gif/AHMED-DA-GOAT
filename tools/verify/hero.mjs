// The wall, the figure, the headline and the menu.
import { DESKTOP, OUT, PHONE, check, open, passFrames, waitForGlance, waitForHeadline, waitForLights, waitForPoses, wallDraws } from './harness.mjs';
import { brightness, redShare, weakCopy, findGlasses } from './pictures.mjs';

const IDLE_FRAMES = 60;

/** Finds a bar the way a visitor does: by moving down until the cursor offers to grab. */
async function findBar(page, x, fromY, toY) {
  for (let y = fromY; y < toY; y += 6) {
    await page.mouse.move(x, y);
    if (await page.evaluate(() => document.querySelector('.hero canvas').style.cursor === 'grab')) return y;
  }
  return null;
}

export async function checkLights() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await waitForHeadline(page, '1 held');
  const struck = await wallDraws(page);
  check('The tubes flicker on load', struck > 10, `${struck} wall redraws`);
  await waitForHeadline(page, '2 held');
  await passFrames(page, IDLE_FRAMES);      // the picture is drawn sharply once when things come to rest
  const rested = await wallDraws(page);
  await passFrames(page, IDLE_FRAMES);
  check('While a phrase is held, the wall is never relit', (await wallDraws(page)) === rested);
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

export async function checkHead() {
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

/** Phones have no cursor, so there the figure looks over the glasses by itself. */
export async function checkGlance() {
  const { page, context } = await open(PHONE);
  await waitForLights(page);
  const clip = await page.evaluate(() => {
    const [x, y, tall] = document.querySelector('.hero canvas').dataset.face.split(' ').map(Number);
    return { x: x - tall * 0.104, y: y - tall * 0.0625, width: tall * 0.208, height: tall * 0.16 };
  });
  const places = {};
  for (const moment of ['front', 'over', 'shut', 'over', 'front']) {
    await waitForGlance(page, moment);
    if (moment === 'shut') continue;      // too short for a picture
    places[`${moment}${moment in places ? ' again' : ''}`] = await findGlasses(page, clip);
    await page.screenshot({ path: `${OUT}/glance-${moment}.png` });
  }
  const drop = places.over.y - places.front.y;
  const off = Math.hypot(places['front again'].x - places.front.x, places['front again'].y - places.front.y);
  check('Phone: the figure looks over the glasses, blinks, and faces front again', drop > 6 && off < 1.5, `glasses ${drop.toFixed(0)} px lower, then ${off.toFixed(1)} px off`);

  await page.getByRole('button', { name: 'Lights', exact: true }).tap();
  await page.getByRole('switch', { name: 'Movement' }).tap();
  await waitForGlance(page, 'front');
  const isStill = await page.waitForFunction(() => document.querySelector('.hero canvas').dataset.glance !== 'front', null, { timeout: 12000, polling: 'raf' }).then(() => false, () => true);
  check('Phone: the movement can be switched off', isStill);
  await context.close();

  const careful = await open(PHONE, () => Object.defineProperty(navigator, 'connection', { value: { saveData: true } }));
  const asked = [];
  careful.page.on('request', (request) => asked.push(request.url()));
  await waitForLights(careful.page);
  await passFrames(careful.page, 60);
  check('Phone: data saver leaves the glance out', !asked.some((address) => address.includes('glance')) && (await careful.page.evaluate(() => document.querySelector('.hero canvas').dataset.views)) === '1');
  await careful.context.close();
}

export async function checkHeadline() {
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
  const untilSharp = 60;      // at rest the picture is drawn sharply once more
  const headline = page.getByRole('switch', { name: /Headline/ });
  await headline.click();
  await passFrames(page, untilSharp);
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

export async function checkMenu() {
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
export async function checkFlow() {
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

export async function checkWithoutWebGL() {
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

export async function checkContrast(options) {
  const { width, height } = options.viewport;
  const { page, context } = await open(options);
  await waitForLights(page);
  const lights = page.getByRole('button', { name: 'Lights', exact: true });
  const isSheet = await lights.isVisible();
  if (isSheet) await lights.click();
  await page.getByRole('switch', { name: /Uplight/ }).click();
  const inSheet = isSheet ? await (async () => {
    await waitForLights(page);
    const found = await weakCopy(page, '.hero form p:not([role=status])');
    await page.getByRole('button', { name: 'Close the light controls' }).click();
    await page.locator('.light-sheet').waitFor({ state: 'hidden' });
    return found;
  })() : [];
  await page.evaluate(() => {      // reaching the switch may have pulled the next section over the panel
    const end = document.querySelector('.hero').offsetHeight - window.innerHeight;
    if (window.scrollY > end) window.scrollTo({ top: end, behavior: 'instant' });
  });
  await waitForLights(page);
  await passFrames(page, 3);
  const weak = [...inSheet, ...(await weakCopy(page, '.hero-copy p, .hero nav a, .hero form p:not([role=status])'))];
  check(`Copy is readable with every light on at ${width}x${height}`, weak.length === 0, weak.join(', '));
  await context.close();
}
