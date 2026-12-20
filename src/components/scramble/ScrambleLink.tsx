import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import { measureCharacters } from './measure';
import { playScramble } from './player';
import { MENU_TIMING, planScramble, type Shown } from './scramble';
import { ScrambleCells } from './ScrambleCells';

interface ScrambleLinkProps {
  href: string;
  label: string;
  className?: string;
}

/** A link that decodes in place when it is pointed at or focused. Nothing beside it moves. */
export function ScrambleLink({ href, label, className }: ScrambleLinkProps) {
  const isMotionReduced = useReducedMotion() ?? false;
  const textRef = useRef<HTMLSpanElement>(null);
  const widthsRef = useRef<readonly number[]>([]);
  const stopRef = useRef<(() => void) | null>(null);
  const [shown, setShown] = useState<readonly Shown[] | null>(null);

  useEffect(
    () => () => {
      stopRef.current?.();
      stopRef.current = null;
    },
    [],
  );

  const decode = () => {
    const node = textRef.current?.firstChild;
    if (isMotionReduced || stopRef.current || !(node instanceof Text)) return;
    widthsRef.current = measureCharacters(node);
    const plan = planScramble([label], [label], MENU_TIMING, Math.random);
    stopRef.current = playScramble({
      planAt: () => plan,
      onShow: setShown,
      onEnd: () => {
        stopRef.current = null;
        setShown(null);
      },
    });
  };

  return (
    <a href={href} aria-label={label} onPointerEnter={(event) => event.pointerType === 'mouse' && decode()} onFocus={decode} className={className}>
      <span ref={textRef} aria-hidden="true" className="whitespace-pre">
        {shown ? <ScrambleCells cells={shown} widths={widthsRef.current} /> : label}
      </span>
    </a>
  );
}
