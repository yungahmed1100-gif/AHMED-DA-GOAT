import { useEffect, useRef, useState, type FocusEvent } from 'react';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react';
import { siteConfig } from '../../config/site.config';
import { SPRING_SCROLL, STAGGER, enter } from '../../motion.tokens';
import { Monogram, Wordmark } from '../brand/Logo';
import { ScrambleLink } from '../scramble/ScrambleLink';
import { sinkLook } from '../work/stack';
import { FixturePanel } from './FixturePanel';
import { FIGURE_HEIGHT, FIGURE_WIDTH, figureColorSrc } from './wall/figure';
import { createLightWall, type LightWall } from './wall/lightWall';

const FIGURE_BASE = '/figure/';
const RISE = { opacity: 0, y: 18, filter: 'blur(8px)' };
const RISEN = { opacity: 1, y: 0, filter: 'blur(0px)' };

/**
 * Layers, back to front: lit wall (0), content (10). The content layer lets the pointer through
 * except on text and controls, so the bars behind it can be dragged.
 *
 * The section pins while the next one slides over it. `.hero-track` in index.css gives it the room.
 */
export function Hero() {
  const isMotionReduced = useReducedMotion() ?? false;
  const [isUnsupported, setIsUnsupported] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLFormElement>(null);
  const wallRef = useRef<LightWall | null>(null);
  const { brand, nav, cta, hero } = siteConfig;

  const { scrollY } = useScroll();
  /** Where the hero stops moving: at its top, or once its lower end shows if it is taller than the screen. */
  const pinnedFrom = () => Math.max((sectionRef.current?.offsetHeight ?? 0) - window.innerHeight, 0);
  const cover = useTransform(scrollY, (top) => (isMotionReduced ? 0 : Math.min(Math.max((top - pinnedFrom()) / window.innerHeight, 0), 1)));
  const smoothCover = useSpring(cover, SPRING_SCROLL);
  const scale = useTransform(smoothCover, (value) => sinkLook(value).scale);
  const shade = useTransform(smoothCover, (value) => sinkLook(value).shade);
  useMotionValueEvent(cover, 'change', (value) => wallRef.current?.setCovered(value >= 1));

  /** A link reached with the keyboard may already lie under the next section. */
  const bringBack = (event: FocusEvent) => {
    if (cover.get() > 0 && event.target.matches(':focus-visible')) window.scrollTo({ top: pinnedFrom() });
  };

  useEffect(() => {
    const [track, section] = [trackRef.current, sectionRef.current];
    if (!track || !section) return;
    const observer = new ResizeObserver(() => track.style.setProperty('--hero-tall', `${section.offsetHeight}px`));
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const [canvas, section, header, heading, copy, panel] = [canvasRef, sectionRef, headerRef, headingRef, copyRef, panelRef].map(
      (ref) => ref.current,
    );
    if (!(canvas instanceof HTMLCanvasElement) || !section || !header || !heading || !copy || !panel) return;
    try {
      wallRef.current = createLightWall({ canvas, section, header, heading, copy, panel }, { isMotionReduced, figureBase: FIGURE_BASE });
    } catch (error) {
      console.warn('The lit wall needs WebGL, showing the still version', error);
      setIsUnsupported(true);
    }
    return () => {
      wallRef.current?.destroy();
      wallRef.current = null;
    };
  }, [isMotionReduced]);

  return (
    <div ref={trackRef} onFocus={bringBack} className="hero-track">
      <motion.section ref={sectionRef} style={{ scale }} aria-labelledby="hero-title" className="hero isolate flex flex-col overflow-hidden bg-wall text-chalk">
        {isUnsupported ? (
          <div aria-hidden="true" className="still-wall absolute inset-0 -z-10">
            <img src={figureColorSrc(FIGURE_BASE)} alt="" width={FIGURE_WIDTH} height={FIGURE_HEIGHT} className="still-figure" />
          </div>
        ) : (
          <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full touch-pan-y" />
        )}

        <header ref={headerRef} className="pointer-events-none relative z-10 flex items-center justify-between gap-6 px-5 py-4 min-[860px]:px-10 min-[860px]:py-5">
          <a href={brand.href} aria-label={brand.name} className="pointer-events-auto flex min-h-11 items-center gap-3">
            <Monogram className="h-8 w-auto text-ice" />
            <Wordmark className="h-[22px] w-auto" />
          </a>
          <nav aria-label="Main" className="pointer-events-auto hidden gap-9 font-label text-xl text-mist min-[860px]:flex">
            {nav.map(({ label, href }) => (
              <ScrambleLink key={href} href={href} label={label} className="flex min-h-11 items-center transition-colors hover:text-chalk focus-visible:text-chalk" />
            ))}
          </nav>
          <ScrambleLink href={cta.href} label={cta.label} className="pill pill-line pointer-events-auto" />
        </header>

        <div className="pointer-events-none relative z-10 mt-auto flex flex-col gap-8 px-5 pb-8 min-[860px]:flex-row min-[860px]:items-end min-[860px]:justify-between min-[860px]:px-10 min-[860px]:pb-12">
          <div>
            <h1 ref={headingRef} id="hero-title" className="sign-heading pointer-events-auto w-fit">
              <span className="sr-only">{hero.headlines[0].join(' ')}</span>
              <span aria-hidden="true" className="sign-stage">
                {hero.headlines.map((lines, index) => (
                  <span key={lines.join(' ')} data-phrase data-shown={index === 0 ? '' : undefined} className="sign-phrase">
                    {lines.map((line) => (
                      <span key={line} className="sign-line">{line}</span>
                    ))}
                  </span>
                ))}
              </span>
            </h1>
            <motion.div ref={copyRef} initial={RISE} animate={RISEN} transition={enter(0.25)} className="hero-copy">
              <p className="pointer-events-auto mt-6 text-body text-pretty text-mist">{hero.description}</p>
              <div className="pointer-events-auto mt-6 flex w-fit flex-wrap gap-3">
                <a href={hero.primary.href} className="pill pill-solid">
                  {hero.primary.label}
                </a>
                <a href={hero.secondary.href} className="pill pill-line">
                  {hero.secondary.label}
                </a>
              </div>
            </motion.div>
          </div>
          <motion.div initial={RISE} animate={RISEN} transition={enter(0.25 + STAGGER * 4)} hidden={isUnsupported}>
            <FixturePanel
              ref={panelRef}
              onSwitch={(index, isOn) => wallRef.current?.setFixture(index, isOn)}
              hasMovingHeadline={!isMotionReduced}
              onDecode={(isOn) => wallRef.current?.setDecoding(isOn)}
              onDim={(level) => wallRef.current?.setDimmer(level)}
              onReset={() => wallRef.current?.reset()}
            />
          </motion.div>
        </div>
        <motion.div aria-hidden="true" style={{ opacity: shade }} className="pointer-events-none absolute inset-0 z-20 bg-black" />
      </motion.section>
    </div>
  );
}
