import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion, useScroll } from 'motion/react';
import { measureCharacters } from './measure';
import { REROLL_MS, holdPlan, planScramble, proseTiming, readScramble, startUpTo, type Plan, type Shown } from './scramble';

const ONCE = { once: true, margin: '0px 0px -14% 0px' } as const;

interface DecodeProps {
  text: string;
  /** What starts it: being scrolled to, the scroll itself letter by letter, or a moment the parent decides on. */
  by?: 'view' | 'scroll' | boolean;
  /** Milliseconds to wait, so that neighbours decode one after the other. */
  delay?: number;
}

/**
 * Text that decodes once, from its first letter to its last. It waits dimmed, in its final place. While it
 * runs, every letter keeps a cell of its measured width, so no line ever breaks differently. Screen readers
 * get the plain text throughout.
 */
export function Decode({ text, by = 'view', delay = 0 }: DecodeProps) {
  const isMotionReduced = useReducedMotion() ?? false;
  const ref = useRef<HTMLSpanElement>(null);
  const widthsRef = useRef<readonly number[]>([]);
  const isSeen = useInView(ref, ONCE);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.88', 'end 0.55'] });
  const [shown, setShown] = useState<readonly Shown[] | null>(null);
  const [isDone, setIsDone] = useState(false);
  const isScrolled = by === 'scroll';
  const isDue = by === true || (by !== false && isSeen);

  useEffect(() => {
    const node = ref.current?.firstChild;
    if (isMotionReduced || isDone || !isDue || !(node instanceof Text)) return;
    widthsRef.current = measureCharacters(node);
    const whole = planScramble([text], [text], proseTiming(text.length), Math.random);
    const lengths = whole.cells.map(({ start, end }) => end - start);
    let plan: Plan = isScrolled ? holdPlan(whole) : whole;
    let reached = 0;
    let frame = 0;
    let tick = -1;
    const began = performance.now() + delay;

    const step = (now: number) => {
      const time = now - began;
      const wanted = isScrolled ? Math.ceil(scrollYProgress.get() * text.length) : 0;
      if (wanted > reached) {
        reached = wanted;
        plan = startUpTo(plan, reached, time, lengths);
      }
      if (time >= plan.duration) {
        setShown(null);
        setIsDone(true);
        return;
      }
      const nextTick = Math.floor(time / REROLL_MS);
      // Between two scrolls nothing is resolving, and then there is nothing to draw.
      const isBusy = tick < 0 || plan.cells.some(({ start, end }) => time >= start && time < end + REROLL_MS * 2);
      if (nextTick !== tick && isBusy) setShown(readScramble(plan, time, Math.random));
      tick = nextTick;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      setShown(null);
    };
  }, [text, delay, isDue, isDone, isScrolled, isMotionReduced, scrollYProgress]);

  if (!shown) {
    return (
      <span ref={ref} data-decode={isDone || isMotionReduced ? 'done' : 'waiting'} className="decode">
        {text}
      </span>
    );
  }
  return (
    <span ref={ref} data-decode="running" className="decode">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {wordsOf(shown).map((word) => (
          <span key={word[0].column}>
            <span className="whitespace-nowrap">
              {word.filter(({ to }) => to.trim()).map(({ column, char, state }) => (
                <span key={column} data-state={state} style={{ width: widthsRef.current[column] }} className="scramble-cell">
                  {char}
                </span>
              ))}
            </span>{' '}
          </span>
        ))}
      </span>
    </span>
  );
}

/** Splits after every space, so that lines can only break where the plain text can. */
function wordsOf(shown: readonly Shown[]): Shown[][] {
  return shown.reduce<Shown[][]>((words, cell, index) => {
    const isNewWord = index === 0 || !shown[index - 1].to.trim();
    return isNewWord ? [...words, [cell]] : [...words.slice(0, -1), [...words[words.length - 1], cell]];
  }, []);
}
