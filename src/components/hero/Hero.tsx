import { useEffect, useRef, useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import { motion, useReducedMotion } from 'motion/react';
import { siteConfig } from '../../config/site.config';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { STAGGER, enter } from '../../motion.tokens';
import { Monogram, Wordmark } from '../brand/Logo';
import { ScrambleLink } from '../scramble/ScrambleLink';
import { FixturePanel } from './FixturePanel';
import { useHeroCover } from './useHeroCover';
import { FIGURE_HEIGHT, FIGURE_WIDTH, stillFigureSrc } from './wall/figure';
import { CURSOR_QUERY, createLightWall, type LightWall } from './wall/lightWall';

const FIGURE_BASE = '/figure/';
const RISE = { opacity: 0, y: 18, filter: 'blur(8px)' };
const RISEN = { opacity: 1, y: 0, filter: 'blur(0px)' };
/** Without movement: a moved box would hold on to the sheet, which belongs to the lower edge of the hero. */
const FADED = { opacity: 0 };
const SHOWN = { opacity: 1 };

/**
 * Layers, back to front: lit wall (0), content (10). The content layer lets the pointer through
 * except on text and controls, so the bars behind it can be dragged.
 */
export function Hero() {
  const isMotionReduced = useReducedMotion() ?? false;
  const hasCursor = useMediaQuery(CURSOR_QUERY);
  const [isUnsupported, setIsUnsupported] = useState(false);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLFormElement>(null);
  const lightsRef = useRef<HTMLButtonElement>(null);
  const wallRef = useRef<LightWall | null>(null);
  const { brand, nav, cta, hero } = siteConfig;

  const { scale, shade, bringBack } = useHeroCover({ trackRef, sectionRef, isMotionReduced, onCovered: (isCovered) => wallRef.current?.setCovered(isCovered) });

  const closePanel = () => {
    setIsPanelOpen(false);
    lightsRef.current?.focus({ preventScroll: true });
  };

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
      <motion.section ref={sectionRef} style={{ scale }} aria-labelledby="hero-title" className="hero isolate">
        {isUnsupported ? (
          <div aria-hidden="true" className="still-wall absolute inset-0 -z-10">
            <img src={stillFigureSrc(FIGURE_BASE)} alt="" width={FIGURE_WIDTH} height={FIGURE_HEIGHT} className="still-figure" />
          </div>
        ) : (
          <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full touch-pan-y" />
        )}

        <header ref={headerRef} className="hero-edge pointer-events-none relative z-10 flex items-center justify-between gap-6 pt-[max(1rem,env(safe-area-inset-top))] pb-4 low:pt-2 low:pb-0 desk:py-5">
          <a href={brand.href} aria-label={brand.name} className="pointer-events-auto flex min-h-11 items-center gap-3">
            <Monogram className="h-8 w-auto text-ice" />
            <Wordmark className="h-[22px] w-auto" />
          </a>
          <nav aria-label="Main" className="pointer-events-auto hidden gap-9 font-label text-xl text-mist desk:flex">
            {nav.map(({ label, href }) => (
              <ScrambleLink key={href} href={href} label={label} className="flex min-h-11 min-w-11 items-center justify-center transition-colors hover:text-chalk focus-visible:text-chalk" />
            ))}
          </nav>
          <div className="pointer-events-auto hidden desk:block">
            <ScrambleLink href={cta.href} label={cta.label} className="pill pill-line" />
          </div>
        </header>

        <div className="hero-edge pointer-events-none relative z-10 flex flex-1 flex-col pb-[max(1.5rem,env(safe-area-inset-bottom))] low:pb-4 desk:mt-auto desk:flex-none desk:flex-row desk:items-end desk:justify-between desk:gap-8 desk:pb-12">
          <div className="flex flex-1 flex-col desk:block desk:flex-none">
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
            <motion.div ref={copyRef} initial={RISE} animate={RISEN} transition={enter(0.25)} className="hero-copy mt-auto desk:mt-0">
              <p className="pointer-events-auto text-note text-pretty text-mist min-[375px]:text-body low:text-note desk:mt-6">{hero.description}</p>
              <div className="pointer-events-auto mt-5 flex w-fit flex-wrap gap-2 min-[360px]:gap-2.5 low:mt-3 desk:mt-6 desk:gap-3">
                <a href={hero.primary.href} className="pill pill-solid max-[359px]:!px-4">
                  {hero.primary.label}
                </a>
                <a href={hero.secondary.href} className="pill pill-line max-[359px]:!px-4">
                  {hero.secondary.label}
                </a>
                <div className="desk:hidden" hidden={isUnsupported}>
                  <button
                    ref={lightsRef}
                    type="button"
                    aria-label="Lights"
                    aria-expanded={isPanelOpen}
                    aria-controls="lighting"
                    onClick={() => setIsPanelOpen((current) => !current)}
                    className="pill pill-line w-12 justify-center !px-0"
                  >
                    <SlidersHorizontal aria-hidden="true" className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
          <motion.div initial={FADED} animate={SHOWN} transition={enter(0.25 + STAGGER * 4)} hidden={isUnsupported}>
            <FixturePanel
              ref={panelRef}
              isOpen={isPanelOpen}
              onClose={closePanel}
              onSwitch={(index, isOn) => wallRef.current?.setFixture(index, isOn)}
              moving={isMotionReduced ? null : hasCursor ? 'Headline' : 'Movement'}
              onMove={(isOn) => wallRef.current?.setMoving(isOn)}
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
