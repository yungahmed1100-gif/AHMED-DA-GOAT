// Keyboard, reduced motion, phones and widths.
import { DESKTOP, OUT, PHONE, check, open, passFrames, waitForHeadline, waitForLights, wallDraws } from './harness.mjs';
import { brightness } from './pictures.mjs';

const MIN_TOUCH_PX = 44;

export async function checkKeyboard() {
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

export async function checkReducedMotion() {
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

/** Upright and sideways phones, and tablets. */
const DEVICES = [[320, 568], [360, 740], [375, 667], [390, 844], [412, 915], [430, 932], [768, 1024], [820, 1180], [844, 390], [932, 430], [1024, 768]];
/** The length of the page in screens, on the phone in DEVICES that PHONE describes. */
const LONGEST_PAGE = 26;

/** The whole page on every size: the hero is one screen, nothing sticks out, and everything can be tapped. */
export async function checkDevices() {
  const faults = [];
  for (const [width, height] of DEVICES) {
    const { page, context } = await open({ ...PHONE, deviceScaleFactor: 1, viewport: { width, height } });
    await waitForLights(page);
    const found = await page.evaluate(({ minimum, wide }) => {
      const box = (query) => document.querySelector(query).getBoundingClientRect();
      const isShown = (element) => element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden' && !element.closest('.sr-only');
      const isClipped = (element) => element !== document.body && (getComputedStyle(element).overflowX !== 'visible' || isClipped(element.parentElement));
      const [hero, heading, copy, name] = ['.hero', 'h1', '.hero-copy', '.hero header a'].map(box);
      const [faceX, eyes, tall] = document.querySelector('.hero canvas').dataset.face.split(' ').map(Number);
      const head = { left: faceX - tall * 0.18, right: faceX + tall * 0.18, top: eyes - tall * 0.1, bottom: eyes + tall * 0.2 };
      const overlaps = (one, other) => one.left < other.right && one.right > other.left && one.top < other.bottom && one.bottom > other.top;
      const outside = [...document.querySelectorAll('body *')].filter((element) => isShown(element) && !isClipped(element) && element.getBoundingClientRect().right > wide + 1);
      const small = [...document.querySelectorAll('a, button, label:has(input)')].filter((element) => isShown(element) && (element.offsetHeight < minimum || element.offsetWidth < 40) && element.getAttribute('href') !== '#work');
      const tiny = [...document.querySelectorAll('p, a, li, dd, span')].filter((element) => isShown(element) && element.textContent.trim() && parseFloat(getComputedStyle(element).fontSize) < 16);
      return [
        Math.abs(hero.height - window.innerHeight) > 1 && `hero is ${(hero.height / window.innerHeight).toFixed(2)} screens`,
        copy.bottom > hero.bottom && 'copy runs out of the hero',
        heading.top < name.bottom && 'headline under the logo',
        copy.top < heading.bottom - 2 && 'copy over the headline',
        overlaps(head, copy) && 'copy over the face',
        (window.innerWidth !== wide || outside.length) && `wider than the screen: ${outside.map((element) => element.className).slice(0, 2)}`,
        small.length && `hard to tap: ${small.map((element) => element.textContent.trim().slice(0, 16)).slice(0, 4)}`,
        tiny.length && `tiny text: ${tiny[0].textContent.slice(0, 16)}`,
      ].filter(Boolean);
    }, { minimum: MIN_TOUCH_PX, wide: width });
    if (width === PHONE.viewport.width) {
      const screens = await page.evaluate(() => document.documentElement.scrollHeight / window.innerHeight);
      check('Phone: the page is no longer than it has to be', screens <= LONGEST_PAGE, `${screens.toFixed(1)} screens`);
    }
    await page.screenshot({ path: `${OUT}/device-${width}x${height}.png` });
    faults.push(...found.map((fault) => `${width}x${height} ${fault}`));
    await context.close();
  }
  check(`The page fits ${DEVICES.length} phones and tablets`, faults.length === 0, faults.join(' | '));
}

/** After the long way back to the top, the hero still has to rise into place. */
const heroRests = (page) => page.evaluate(() => new Promise((resolve) => {
  const hero = document.querySelector('.hero');
  const watch = (last, calm) => requestAnimationFrame(() => {
    const now = hero.style.transform;
    if (now === last && calm > 20) resolve();
    else watch(now, now === last ? calm + 1 : 0);
  });
  watch('', 0);
}));

/** The menu and the light controls on a phone, by finger, keyboard and the back gesture. */
export async function checkPhone() {
  const { page, context } = await open(PHONE);
  await waitForLights(page);
  const top = (query) => page.evaluate((target) => document.querySelector(target).getBoundingClientRect().top, query);
  const menu = page.getByRole('dialog', { name: 'Menu' });
  const openMenu = () => page.getByRole('button', { name: 'Open the menu' }).tap();
  const isClosed = () => menu.waitFor({ state: 'hidden', timeout: 4000 }).then(() => true, () => false);
  const steps = await page.evaluate(() => history.length);

  await openMenu();
  await page.evaluate(() => Promise.all(document.querySelector('dialog').getAnimations({ subtree: true }).map(({ finished }) => finished)));
  const names = await menu.getByRole('link').allTextContents();
  const isInside = await page.evaluate(() => document.querySelector('dialog[open]').contains(document.activeElement));
  await page.screenshot({ path: `${OUT}/phone-menu.png` });
  await page.keyboard.press('Escape');
  const byEscape = await isClosed();
  await openMenu();
  await page.getByRole('button', { name: 'Close the menu' }).tap();
  const byButton = await isClosed();
  await openMenu();
  await page.goBack();
  const byBack = (await isClosed()) && (await page.evaluate(() => window.scrollY)) === 0;
  check('Phone: the menu holds five links and the focus, and closes by button, Escape and going back', names.length === 5 && isInside && byEscape && byButton && byBack, `${names.length} links, focus inside ${isInside}, ${byButton}, ${byEscape}, ${byBack}`);

  const missed = [];
  for (const [name, target] of [['Profile', '#profile'], ['Selected work', '#work'], ['ABOUT ME', '#about'], ['Get in touch', '#contact']]) {
    await openMenu();
    await menu.getByRole('link', { name }).tap();
    const hasLanded = await page.waitForFunction((query) => {
      const { top: place } = document.querySelector(query).getBoundingClientRect();
      return Math.abs(place) < 2 || (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2 && place < window.innerHeight);
    }, target, { timeout: 12000 }).then(() => true, () => false);
    if (!hasLanded || !(await isClosed())) missed.push(`${name} at ${(await top(target)).toFixed(0)}`);
  }
  check('Phone: every menu link lands on its section', missed.length === 0 && (await page.evaluate(() => history.length)) <= steps + 5, missed.join(', '));

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await heroRests(page);
  const lights = page.getByRole('button', { name: 'Lights', exact: true });
  const washer = page.getByRole('switch', { name: /Wall washer/ });
  const wasHidden = !(await washer.isVisible());
  await lights.tap();
  await page.waitForFunction(() => { const { opacity, transform } = getComputedStyle(document.querySelector('.light-sheet')); return opacity === '1' && ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(transform); });
  await washer.tap();
  await waitForLights(page);
  await page.screenshot({ path: `${OUT}/phone-lights.png` });
  const fits = await page.evaluate(() => { const { left, right, bottom } = document.querySelector('.light-sheet').getBoundingClientRect(); return left >= 0 && right <= window.innerWidth && bottom <= window.innerHeight; });
  const isOff = !(await washer.isChecked());
  await washer.tap();
  await page.keyboard.press('Escape');
  await washer.waitFor({ state: 'hidden' });
  const isBack = await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Lights');
  check('Phone: the light controls open, work, and close again', wasHidden && fits && isOff && isBack, `${wasHidden}, ${fits}, ${isOff}, ${isBack}`);

  await waitForLights(page);
  await waitForHeadline(page, 'held');
  const heading = await page.locator('h1').boundingBox();
  const level = await brightness(page, { x: heading.x, y: heading.y, width: heading.width, height: heading.height });
  check('Phone: the headline is lit', level > 45, level.toFixed(0));
  await context.close();
}

export async function checkWidths() {
  const { page, context } = await open({ viewport: DESKTOP, reducedMotion: 'reduce' });
  const wide = [];
  for (const width of [320, 375, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await waitForLights(page);
    await passFrames(page, 3);
    const spill = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const cut = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, p, a, form')].filter((element) => {
      const box = element.getBoundingClientRect();
      return box.width > 1 && !element.closest('.swipe-row') && getComputedStyle(element).position !== 'fixed' && (box.right > window.innerWidth + 1 || box.left < -1);
    }).map((element) => element.textContent.slice(0, 16)));
    if (spill > 0 || cut.length) wide.push(`${width}: ${spill}px ${cut.join('/')}`);
    await page.screenshot({ path: `${OUT}/width-${width}.png` });
  }
  check('Nothing is cut off from 320 to 1920 px', wide.length === 0, wide.join(', '));
  await context.close();
}
