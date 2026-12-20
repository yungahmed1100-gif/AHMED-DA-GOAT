// Films a website frame by frame, so the result is smooth however slow the page is to draw.
//   node tools/film.mjs SCORES.json OUT_DIR [--only id,id] [--fps 30]
// SCORES.json lists { id, url, seconds, moves: [[second, scroll distance from the top], ...], cursor: [x, y], lead, start }.
// It stays in assets-source/, because not every address in it is public. `lead` is the settling time before the first frame,
// and `start` the second the loop and its poster begin with. For pages to play with rather than scroll, add
// before: [button, ...], clicks: [[second, button], ...] and drags: [[from second, to second, [x, y], [x, y]], ...].
// Writes OUT_DIR/<id>.mp4, which loops without a jump, <id>-small.mp4 for phones, and <id>-poster.png. Needs ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { launchBrowser } from './browser.mjs';

const { values, positionals } = parseArgs({ allowPositionals: true, options: { only: { type: 'string' }, fps: { type: 'string', default: '30' } } });
const [scoresFile, out] = positionals;
if (!scoresFile || !out) throw new Error('Usage: node tools/film.mjs SCORES.json OUT_DIR [--only id,id] [--fps 30]');
const FPS = Number(values.fps);
const FRAME_MS = 1000 / FPS;
/** Chrome slows everything that scripts move to the frame rate of a film on the screen, so each frame is stored twice. */
const SHOWN_FPS = 60;
/** Width of the second file, for phones. */
const SMALL_WIDTH = 768;
const SIZE = { width: 1280, height: 720 };
const SHARPNESS = 1.5;
const DISSOLVE = 0.7;
const PARALLEL = 3;
const only = values.only?.split(',');
const scores = JSON.parse(readFileSync(scoresFile, 'utf8')).filter(({ id }) => !only || only.includes(id));

const eased = (value) => value * value * (3 - 2 * value);

/** Scroll distance at a moment, gliding from one mark to the next. */
function distanceAt(moves, second) {
  const next = moves.findIndex(([time]) => time > second);
  if (next === 0) return moves[0][1];
  if (next === -1) return moves.at(-1)[1];
  const [[fromTime, from], [toTime, to]] = [moves[next - 1], moves[next]];
  return from + (to - from) * eased((second - fromTime) / (toTime - fromTime));
}

/** Moves everything the faked clock does not reach: CSS animations and videos. */
const stepMedia = (page, elapsed) =>
  page.evaluate(async (ms) => {
    window.filmed ??= new WeakMap();
    for (const animation of document.getAnimations()) {
      if (animation.timeline !== document.timeline || !['running', 'paused'].includes(animation.playState)) continue;
      if (!window.filmed.has(animation)) {
        if (animation.playState === 'paused') continue;
        animation.pause();
        window.filmed.set(animation, Number(animation.currentTime) || 0);
      }
      const time = window.filmed.get(animation) + ms * animation.playbackRate;
      window.filmed.set(animation, time);
      if (time >= Number(animation.effect.getComputedTiming().endTime)) animation.finish();
      else animation.currentTime = time;
    }
    await Promise.all([...document.querySelectorAll('video')].filter((video) => video.readyState >= 2 && video.duration).map((video) => {
      if (!window.filmed.has(video)) {
        if (video.paused) return null;
        video.pause();
        video.play = () => Promise.resolve();
        window.filmed.set(video, video.currentTime);
      }
      const time = (window.filmed.get(video) + ms / 1000) % video.duration;
      window.filmed.set(video, time);
      return new Promise((resolve) => {
        video.addEventListener('seeked', resolve, { once: true });
        setTimeout.call(window, resolve, 1);
        video.currentTime = time;
      });
    }));
  }, elapsed);

/** Holds the mouse down on a path that starts and ends gently. */
async function dragAt(page, [from, to, start, end], frame) {
  const [first, last] = [Math.round(from * FPS), Math.round(to * FPS)];
  if (frame < first || frame > last) return;
  if (frame === first) {
    await page.mouse.move(...start);
    await page.mouse.down();
  }
  const share = eased((frame - first) / (last - first));
  await page.mouse.move(...start.map((value, axis) => value + (end[axis] - value) * share));
  if (frame === last) await page.mouse.up();
}

async function film(browser, { id, url, seconds, moves = [[0, 0]], cursor = [760, 420], lead = 4, start = 0, before = [], clicks = [], drags = [] }) {
  const frames = `${out}/.${id}`;
  rmSync(frames, { recursive: true, force: true });
  mkdirSync(frames, { recursive: true });
  const context = await browser.newContext({ viewport: SIZE, deviceScaleFactor: SHARPNESS, locale: 'en-US' });
  const page = await context.newPage();
  await page.clock.install();
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  const press = (name) => page.getByRole('button', { name }).first().click();
  await page.waitForTimeout(lead * 1000);
  for (const name of before) await press(name);
  if (before.length) await page.waitForTimeout(lead * 1000);
  await page.mouse.move(...cursor);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  let scrolled = 0;
  const total = Math.round(seconds * FPS);
  for (let frame = 0; frame < total; frame += 1) {
    const step = Math.round(distanceAt(moves, frame / FPS)) - scrolled;
    if (step) await page.mouse.wheel(0, step);
    for (const [second, name] of clicks) if (frame === Math.round(second * FPS)) await press(name);
    for (const drag of drags) await dragAt(page, drag, frame);
    scrolled += step;
    await page.clock.runFor(Math.round((frame + 1) * FRAME_MS) - Math.round(frame * FRAME_MS));
    await stepMedia(page, FRAME_MS);
    await page.screenshot({ path: `${frames}/${String(frame).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 });
  }
  await context.close();

  // the end dissolves into the beginning, so the loop has no jump
  const length = total / FPS;
  // the finished loop can start anywhere, so it starts on its best picture
  const turn = start ? `[loop]split[c][d];[c]trim=start=${start},setpts=PTS-STARTPTS[best];[d]trim=0:${start},setpts=PTS-STARTPTS[rest];[best][rest]concat,` : '[loop]';
  const filter = `[0]split[a][b];[a]trim=${DISSOLVE}:${length},setpts=PTS-STARTPTS[main];[b]trim=0:${DISSOLVE},setpts=PTS-STARTPTS[start];[main][start]xfade=duration=${DISSOLVE}:offset=${length - 2 * DISSOLVE}[loop];${turn}scale=${SIZE.width}:${SIZE.height}:flags=lanczos,format=yuv420p,fps=${SHOWN_FPS}`;
  const quiet = ['-y', '-loglevel', 'error'];
  execFileSync('ffmpeg', [...quiet, '-framerate', String(FPS), '-i', `${frames}/%04d.jpg`, '-filter_complex', filter, '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-movflags', '+faststart', `${out}/${id}.mp4`]);
  execFileSync('ffmpeg', [...quiet, '-i', `${out}/${id}.mp4`, '-vf', `scale=${SMALL_WIDTH}:-2:flags=lanczos`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-movflags', '+faststart', `${out}/${id}-small.mp4`]);
  execFileSync('ffmpeg', [...quiet, '-i', `${out}/${id}.mp4`, '-frames:v', '1', `${out}/${id}-poster.png`]);
  rmSync(frames, { recursive: true, force: true });
  console.log(id, `${length.toFixed(1)} s, ${total} frames`);
}

mkdirSync(out, { recursive: true });
const browser = await launchBrowser({ args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] });
try {
  const queue = [...scores];
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (queue.length) await film(browser, queue.shift());
  }));
} finally {
  await browser.close();
}
