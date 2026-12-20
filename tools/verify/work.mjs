// The project cards.
import { DESKTOP, OUT, PHONE, check, heroRests, open, passFrames, settled } from './harness.mjs';
import { weakCopy } from './pictures.mjs';

export async function checkWork() {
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
  let films = 0;
  for (const [index, project] of (await page.locator('#work li').all()).entries()) {
    if (!(await project.getByRole('button', { name: /film$/ }).count())) continue;
    films += 1;
    await project.evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await settled(page, index);
    const id = await project.getAttribute('id');
    const reaches = (state) => page.waitForFunction(([name, wanted]) => {
      const video = document.querySelector(`#${name} video`);
      return wanted === 'playing' ? video?.currentTime > 0.1 && !video.paused : video?.paused;
    }, [id, state], { timeout: 20000 }).then(() => true, () => false);
    const isPlaying = await reaches('playing');
    const others = await page.evaluate((name) => [...document.querySelectorAll('video')].filter((video) => !video.paused && !video.closest(`#${name}`)).length, id);
    await project.getByRole('button', { name: /^Pause the/ }).click();
    if (!isPlaying || others || !(await reaches('paused'))) still.push(`${id} plays ${isPlaying}, others playing ${others}`);
  }
  check('Every film plays in view, alone, and can be paused', films === 9 && still.length === 0, still.join(' | ') || `${films} films`);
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

export async function checkStack() {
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
  await heroRests(page);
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
export async function checkCards() {
  const faults = [];
  for (const options of [{ ...PHONE, viewport: { width: 360, height: 740 } }, { ...PHONE, viewport: { width: 375, height: 667 } }, PHONE, { ...PHONE, viewport: { width: 430, height: 932 } }, { ...PHONE, viewport: { width: 768, height: 1024 } }, { viewport: { width: 1024, height: 768 } }, { viewport: { width: 1280, height: 720 } }, { viewport: { width: 1920, height: 1080 } }]) {
    const { width, height } = options.viewport;
    const { page, context } = await open({ ...options, deviceScaleFactor: 1 });
    const count = await page.locator('#work li').count();
    for (let index = 0; index < count; index += 1) {
      await page.locator('#work li').nth(index).evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
      await settled(page, index);
      const found = await page.evaluate((position) => {
        const item = document.querySelectorAll('#work li')[position];
        const box = (element) => element.getBoundingClientRect();
        const layers = [...item.querySelectorAll('.project-copy, .project-scene img, .project-scene video, .light-bar')].map(box);
        const isCut = layers.some(({ top, bottom, left, right }) => top < 0 || bottom > window.innerHeight || left < -1 || right > window.innerWidth + 1);
                const phone = box(item.querySelector('.scene-phone'));
        const words = [...item.querySelectorAll('.project-copy :is(p, h3, a)')].flatMap((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return [...range.getClientRects()];
        });
        const isCrossed = [...item.querySelectorAll('.light-bar')].map(box).some((bar) => words.some((word) => bar.left < word.right && bar.right > word.left && bar.top < word.bottom && bar.bottom > word.top));
        const isUnderPhone = words.some((word) => word.width > 1 && word.left < phone.right && word.right > phone.left + 1 && word.top < phone.bottom && word.bottom > phone.top);
        const first = Math.min(...layers.map(({ top }) => top));
        const last = Math.max(...layers.map(({ bottom }) => bottom));
        const isEmpty = window.innerWidth < 860 && Math.max(first, window.innerHeight - last) > window.innerHeight / 3;
        item.dataset.checked = 'now';
        return [isCut && 'cut off', isCrossed && 'bar over copy', isUnderPhone && 'words under the phone', isEmpty && 'a third is empty'].filter(Boolean);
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

export async function checkLooseCards() {
  for (const [name, options] of [['reduced motion', { viewport: DESKTOP, reducedMotion: 'reduce' }], ['a phone on its side', { ...PHONE, viewport: { width: 844, height: 390 } }]]) {
    const { page, context } = await open(options);
    const cards = await page.locator('#work article').evaluateAll((all) => all.map((card) => ({ position: getComputedStyle(card).position, gap: card.getBoundingClientRect().bottom - (card.parentElement.nextElementSibling?.getBoundingClientRect().top ?? card.getBoundingClientRect().bottom) })));
    await page.locator('#madrasaty').evaluate((element) => element.scrollIntoView({ block: 'start', behavior: 'instant' }));
    const isLit = await page.waitForFunction(() => [...document.querySelectorAll('#madrasaty [data-lit]')].every((bar) => getComputedStyle(bar).opacity === '1') && [...document.querySelectorAll('#madrasaty img')].every((image) => image.complete && image.naturalWidth), null, { timeout: 5000 }).then(() => true, () => false);
    await page.screenshot({ path: `${OUT}/loose-${options.viewport.width}.png` });
    const narrowest = await page.locator('#work .project-scene').evaluateAll((scenes) => Math.min(...scenes.map((scene) => scene.offsetWidth / window.innerWidth)));
    check(`With ${name} the cards simply follow each other, bars on`, isLit && narrowest > 0.38 && cards.every(({ position, gap }) => position !== 'sticky' && Math.abs(gap) < 1), `narrowest picture ${Math.round(narrowest * 100)}% of the screen`);
    await context.close();
  }
}
