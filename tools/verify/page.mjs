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

export async function checkPhone() {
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
      return box.width > 1 && getComputedStyle(element).position !== 'fixed' && (box.right > window.innerWidth + 1 || box.left < -1);
    }).map((element) => element.textContent.slice(0, 16)));
    if (spill > 0 || cut.length) wide.push(`${width}: ${spill}px ${cut.join('/')}`);
    await page.screenshot({ path: `${OUT}/width-${width}.png` });
  }
  check('Nothing is cut off from 320 to 1920 px', wide.length === 0, wide.join(', '));
  await context.close();
}
