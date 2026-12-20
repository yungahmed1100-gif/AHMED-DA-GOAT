import { createDragging } from './dragging';
import { FIGURE_HEIGHT, FIGURE_WIDTH, loadFigure } from './figure';
import { FIXTURES, defaultPlacements, nearestOnBar, toSegment, type Placement } from './fixtures';
import { createHeadline } from './headline';
import { createPace } from './pace';
import { eyesOf, placeFigure, type FigurePlace } from './placement';
import { FACING_FRONT, advance, poseGap, poseTowards, reachable, type Pose } from './pose';
import { isChanging, powerAtStart, readLights, settled, switched, type Power } from './power';
import { createRenderer } from './renderer';

interface Elements {
  canvas: HTMLCanvasElement;
  section: HTMLElement;
  header: HTMLElement;
  heading: HTMLElement;
  copy: HTMLElement;
  panel: HTMLElement;
}

interface Options {
  isMotionReduced: boolean;
  figureBase: string;
}

export interface LightWall {
  setFixture: (index: number, isOn: boolean) => void;
  setDimmer: (level: number) => void;
  /** Lets the headline cycle through its phrases, or keeps the one it is on. */
  setDecoding: (isOn: boolean) => void;
  /** Nothing is drawn while the next section covers the wall. */
  setCovered: (isCovered: boolean) => void;
  reset: () => void;
  destroy: () => void;
}

const GRAB_RADIUS = 18;
const FIGURE_ASPECT = FIGURE_WIDTH / FIGURE_HEIGHT;
/** How far in front of the figure the cursor seems to be, in heights of the figure. Less makes the head turn further. */
const CURSOR_DISTANCE = 0.53;
const TURN_EASE_MS = 105;
/** Degrees. */
const SETTLED = 0.02;
const MAX_FRAME_MS = 50;

const seconds = () => performance.now() / 1000;
const clamp = (value: number, high: number) => Math.min(Math.max(value, 0), high);

/** Owns everything that changes in the hero, and the frame loop. React only calls the functions it returns. */
export function createLightWall(elements: Elements, { isMotionReduced, figureBase }: Options): LightWall {
  const { canvas, section, header, heading, copy, panel } = elements;
  const renderer = createRenderer(canvas);
  const headline = createHeadline({ heading, section, isMotionReduced });
  const pace = createPace();

  let bounds = { width: 1, height: 1 };
  let placements: readonly Placement[] = [];
  let moved: ReadonlySet<number> = new Set();
  let power: readonly Power[] = powerAtStart(seconds(), isMotionReduced);
  let dimmer = 1;
  let place: FigurePlace | null = null;
  let hasFigure = false;
  let motion = { lead: FACING_FRONT, look: FACING_FRONT };
  let cursorLook: Pose = FACING_FRONT;
  let wantedLook: Pose = FACING_FRONT;
  let isViewLoaded = (_view: number) => false;
  let isWallDirty = true;
  let areLettersDirty = false;
  let isFigureDirty = true;
  let isVisible = true;
  let isCovered = false;
  let isDestroyed = false;
  let frame = 0;
  let previousFrame = 0;
  let wallDraws = 0;

  const canDraw = () => !isDestroyed && isVisible && !isCovered;

  function schedule() {
    if (!frame && canDraw()) frame = requestAnimationFrame(draw);
  }

  function invalidate() {
    isWallDirty = true;
    canvas.dataset.lights = 'changing';
    schedule();
  }

  /** The hero may be sinking back under the next section, so it is measured at its full size. */
  function layout() {
    const { transform } = section.style;
    section.style.transform = 'none';
    arrange();
    section.style.transform = transform;
  }

  function arrange() {
    const origin = section.getBoundingClientRect();
    if (!origin.width || !origin.height) return;
    const { width, height } = origin;
    bounds = { width, height };
    renderer.resize(width, height);
    const letters = headline.measure();
    renderer.setLetters(letters && headline.draw());
    const [headerBox, copyBox, panelBox] = [header, copy, panel].map((element) => element.getBoundingClientRect());
    const headerBottom = headerBox.bottom - origin.top;
    const defaults = defaultPlacements({ width, height, headerBottom, lettersTop: letters?.top ?? height / 2, panelTop: panelBox.top - origin.top });
    placements = defaults.map((placement, index) => {
      if (!moved.has(index)) return placement;
      const kept = placements[index];
      return { ...kept, x: clamp(kept.x, width), y: clamp(kept.y, height) };
    });
    place = placeFigure(
      {
        width,
        height,
        headerBottom,
        textRight: letters?.right ?? copyBox.right - origin.left,
        textBottom: letters?.bottom ?? height * 0.3,
        copyTop: copyBox.top - origin.top,
        panelLeft: panelBox.left - origin.left,
      },
      FIGURE_ASPECT,
    );
    const eyes = eyesOf(place.rect);
    canvas.dataset.face = [eyes.x, eyes.y, place.rect.height].map(Math.round).join(' ');
    invalidate();
  }

  function easeTurn(elapsed: number) {
    const gap = ({ lead, look }: typeof motion) => Math.max(poseGap(look, wantedLook), poseGap(lead, wantedLook));
    if (gap(motion) === 0) return;
    const next = advance(motion, wantedLook, elapsed, TURN_EASE_MS);
    motion = gap(next) < SETTLED ? { lead: wantedLook, look: wantedLook } : next;
    isFigureDirty = true;
  }

  function draw(now: number) {
    frame = 0;
    if (!canDraw() || !placements.length) return;
    const elapsed = Math.min(now - previousFrame, MAX_FRAME_MS);
    previousFrame = now;
    if (!dragging.isActive() && headline.advance(elapsed)) {
      renderer.setLetters(headline.draw());
      areLettersDirty = true;
    }
    const time = seconds();
    if (power.some(isChanging)) isWallDirty = true;
    power = settled(power, time);
    const isBusy = power.some(isChanging);
    if (!isMotionReduced) easeTurn(elapsed);

    const lights = readLights(power, placements, dimmer, time);
    const pose = hasFigure && place ? { ...place, look: motion.look } : null;
    if (renderer.setDetail(pace.next(elapsed, isWallDirty || areLettersDirty || isFigureDirty))) isWallDirty = true;
    if (isWallDirty || areLettersDirty) {
      renderer.drawWall(lights, pose, !isWallDirty);
      wallDraws += 1;
    }
    if (pose && (isWallDirty || isFigureDirty)) renderer.drawFigure(lights, pose);
    isWallDirty = false;
    areLettersDirty = false;
    isFigureDirty = false;
    renderer.present(lights, isMotionReduced ? null : time);
    Object.assign(canvas.dataset, { headline: headline.state(), lights: isBusy ? 'changing' : 'steady', wallDraws: String(wallDraws) });
    if (!isMotionReduced || isBusy) schedule();
  }

  function toSection(event: PointerEvent) {
    const origin = section.getBoundingClientRect();
    const scale = origin.width / bounds.width;      // below 1 while the hero sinks back
    return { x: (event.clientX - origin.left) / scale, y: (event.clientY - origin.top) / scale };
  }

  const dragging = createDragging(canvas, toSection, () => bounds, {
    find: (x, y) =>
      placements
        .map((placement, index) => ({ index, ...nearestOnBar(x, y, toSegment(placement, FIXTURES[index])) }))
        .filter(({ index, distance }) => distance <= GRAB_RADIUS && ['on', 'striking'].includes(power[index].mode))
        .sort((one, other) => one.distance - other.distance)[0],
    read: (index) => placements[index],
    move: (index, next) => {
      placements = placements.map((placement, position) => (position === index ? next : placement));
      moved = new Set([...moved, index]);
      invalidate();
    },
  });

  /** The head follows the cursor. Touch has no resting cursor, so there it keeps facing front. */
  function handleLook(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || dragging.isActive() || !place) return;
    const { x, y } = toSection(event);
    const eyes = eyesOf(place.rect);
    cursorLook = poseTowards(x - eyes.x, y - eyes.y, place.rect.height * CURSOR_DISTANCE);
    wantedLook = reachable(cursorLook, isViewLoaded);
  }

  function handleLeave() {
    cursorLook = FACING_FRONT;
    wantedLook = FACING_FRONT;
  }

  function handleVisibility() {
    const { top, bottom } = section.getBoundingClientRect();
    isVisible = !document.hidden && bottom > 0 && top < window.innerHeight;
    schedule();
  }

  const resizeObserver = new ResizeObserver(layout);
  const viewObserver = new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting && !document.hidden;
    schedule();
  });
  resizeObserver.observe(section);
  viewObserver.observe(section);
  document.addEventListener('visibilitychange', handleVisibility);
  if (!isMotionReduced) {
    window.addEventListener('pointermove', handleLook, { passive: true });
    document.documentElement.addEventListener('pointerleave', handleLeave);
  }

  layout();
  void document.fonts.ready.then(() => {
    if (!isDestroyed) layout();
  });
  loadFigure(renderer.gl, {
    base: figureBase,
    canTurn: !isMotionReduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches,
    isCancelled: () => isDestroyed,
    onView: (figure) => {
      renderer.setFigure(figure);
      isViewLoaded = (view) => Boolean(figure.views[view]);
      wantedLook = reachable(cursorLook, isViewLoaded);
      canvas.dataset.views = String(figure.views.filter(Boolean).length);
      isFigureDirty = true;
      if (hasFigure) return;
      hasFigure = true;
      canvas.dataset.figure = 'ready';
      invalidate();
    },
  }).catch((error: unknown) => console.error('The 3D figure could not be loaded', error));

  return {
    setFixture: (index, isOn) => {
      power = power.map((state, position) => (position === index ? switched(state, isOn, seconds(), isMotionReduced) : state));
      invalidate();
    },
    setDimmer: (level) => {
      dimmer = level;
      invalidate();
    },
    setDecoding: headline.setRunning,
    setCovered: (next) => {
      isCovered = next;
      schedule();
    },
    reset: () => {
      moved = new Set();
      layout();
    },
    destroy: () => {
      isDestroyed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      viewObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pointermove', handleLook);
      document.documentElement.removeEventListener('pointerleave', handleLeave);
      dragging.destroy();
      renderer.destroy();
    },
  };
}
