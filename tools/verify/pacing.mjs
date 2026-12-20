// Frame times, with real wheel and finger input on high-resolution screens. These run alone, so nothing else skews them.
import { DESKTOP, PHONE, check, open, passFrames, settled, waitForGlance, waitForHeadline, waitForLights, waitForPoses } from './harness.mjs';

const LAPTOP = { viewport: DESKTOP, deviceScaleFactor: 2 };
const HANDSET = { ...PHONE, deviceScaleFactor: 3 };
const SLOW_PROCESSOR = 4;
/** A frame this late means at least one was skipped. */
const LATE_MS = 25;
const MAX_LATE_SHARE = 0.02;
const SECTIONS = ['#work li', '#more', '#about', '#profile'];

async function slowDown(page, rate) {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate });
  return session;
}

/** Counts frames while something happens. */
async function during(page, action) {
  await page.evaluate(() => {
    window.frameTimes = [];
    let previous = 0;
    const record = (now) => {
      if (previous) window.frameTimes.push(now - previous);
      previous = now;
      window.recording = requestAnimationFrame(record);
    };
    window.recording = requestAnimationFrame(record);
  });
  await action();
  return page.evaluate(() => {
    cancelAnimationFrame(window.recording);
    return window.frameTimes;
  });
}

function report(name, times) {
  const late = times.filter((time) => time > LATE_MS).length;
  check(name, late / times.length <= MAX_LATE_SHARE, `${late} late of ${times.length}, longest ${Math.max(...times).toFixed(0)} ms`);
}

/** Nothing may hold the page up while the figure loads. The longest task on the page itself is what a visitor feels as a freeze. */
export async function checkLoading() {
  for (const [name, options, rate, limit] of [['a laptop', LAPTOP, 1, 50], ['a laptop four times slower', LAPTOP, SLOW_PROCESSOR, 100], ['a phone four times slower', HANDSET, SLOW_PROCESSOR, 100]]) {
    const { page, context } = await open(options, () => {
      window.longTasks = [];
      new PerformanceObserver((list) => list.getEntries().forEach(({ startTime, duration }) => window.longTasks.push([Math.round(startTime), Math.round(duration)]))).observe({ type: 'longtask', buffered: true });
    });
    await slowDown(page, rate);
    const started = await page.evaluate(() => performance.now());
    await waitForLights(page);
    await (options === LAPTOP ? waitForPoses(page) : waitForGlance(page, 'front'));
    const tasks = (await page.evaluate(() => window.longTasks)).filter(([at]) => at > started);
    const longest = Math.max(0, ...tasks.map(([, duration]) => duration));
    check(`Nothing freezes while ${name} loads the figure`, longest <= limit, `longest ${longest} ms of ${limit}`);
    await context.close();
  }
}

export async function checkScrolling() {
  for (const [name, options, rate] of [['a wheel', LAPTOP, 1], ['a finger', HANDSET, 1], ['a finger on a phone four times slower', HANDSET, SLOW_PROCESSOR]]) {
    const { page, context } = await open(options);
    await waitForLights(page);
    if (options === LAPTOP) await waitForPoses(page);
    const session = await slowDown(page, rate);
    const times = [];
    for (const section of SECTIONS) {
      await page.locator(section).first().evaluate((element) => window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY, behavior: 'instant' }));
      if (section === SECTIONS[0]) await settled(page, 0);
      await passFrames(page, 40);
      times.push(...(await during(page, async () => {
        if (options === LAPTOP) {
          await page.mouse.move(700, 450);
          for (let turn = 0; turn < 60; turn += 1) {
            await page.mouse.wheel(0, 90);
            await passFrames(page, 2);
          }
          return;
        }
        for (let swipe = 0; swipe < 4; swipe += 1) await session.send('Input.synthesizeScrollGesture', { x: 195, y: 600, yDistance: -900, speed: 1500, gestureSourceType: 'touch' });
      })));
    }
    report(`The whole page follows ${name} smoothly`, times);
    await context.close();
  }
}

/** The stepped wheel that SmoothScroll.tsx turns into a glide. */
export async function checkGliding() {
  const { page, context } = await open(LAPTOP);
  await waitForLights(page);
  await waitForPoses(page);
  await page.waitForFunction(() => document.documentElement.classList.contains('lenis'));
  await page.locator('#work li').first().evaluate((element) => window.scrollTo({ top: element.getBoundingClientRect().top + window.scrollY, behavior: 'instant' }));
  await settled(page, 0);
  const times = await during(page, async () => {
    for (let turn = 0; turn < 40; turn += 1) {
      await page.evaluate(() => document.elementFromPoint(700, 450).dispatchEvent(new WheelEvent('wheel', { deltaY: 5, deltaMode: WheelEvent.DOM_DELTA_LINE, bubbles: true, cancelable: true })));
      await passFrames(page, 12);
    }
  });
  report('A gliding wheel stays smooth over the films', times);
  await context.close();
}

export async function checkGlancePacing() {
  for (const [name, rate] of [['a phone', 1], ['a phone four times slower', SLOW_PROCESSOR]]) {
    const { page, context } = await open(HANDSET);
    await waitForLights(page);
    await waitForGlance(page, 'front');
    await slowDown(page, rate);
    report(`The figure looks over the glasses smoothly on ${name}`, await during(page, async () => {
      for (const moment of ['over', 'front']) await waitForGlance(page, moment);
    }));
    await context.close();
  }
}

export async function checkHeadPacing() {
  const { page, context } = await open(LAPTOP);
  await waitForLights(page);
  await waitForPoses(page);
  report('The head follows the mouse smoothly', await during(page, async () => {
    for (const [x, y] of [[200, 200], [1300, 800], [500, 700], [1000, 100]]) await page.mouse.move(x, y, { steps: 40 });
  }));
  report('The headline decodes smoothly', await during(page, async () => {
    for (const phrase of [2, 3]) await waitForHeadline(page, `${phrase} held`);
  }));
  await context.close();
}
