import { useEffect } from 'react';
import { isNotchedWheel } from './wheel';

const GLIDE_QUERY = '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)';
/** Share of the remaining way covered per frame. Lower floats more. */
const GLIDE = 0.12;

/** Turns the steps of a mouse wheel into a glide. Touch, trackpads and the keyboard scroll as the browser does it. */
export function SmoothScroll() {
  useEffect(() => {
    if (!window.matchMedia(GLIDE_QUERY).matches) return;
    let isCancelled = false;
    let stop = () => {};
    import('lenis')
      .then(({ default: Lenis }) => {
        if (isCancelled) return;
        const lenis = new Lenis({
          autoRaf: true,
          lerp: GLIDE,
          virtualScroll: ({ event }) => event instanceof WheelEvent && !event.ctrlKey && isNotchedWheel(event as WheelEvent & { wheelDeltaY?: number }),
        });
        // A link, a key press or the scrollbar takes over at once, instead of fighting the glide.
        const yieldToVisitor = () => lenis.scrollTo(window.scrollY, { immediate: true, force: true });
        const events = ['pointerdown', 'keydown'] as const;
        events.forEach((name) => window.addEventListener(name, yieldToVisitor, { capture: true }));
        stop = () => {
          events.forEach((name) => window.removeEventListener(name, yieldToVisitor, { capture: true }));
          lenis.destroy();
        };
      })
      .catch((error: unknown) => console.warn('The gliding scroll could not be loaded, so the page scrolls normally', error));
    return () => {
      isCancelled = true;
      stop();
    };
  }, []);
  return null;
}
