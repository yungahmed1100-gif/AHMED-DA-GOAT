import { useEffect, useRef, useState } from 'react';
import { MotionConfig, motion, useReducedMotion } from 'motion/react';
import { siteConfig } from '../../config/site.config';
import { STAGGER, enter } from '../../motion.tokens';
import { FixturePanel } from './FixturePanel';
import { FIGURE_HEIGHT, FIGURE_WIDTH, figureColorSrc } from './wall/figure';
import { createLightWall, type LightWall } from './wall/lightWall';

const FIGURE_BASE = '/figure/';
const RISE = { opacity: 0, y: 18, filter: 'blur(8px)' };
const RISEN = { opacity: 1, y: 0, filter: 'blur(0px)' };

/**
 * Layers, back to front: lit wall (0), content (10). The content layer lets the pointer through
 * except on text and controls, so the bars behind it can be dragged.
 */
export function Hero() {
  const isMotionReduced = useReducedMotion() ?? false;
  const [isUnsupported, setIsUnsupported] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLFormElement>(null);
  const wallRef = useRef<LightWall | null>(null);
  const { brand, nav, cta, hero } = siteConfig;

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
    <MotionConfig reducedMotion="user">
      <section ref={sectionRef} aria-labelledby="hero-title" className="hero relative isolate flex flex-col overflow-hidden bg-wall text-chalk">
        {isUnsupported ? (
          <div aria-hidden="true" className="still-wall absolute inset-0 -z-10">
            <img src={figureColorSrc(FIGURE_BASE)} alt="" width={FIGURE_WIDTH} height={FIGURE_HEIGHT} className="still-figure" />
          </div>
        ) : (
          <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full touch-pan-y" />
        )}

        <header ref={headerRef} className="pointer-events-none relative z-10 flex items-center justify-between gap-6 px-5 py-4 min-[860px]:px-10 min-[860px]:py-5">
          <a href={brand.href} className="pointer-events-auto flex min-h-11 items-center gap-2.5 font-sign text-xl">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6">
              <path d="M3 5h18" stroke="var(--color-chalk)" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M5 8h14l3 13H2z" fill="var(--color-ice)" opacity="0.35" />
            </svg>
            {brand.name}
          </a>
          <nav aria-label="Main" className="pointer-events-auto hidden gap-8 text-[15px] text-mist min-[860px]:flex">
            {nav.map(({ label, href }) => (
              <a key={href} href={href} className="flex min-h-11 items-center transition-colors hover:text-chalk">
                {label}
              </a>
            ))}
          </nav>
          <a href={cta.href} className="pointer-events-auto flex min-h-11 items-center rounded-full px-5 text-[15px] ring-1 ring-chalk/35 transition-colors hover:bg-chalk hover:text-wall">
            {cta.label}
          </a>
        </header>

        <div className="pointer-events-none relative z-10 mt-auto flex flex-col gap-8 px-5 pb-8 min-[860px]:flex-row min-[860px]:items-end min-[860px]:justify-between min-[860px]:px-10 min-[860px]:pb-12">
          <div>
            <h1 ref={headingRef} id="hero-title" className="sign-heading pointer-events-auto w-fit">
              {hero.headline}
            </h1>
            <motion.div ref={copyRef} initial={RISE} animate={RISEN} transition={enter(0.25)} className="hero-copy">
              <p className="pointer-events-auto mt-6 text-[17px] leading-relaxed text-pretty text-mist">{hero.description}</p>
              <div className="pointer-events-auto mt-6 flex w-fit flex-wrap gap-3">
                <a href={hero.primary.href} className="flex min-h-12 items-center rounded-full bg-ice px-6 font-medium text-wall transition-colors hover:bg-chalk">
                  {hero.primary.label}
                </a>
                <a href={hero.secondary.href} className="flex min-h-12 items-center rounded-full px-6 font-medium ring-1 ring-chalk/35 transition-colors hover:bg-chalk/10">
                  {hero.secondary.label}
                </a>
              </div>
            </motion.div>
          </div>
          <motion.div initial={RISE} animate={RISEN} transition={enter(0.25 + STAGGER * 4)} hidden={isUnsupported}>
            <FixturePanel
              ref={panelRef}
              onSwitch={(index, isOn) => wallRef.current?.setFixture(index, isOn)}
              onDim={(level) => wallRef.current?.setDimmer(level)}
              onReset={() => wallRef.current?.reset()}
            />
          </motion.div>
        </div>
      </section>
    </MotionConfig>
  );
}
