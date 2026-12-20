import type { ReactNode } from 'react';
import { motion, type Variants } from 'motion/react';
import { STAGGER, enter } from '../motion.tokens';

const ONCE = { once: true, margin: '0px 0px -12% 0px' } as const;
const RISE: Variants = { hidden: { y: '118%' }, shown: { y: 0, transition: enter() } };

interface RevealTitleProps {
  as?: 'h2' | 'h3';
  id?: string;
  className: string;
  children: ReactNode;
}

/** A title that rises out of a clean edge. The heading itself never moves, so it can be watched for. */
export function RevealTitle({ as = 'h2', id, className, children }: RevealTitleProps) {
  const Heading = motion[as];
  return (
    <Heading id={id} initial="hidden" whileInView="shown" viewport={ONCE} className={className}>
      <span className="reveal-edge">
        <motion.span variants={RISE} className="block">
          {children}
        </motion.span>
      </span>
    </Heading>
  );
}

interface RevealProps {
  as?: 'div' | 'li' | 'p';
  /** Place in a group of neighbours that arrive together. */
  index?: number;
  className?: string;
  children: ReactNode;
}

/** Text and pictures that ease in once, the first time they are scrolled to. */
export function Reveal({ as = 'div', index = 0, className, children }: RevealProps) {
  const Element = motion[as];
  return (
    <Element data-reveal initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={ONCE} transition={enter(index * STAGGER * 2)} className={className}>
      {children}
    </Element>
  );
}
