import { FIGURE_HEIGHT, FIGURE_WIDTH, loadFigure } from './figure';
import { FADE_SECONDS, FIXTURES, PHONE_WIDTH, STRIKE_SECONDS, defaultPlacements, nearestOnBar, strikeLevel, toSegment, type Placement, type Vec3 } from './fixtures';
import type { Box } from './glyphMask';
import { createHeadline } from './headline';
import { createRenderer, type FigurePose, type Lights, type Rect } from './renderer';
import { FACING_FRONT, advance, poseGap, poseTowards, reachable, type Pose } from './pose';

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

/** What a fixture is doing. `since` is in seconds on the performance clock. */
interface Power {
  mode: 'off' | 'striking' | 'on' | 'fading';
  since: number;
  from: number;
}

interface Drag {
  pointer: number;
  index: number;
  isTurning: boolean;
  offsetX: number;
  offsetY: number;
}

const GRAB_RADIUS = 18;
const END_SHARE = 0.08;
const FIGURE_ASPECT = FIGURE_WIDTH / FIGURE_HEIGHT;
/** Height of the figure, as a share of the hero. More than one: it runs off the lower edge. */
const FIGURE_SHARE = 1.3;
/** Where the hair starts in the picture of the figure, as a share of its height. */
const HAIR_TOP = 0.08;
/** Pixels the hair reaches up into the empty lower edge of the header. */
const HAIR_TUCK = 12;
/** From the end of the longest phrase to the middle of the face, as a share of the width of the figure. Half the head is 0.152, half the glasses 0.139. */
const TEXT_TO_FACE = 0.117;
/** Half the width the head needs when it turns, as a share of the figure. A shoulder may pass behind the panel, the head may not. */
const HEAD_HALF = 0.207;
/** Height of the eyes in the picture of the figure, as a share of it. */
const EYE_LINE = 0.376;
/** How far in front of the figure the cursor seems to be, in heights of the figure. Less makes the head turn further. */
const CURSOR_DISTANCE = 0.53;
const TURN_EASE_MS = 105;
/** Degrees. */
const SETTLED = 0.02;
const MAX_FRAME_MS = 50;

const seconds = () => performance.now() / 1000;
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const scaled = (color: Vec3, factor: number): Vec3 => [color[0] * factor, color[1] * factor, color[2] * factor];

export function createLightWall(elements: Elements, { isMotionReduced, figureBase }: Options): LightWall {
  const { canvas, section, header, heading, copy, panel } = elements;
  const renderer = createRenderer(canvas);
  const headline = createHeadline({ heading, section, isMotionReduced });

  let placements: readonly Placement[] = [];
  let moved: ReadonlySet<number> = new Set();
  let power: readonly Power[] = FIXTURES.map(({ isOnByDefault, strikeDelay }) => ({
    mode: !isOnByDefault ? 'off' : isMotionReduced ? 'on' : 'striking',
    since: seconds() + strikeDelay,
    from: 0,
  }));
  let dimmer = 1;
  let letters: Box | null = null;
  let hasFigure = false;
  let rect: Rect = { x: 0, y: 0, width: 1, height: 1 };
  let fade = 1;
  let lead: Pose = FACING_FRONT;
  let look: Pose = FACING_FRONT;
  let cursorLook: Pose = FACING_FRONT;
  let wantedLook: Pose = FACING_FRONT;
  let isViewLoaded = (_view: number) => false;
  let drag: Drag | null = null;
  let isWallDirty = true;
  let isFigureDirty = true;
  let isVisible = true;
  let isCovered = false;
  let isDestroyed = false;
  let frame = 0;
  let previousFrame = 0;
  let wallDraws = 0;
  let bounds = { width: 1, height: 1 };

  const invalidate = () => {
    isWallDirty = true;
    canvas.dataset.lights = 'changing';
    schedule();
  };

  function levelOf({ mode, since, from }: Power, now: number): number {
    const elapsed = now - since;
    if (mode === 'on') return 1;
    if (mode === 'striking') return elapsed < 0 ? 0 : strikeLevel(elapsed);
    if (mode === 'fading') return from * clamp(1 - elapsed / FADE_SECONDS, 0, 1);
    return 0;
  }

  /** Moves finished strikes and fades to their resting mode, and reports whether any is running. */
  function settlePower(now: number): boolean {
    power = power.map((state) => {
      if (state.mode === 'striking' && now - state.since >= STRIKE_SECONDS) return { ...state, mode: 'on' };
      if (state.mode === 'fading' && now - state.since >= FADE_SECONDS) return { ...state, mode: 'off' };
      return state;
    });
    return power.some(({ mode }) => mode === 'striking' || mode === 'fading');
  }

  function readLights(now: number): Lights {
    const levels = power.map((state) => levelOf(state, now) * dimmer);
    const segments = FIXTURES.map((spec, index) => toSegment(placements[index], spec));
    return {
      a: segments.map(({ a }) => a),
      b: segments.map(({ b }) => b),
      aim: segments.map(({ aim }) => aim),
      wash: FIXTURES.map(({ color, power: watts }, index) => scaled(color, watts * levels[index])),
      tube: FIXTURES.map(({ color }, index) => scaled(color, levels[index])),
      glow: Math.min(levels.reduce((sum, level) => sum + level, 0) / 2, 1),
    };
  }

  function placeFigure(width: number, height: number) {
    const origin = section.getBoundingClientRect();
    const headerBottom = header.getBoundingClientRect().bottom - origin.top;
    if (width < PHONE_WIDTH) {
      const top = (letters?.bottom ?? height * 0.3) + 10;
      const tall = copy.getBoundingClientRect().top - origin.top + 6 - top;
      rect = { x: (width - tall * FIGURE_ASPECT) / 2, y: top, width: tall * FIGURE_ASPECT, height: tall };
      fade = 0.68;
      return;
    }
    // The figure fills the height and runs off the lower edge. The headline stands in front of it: the longest
    // phrase reaches over the hair and the ear, never as far as the glasses. The panel covers only a shoulder.
    const right = panel.getBoundingClientRect().left - origin.left;
    const textEnd = letters?.right ?? copy.getBoundingClientRect().right - origin.left;
    const widest = (right - textEnd) / (HEAD_HALF + TEXT_TO_FACE);
    const tall = Math.min(height * FIGURE_SHARE, widest / FIGURE_ASPECT);
    const wide = tall * FIGURE_ASPECT;
    const face = textEnd + TEXT_TO_FACE * wide;
    const top = Math.max(headerBottom - HAIR_TUCK - HAIR_TOP * tall, height - tall);
    rect = { x: face - wide / 2, y: top, width: wide, height: tall };
    fade = 0.82;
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
    bounds = { width: origin.width, height: origin.height };
    renderer.resize(origin.width, origin.height);
    letters = headline.measure();
    renderer.setLetters(letters && headline.draw());
    const defaults = defaultPlacements({
      ...bounds,
      headerBottom: header.getBoundingClientRect().bottom - origin.top,
      lettersTop: letters?.top ?? origin.height / 2,
      panelTop: panel.getBoundingClientRect().top - origin.top,
    });
    placements = defaults.map((placement, index) => {
      if (!moved.has(index)) return placement;
      const kept = placements[index];
      return { ...kept, x: clamp(kept.x, 0, bounds.width), y: clamp(kept.y, 0, bounds.height) };
    });
    placeFigure(origin.width, origin.height);
    canvas.dataset.face = `${Math.round(rect.x + rect.width / 2)} ${Math.round(rect.y + rect.height * EYE_LINE)} ${Math.round(rect.height)}`;
    invalidate();
  }

  function easeTurn(elapsed: number) {
    if (poseGap(look, wantedLook) === 0 && poseGap(lead, wantedLook) === 0) return;
    ({ lead, look } = advance({ lead, look }, wantedLook, elapsed, TURN_EASE_MS));
    if (poseGap(look, wantedLook) < SETTLED && poseGap(lead, wantedLook) < SETTLED) [lead, look] = [wantedLook, wantedLook];
    isFigureDirty = true;
  }

  function draw(now: number) {
    frame = 0;
    if (isDestroyed || !isVisible || isCovered || !placements.length) return;
    const elapsed = Math.min(now - previousFrame, MAX_FRAME_MS);
    previousFrame = now;
    if (!drag && headline.advance(elapsed)) {
      renderer.setLetters(headline.draw());
      isWallDirty = true;
    }
    canvas.dataset.headline = headline.state();
    const time = seconds();
    const wasBusy = power.some(({ mode }) => mode === 'striking' || mode === 'fading');
    const isBusy = settlePower(time);
    if (wasBusy) isWallDirty = true;
    canvas.dataset.lights = isBusy ? 'changing' : 'steady';
    if (!isMotionReduced) easeTurn(elapsed);

    const lights = readLights(time);
    const pose: FigurePose | null = hasFigure ? { rect, fade, look } : null;
    if (isWallDirty) {
      renderer.drawWall(lights, pose);
      wallDraws += 1;
      canvas.dataset.wallDraws = String(wallDraws);
    }
    if (pose && (isWallDirty || isFigureDirty)) renderer.drawFigure(lights, pose);
    isWallDirty = false;
    isFigureDirty = false;
    renderer.present(lights, isMotionReduced ? null : time);
    if (!isMotionReduced || isBusy) schedule();
  }

  function schedule() {
    if (frame || isDestroyed || !isVisible || isCovered) return;
    frame = requestAnimationFrame(draw);
  }

  function toSection(event: PointerEvent) {
    const origin = section.getBoundingClientRect();
    const scale = origin.width / bounds.width;      // below 1 while the hero sinks back
    return { x: (event.clientX - origin.left) / scale, y: (event.clientY - origin.top) / scale };
  }

  function pick(x: number, y: number) {
    return FIXTURES.map((spec, index) => ({ index, ...nearestOnBar(x, y, toSegment(placements[index], spec)) }))
      .filter(({ index, distance }) => distance <= GRAB_RADIUS && (power[index].mode === 'on' || power[index].mode === 'striking'))
      .sort((one, other) => one.distance - other.distance)[0];
  }

  function handleDown(event: PointerEvent) {
    if (event.button !== 0 || !placements.length) return;
    const { x, y } = toSection(event);
    const hit = pick(x, y);
    if (!hit) return;
    event.preventDefault();
    const { x: centreX, y: centreY } = placements[hit.index];
    drag = {
      pointer: event.pointerId,
      index: hit.index,
      isTurning: hit.along < END_SHARE || hit.along > 1 - END_SHARE,
      offsetX: centreX - x,
      offsetY: centreY - y,
    };
    if (drag.isTurning && hit.along < END_SHARE) drag = { ...drag, offsetX: Math.PI };
    else if (drag.isTurning) drag = { ...drag, offsetX: 0 };
    canvas.setPointerCapture(event.pointerId);
    canvas.style.cursor = 'grabbing';
  }

  function handleMove(event: PointerEvent) {
    const { x, y } = toSection(event);
    if (!drag) {
      canvas.style.cursor = placements.length && pick(x, y) ? 'grab' : '';
      return;
    }
    if (event.pointerId !== drag.pointer) return;
    const { index, isTurning, offsetX, offsetY } = drag;
    placements = placements.map((placement, position) => {
      if (position !== index) return placement;
      if (isTurning) return { ...placement, angle: Math.atan2(y - placement.y, x - placement.x) + offsetX };
      return { ...placement, x: clamp(x + offsetX, 0, bounds.width), y: clamp(y + offsetY, 0, bounds.height) };
    });
    moved = new Set([...moved, index]);
    invalidate();
  }

  function handleUp(event: PointerEvent) {
    if (event.pointerId !== drag?.pointer) return;
    drag = null;
    canvas.style.cursor = '';
  }

  /** The head follows the cursor. Touch has no resting cursor, so there it keeps facing front. */
  function handleLook(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || drag) return;
    const { x, y } = toSection(event);
    cursorLook = poseTowards(x - (rect.x + rect.width / 2), y - (rect.y + rect.height * EYE_LINE), rect.height * CURSOR_DISTANCE);
    wantedLook = reachable(cursorLook, isViewLoaded);
  }

  const handleLeave = () => {
    cursorLook = FACING_FRONT;
    wantedLook = FACING_FRONT;
  };

  const resizeObserver = new ResizeObserver(layout);
  const viewObserver = new IntersectionObserver(([entry]) => {
    isVisible = entry.isIntersecting && !document.hidden;
    schedule();
  });
  const handleVisibility = () => {
    const { top, bottom } = section.getBoundingClientRect();
    isVisible = !document.hidden && bottom > 0 && top < window.innerHeight;
    schedule();
  };

  function destroy() {
    isDestroyed = true;
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    viewObserver.disconnect();
    document.removeEventListener('visibilitychange', handleVisibility);
    window.removeEventListener('pointermove', handleLook);
    document.documentElement.removeEventListener('pointerleave', handleLeave);
    canvas.removeEventListener('pointerdown', handleDown);
    canvas.removeEventListener('pointermove', handleMove);
    canvas.removeEventListener('pointerup', handleUp);
    canvas.removeEventListener('pointercancel', handleUp);
    renderer.destroy();
  }

  resizeObserver.observe(section);
  viewObserver.observe(section);
  document.addEventListener('visibilitychange', handleVisibility);
  canvas.addEventListener('pointerdown', handleDown);
  canvas.addEventListener('pointermove', handleMove);
  canvas.addEventListener('pointerup', handleUp);
  canvas.addEventListener('pointercancel', handleUp);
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
      const now = seconds();
      power = power.map((state, position) => {
        if (position !== index) return state;
        if (isMotionReduced) return { ...state, mode: isOn ? 'on' : 'off' };
        if (isOn) return { mode: 'striking', since: now, from: 0 };
        return { mode: 'fading', since: now, from: levelOf(state, now) };
      });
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
    destroy,
  };
}
