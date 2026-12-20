import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { measureCharacters } from './measure';
import { MENU_TIMING, REROLL_MS, planScramble, readScramble, type Shown } from './scramble';

interface ScrambleLinkProps {
  href: string;
  label: string;
  className?: string;
}

/**
 * A link that decodes in place when it is pointed at or focused. Each character keeps a cell of its own
 * measured width while it scrambles, so nothing beside the link moves.
 */
export function ScrambleLink({ href, label, className }: ScrambleLinkProps) {
  const isMotionReduced = useReducedMotion() ?? false;
  const textRef = useRef<HTMLSpanElement>(null);
  const widthsRef = useRef<readonly number[]>([]);
  const frameRef = useRef(0);
  const [shown, setShown] = useState<readonly Shown[] | null>(null);

  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    },
    [],
  );

  const decode = () => {
    const node = textRef.current?.firstChild;
    if (isMotionReduced || frameRef.current || !(node instanceof Text)) return;
    widthsRef.current = measureCharacters(node);
    const plan = planScramble([label], [label], MENU_TIMING, Math.random);
    const began = performance.now();
    let tick = -1;
    const step = (now: number) => {
      const time = Math.max(now - began, 0);
      if (time >= plan.duration) {
        frameRef.current = 0;
        setShown(null);
        return;
      }
      const nextTick = Math.floor(time / REROLL_MS);
      if (nextTick !== tick) setShown(readScramble(plan, time, Math.random));
      tick = nextTick;
      frameRef.current = requestAnimationFrame(step);
    };
    frameRef.current = requestAnimationFrame(step);
  };

  return (
    <a href={href} aria-label={label} onPointerEnter={(event) => event.pointerType === 'mouse' && decode()} onFocus={decode} className={className}>
      <span ref={textRef} aria-hidden="true" className="whitespace-pre">
        {shown
          ? shown.map(({ column, char, state }) => (
              <span key={column} data-state={state} style={{ width: widthsRef.current[column] }} className="scramble-cell">
                {char}
              </span>
            ))
          : label}
      </span>
    </a>
  );
}
