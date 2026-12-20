// Frame times. These run alone, so nothing else skews them.
import { DESKTOP, check, open, passFrames, settled, waitForHeadline, waitForLights, waitForPoses } from './harness.mjs';

const SLOW_FRAME_MS = 50;
const MAX_SLOW_SHARE = 0.05;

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

/** Frame times while the figure follows the mouse. Runs alone, so nothing else skews it. */
export async function checkFramePacing() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await waitForPoses(page);
  await recordFrames(page);
  for (const [x, y] of [[200, 200], [1300, 800], [500, 700], [1000, 100]]) await page.mouse.move(x, y, { steps: 30 });
  await reportFrames(page, 'The head follows the mouse smoothly');
  await context.close();
}

/** Frame times over two changes of the headline. Runs alone. */
export async function checkDecodePacing() {
  const { page, context } = await open({ viewport: DESKTOP });
  await waitForLights(page);
  await waitForPoses(page);
  await recordFrames(page);
  for (const phrase of [2, 3]) await waitForHeadline(page, `${phrase} held`);
  await reportFrames(page, 'The headline decodes smoothly');
  await context.close();
}

/** Frame times while the wheel runs through About. Runs alone. */
export async function checkAboutPacing() {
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

/** Frame times while the wheel runs through the whole pile. Runs alone, like the other timing check. */
export async function checkStackPacing() {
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
