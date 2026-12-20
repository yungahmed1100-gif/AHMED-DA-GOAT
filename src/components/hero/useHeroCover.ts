import { useEffect, type FocusEvent, type RefObject } from 'react';
import { useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react';
import { SPRING_SCROLL } from '../../motion.tokens';
import { sinkLook } from '../work/stack';

interface Options {
  trackRef: RefObject<HTMLElement | null>;
  sectionRef: RefObject<HTMLElement | null>;
  isMotionReduced: boolean;
  onCovered: (isCovered: boolean) => void;
}

/** Pins the hero while the next section slides over it. `.hero-track` in hero.css gives it the room. */
export function useHeroCover({ trackRef, sectionRef, isMotionReduced, onCovered }: Options) {
  const { scrollY } = useScroll();
  /** Where the hero stops moving: at its top, or once its lower end shows if it is taller than the screen. */
  const pinnedFrom = () => Math.max((sectionRef.current?.offsetHeight ?? 0) - window.innerHeight, 0);
  const cover = useTransform(scrollY, (top) => (isMotionReduced ? 0 : Math.min(Math.max((top - pinnedFrom()) / window.innerHeight, 0), 1)));
  const smoothCover = useSpring(cover, SPRING_SCROLL);
  const scale = useTransform(smoothCover, (value) => sinkLook(value).scale);
  const shade = useTransform(smoothCover, (value) => sinkLook(value).shade);
  useMotionValueEvent(cover, 'change', (value) => onCovered(value >= 1));

  useEffect(() => {
    const [track, section] = [trackRef.current, sectionRef.current];
    if (!track || !section) return;
    const observer = new ResizeObserver(() => track.style.setProperty('--hero-tall', `${section.offsetHeight}px`));
    observer.observe(section);
    return () => observer.disconnect();
  }, [trackRef, sectionRef]);

  /** A link reached with the keyboard may already lie under the next section. */
  const bringBack = (event: FocusEvent) => {
    if (cover.get() > 0 && event.target.matches(':focus-visible')) window.scrollTo({ top: pinnedFrom() });
  };

  return { scale, shade, bringBack };
}
