// Uses the built page like a visitor and checks what usually breaks.
//   npm run build && npm run verify            checks dist/
//   npm run verify -- --url http://localhost:5173
//   npm run verify -- --only checkCards,checkHead   runs only these
//   npm run verify -- --quick                  leaves out the timing checks, which need the computer to themselves
// Screenshots go to verify-output/.
import { checkAbout, checkProfile } from './verify/about.mjs';
import { OUT, PHONE, check, close, problems, results, values } from './verify/harness.mjs';
import { checkContrast, checkFlow, checkGlance, checkHead, checkHeadline, checkLights, checkMenu, checkWithoutWebGL } from './verify/hero.mjs';
import { checkGlancePacing, checkGliding, checkHeadPacing, checkLoading, checkScrolling } from './verify/pacing.mjs';
import { checkDevices, checkKeyboard, checkPhone, checkReducedMotion, checkWidths } from './verify/page.mjs';
import { checkCards, checkLooseCards, checkStack, checkWork } from './verify/work.mjs';

const PARALLEL = 3;

async function run(task, name = task.name) {
  try {
    await task();
  } catch (error) {
    check(`${name} ran to the end`, false, error.message.split('\n').slice(0, 4).join(' '));
  }
}

try {
  const queue = [
    checkLights, checkHeadline, checkMenu, checkFlow, checkAbout, checkHead, checkGlance, checkWork, checkStack, checkCards, checkLooseCards, checkProfile, checkKeyboard, checkReducedMotion, checkWithoutWebGL, checkPhone, checkDevices, checkWidths,
    ...[[1024, 768], [1280, 720], [1440, 900], [1920, 1080]].map(([width, height]) => () => checkContrast({ viewport: { width, height } })),
    ...[[320, 568], [390, 844], [768, 1024], [844, 390]].map(([width, height]) => () => checkContrast({ ...PHONE, deviceScaleFactor: 1, viewport: { width, height } })),
  ];
  const isWanted = ({ name }) => !values.only || values.only.split(',').includes(name || 'checkContrast');
  queue.splice(0, queue.length, ...queue.filter(isWanted));
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (queue.length) {
      const task = queue.shift();
      await run(task, task.name || 'checkContrast');
    }
  }));
  const timings = values.quick ? [] : [checkLoading, checkHeadPacing, checkGlancePacing, checkScrolling, checkGliding];
  for (const timing of timings.filter(isWanted)) await run(timing);
  check('No errors in the console', problems.length === 0, problems.join(' | '));
} finally {
  await close();
}

for (const { name, passed, detail } of results) console.log(`${passed ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
const failed = results.filter(({ passed }) => !passed).length;
console.log(`\n${results.length - failed} of ${results.length} passed. Screenshots: ${OUT}/`);
process.exit(failed ? 1 : 0);
