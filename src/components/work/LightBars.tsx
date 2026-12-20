import type { CSSProperties } from 'react';
import { motion, useReducedMotion, type MotionValue } from 'motion/react';
import { BEAT, FIXTURES, STRIKE_SECONDS, strikeLevel } from '../hero/wall/fixtures';

const [WASHER, GRAZER] = FIXTURES;
/** The tube looks pale, the light it throws on the wall is stronger in colour, as in the hero. */
const BARS = [
  { side: 'left', color: WASHER.css, pool: 'rgb(87 194 255)', delay: 0 },
  { side: 'right', color: GRAZER.css, pool: 'var(--color-berry)', delay: BEAT },
] as const;

/** The start of a tube in the hero, read off often enough to look the same here. */
const STEPS_PER_SECOND = 30;
const STEPS = Math.round(STRIKE_SECONDS * STEPS_PER_SECOND);
const STRIKE_LEVELS = Array.from({ length: STEPS + 1 }, (_, step) => strikeLevel((step / STEPS) * STRIKE_SECONDS));

interface LightBarsProps {
  /** Turns true once, when the card has settled. */
  isOn: boolean;
  /** 1 at full power, less while the next card covers this one. */
  power: MotionValue<number>;
}

/**
 * Two tubes beside a project, in the hero's two colours. They stand in the gutters, so they never cross the copy.
 * Only the tube follows `power`. The light on the plaster is large and masked, so it is left alone, and the shade
 * over the card dims it.
 */
export function LightBars({ isOn, power }: LightBarsProps) {
  const isMotionReduced = useReducedMotion() ?? false;
  return BARS.map(({ side, color, pool, delay }) => {
    const strike = {
      initial: { opacity: isMotionReduced ? 1 : 0 },
      animate: isOn && !isMotionReduced ? { opacity: STRIKE_LEVELS } : undefined,
      transition: { duration: STRIKE_SECONDS, delay, ease: 'linear' },
      className: 'absolute inset-0',
    } as const;
    return (
      <div key={side} aria-hidden="true" data-side={side} className="light-bar" style={{ '--light': color, '--pool': pool } as CSSProperties}>
        <motion.div {...strike}>
          <span className="light-pool" />
        </motion.div>
        <motion.div style={{ opacity: power }} className="absolute inset-0">
          <motion.div data-lit={isOn} {...strike}>
            <span className="light-tube" />
          </motion.div>
        </motion.div>
      </div>
    );
  });
}
