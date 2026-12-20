import { useRef, useState } from 'react';
import { motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'motion/react';
import { about } from '../../config/about.config';
import { SPRING_SCROLL } from '../../motion.tokens';
import { Decode } from '../scramble/Decode';
import { STACK_QUERY } from '../work/stack';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { compound, curvePath } from './compound';

const PATH = curvePath();
/** The tube is a pale core inside wider, fainter strokes, which add up to a soft glow. Widths in pixels. */
const STROKES = [
  ...[46, 38, 31, 25, 20, 15, 11].map((width, index) => ({ width, opacity: 0.025 + index * 0.012, color: 'url(#curve-light)' })),
  { width: 7, opacity: 0.45, color: 'url(#curve-light)' },
  { width: 3.5, opacity: 1, color: '#fff' },
];
/** Where along the line each word ends. The inputs are on the flat part, the result on the steep one. Words stand to the left, where the line is lower. */
const INPUT_PLACES = [0.2, 0.39, 0.62] as const;
const RESULT_PLACE = 0.93;
/** Share of the pinned scroll in which the line is drawn. The rest lets people look at it. */
const DRAWN_BETWEEN = [0.02, 0.8] as const;

const percent = (share: number) => `${share * 100}%`;

/** The line pins and draws itself with the scroll. Where cards do not pin, it simply stands there finished. */
export function Curve() {
  const isPinned = useMediaQuery(STACK_QUERY);
  const trackRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ['start start', 'end end'] });
  const wanted = useTransform(scrollYProgress, (progress) => {
    const [from, to] = DRAWN_BETWEEN;
    return isPinned ? Math.min(Math.max((progress - from) / (to - from), 0), 1) : 1;
  });
  const drawn = useSpring(wanted, SPRING_SCROLL);
  // The line only ever runs to the right, so uncovering it from the left is the same as drawing it.
  const clipPath = useTransform(drawn, (along) => `inset(-60px ${(1 - along) * 100}% -60px -60px)`);
  const tip = useTransform(drawn, (along) => `translate(${percent(along)}, ${percent(1 - compound(along))})`);
  const tipLight = useTransform(drawn, [0, 0.04], [0, 1]);
  const redShare = useTransform(drawn, [0.55, 0.95], [0, 1]);
  const { title, text, inputs, result } = about.curve;

  return (
    <div ref={trackRef} className={isPinned ? 'curve-track' : ''}>
      <div className="curve-scene plaster">
        <motion.div aria-hidden="true" style={{ opacity: tipLight }} className="curve-wall">
          <motion.div style={{ transform: tip }} className="absolute inset-0">
            <span className="curve-pool" />
            <motion.span style={{ opacity: redShare }} className="curve-pool curve-pool-red" />
          </motion.div>
        </motion.div>
        <div className="mx-auto flex h-full w-full max-w-[1360px] flex-col">
          <h3 className="title-2"><Decode text={title} /></h3>
          <p className="mt-5 max-w-[21em] text-body text-mist"><Decode text={text} delay={260} /></p>
          <div className="relative mt-10 min-h-[220px] flex-1" data-drawn>
            <motion.svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ clipPath }} className="absolute inset-0 h-full w-full overflow-visible">
              <defs>
                <linearGradient id="curve-light" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="100" y2="0">
                  <stop offset="0.35" stopColor="var(--color-ice)" />
                  <stop offset="0.95" stopColor="var(--color-berry-lit)" />
                </linearGradient>
              </defs>
              {STROKES.map(({ width, opacity, color }) => (
                <path key={width} d={PATH} fill="none" stroke={color} strokeOpacity={opacity} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              ))}
            </motion.svg>
            <motion.div aria-hidden="true" style={{ transform: tip, opacity: tipLight }} className="absolute inset-0">
              <span className="curve-tip" />
            </motion.div>
            {inputs.map((input, index) => (
              <Mark key={input} word={input} along={INPUT_PLACES[index]} drawn={drawn} className="-translate-y-full pr-1 pb-6 text-ice" />
            ))}
            <Mark word={result} along={RESULT_PLACE} drawn={drawn} className="-translate-y-1/2 pr-8 text-chalk" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** A word beside the line. It decodes when the line gets there. */
function Mark({ word, along, drawn, className }: { word: string; along: number; drawn: MotionValue<number>; className: string }) {
  const [isReached, setIsReached] = useState(drawn.get() >= along);
  useMotionValueEvent(drawn, 'change', (value) => value >= along && setIsReached(true));
  return (
    <p style={{ left: percent(along), top: percent(1 - compound(along)) }} className={`curve-mark -translate-x-full ${className}`}>
      <Decode text={word} by={isReached} />
    </p>
  );
}
