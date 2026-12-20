import type { CSSProperties } from 'react';
import { motion, useReducedMotion, type MotionValue } from 'motion/react';
import { SECOND_BAR_DELAY, STRIKE } from '../../motion.tokens';
import { FIXTURES } from '../hero/wall/fixtures';

const [WASHER, GRAZER] = FIXTURES;
/** The tube looks pale, the light it throws on the wall is stronger in colour, as in the hero. */
const BARS = [
  { side: 'left', color: WASHER.css, pool: 'rgb(87 194 255)', delay: 0 },
  { side: 'right', color: GRAZER.css, pool: 'var(--color-berry)', delay: SECOND_BAR_DELAY },
] as const;

interface LightBarsProps {
  /** Turns true once, when the card has settled. */
  isOn: boolean;
  /** 1 at full power, less while the next card covers this one. */
  power: MotionValue<number>;
}

/** Two tubes beside a project, in the hero's two colours. They stand in the gutters, so they never cross the copy. */
export function LightBars({ isOn, power }: LightBarsProps) {
  const isMotionReduced = useReducedMotion() ?? false;
  return BARS.map(({ side, color, pool, delay }) => (
    <div key={side} aria-hidden="true" data-side={side} className="light-bar" style={{ '--light': color, '--pool': pool } as CSSProperties}>
      <motion.div style={{ opacity: power }} className="absolute inset-0">
        <motion.div
          data-lit={isOn}
          initial={{ opacity: isMotionReduced ? 1 : 0 }}
          animate={isOn && !isMotionReduced ? { opacity: [...STRIKE.levels] } : undefined}
          transition={{ duration: STRIKE.duration, times: [...STRIKE.times], delay, ease: 'linear' }}
          className="absolute inset-0"
        >
          <span className="light-pool" />
          <span className="light-tube" />
        </motion.div>
      </motion.div>
    </div>
  ));
}
