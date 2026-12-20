// About and Profile.
import { DESKTOP, OUT, PHONE, check, open, passFrames } from './harness.mjs';
import { weakCopy } from './pictures.mjs';

/** Reads the About section from top to bottom, the way a visitor scrolls, and watches every text decode. */
export async function checkAbout() {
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

export async function checkProfile() {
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
  for (const part of ['header', '#commitments', '#proofs', '#experience']) {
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
