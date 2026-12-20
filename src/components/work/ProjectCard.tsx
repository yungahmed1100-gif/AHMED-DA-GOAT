import { useRef, useState, type FocusEvent } from 'react';
import { motion, useInView, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react';
import type { Project } from '../../config/projects.config';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { SPRING_SCROLL } from '../../motion.tokens';
import { LightBars } from './LightBars';
import { ProjectScene } from './ProjectScene';
import { VisitLink } from './VisitLink';
import { HIDDEN_AT, PHONE_QUERY, coverAt, holdFor, itemHeight, sinkLook } from './stack';

/** Share of the card that has to show before its bars switch on. */
const SETTLED_SHARE = 0.85;
const LOOSE_SHARE = 0.3;
/** Pixels the copy still has to rise when its card first appears. */
const COPY_RISE = 70;
/** Films and the light on the plaster exist only while their card is at most this far from the screen. */
const NEAR = '60% 0px';

interface ProjectCardProps {
  project: Project;
  index: number;
  isLast: boolean;
  /** False on low screens and with reduced motion: the cards then simply follow each other. */
  isStacked: boolean;
}

export function ProjectCard({ project, index, isLast, isStacked }: ProjectCardProps) {
  const isMirrored = index % 2 === 1;
  const itemRef = useRef<HTMLLIElement>(null);
  const cardRef = useRef<HTMLElement>(null);
  const hold = holdFor(useMediaQuery(PHONE_QUERY));
  const [isCovered, setIsCovered] = useState(false);
  const isNear = useInView(itemRef, { margin: NEAR });
  const isSettled = useInView(cardRef, { once: true, amount: isStacked ? SETTLED_SHARE : LOOSE_SHARE });

  const { scrollYProgress: entering } = useScroll({ target: itemRef, offset: ['start end', 'start start'] });
  const { scrollYProgress: leaving } = useScroll({ target: itemRef, offset: ['start start', 'end start'] });
  const cover = useTransform(leaving, (progress) => (isStacked ? coverAt(progress, isLast, hold) : 0));
  const smoothCover = useSpring(cover, SPRING_SCROLL);
  const arrival = useSpring(useTransform(entering, (progress) => (isStacked ? progress : 1)), SPRING_SCROLL);
  const scale = useTransform(smoothCover, (value) => sinkLook(value).scale);
  const shade = useTransform(smoothCover, (value) => sinkLook(value).shade);
  const power = useTransform(smoothCover, (value) => sinkLook(value).light);
  const copyRise = useTransform(arrival, (value) => (1 - value) * COPY_RISE);

  useMotionValueEvent(cover, 'change', (value) => setIsCovered(value > HIDDEN_AT));

  /** A link reached with the keyboard may sit on a card that is covered or still on its way. */
  const bringBack = (event: FocusEvent<HTMLLIElement>) => {
    if (!isStacked || !event.target.matches(':focus-visible')) return;
    if (cover.get() > 0 || entering.get() < 1) itemRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <li ref={itemRef} id={project.id} onFocus={bringBack} data-near={isNear || undefined} style={isStacked && !isLast ? { height: `${itemHeight(hold) * 100}lvh` } : undefined} className={isStacked ? `stack-item ${isLast ? 'stack-item-last' : ''}` : 'relative'}>
      <motion.article ref={cardRef} style={{ scale }} className={`project-card isolate overflow-hidden bg-wall text-chalk ${isStacked ? 'stack-card' : 'py-16 low:py-12'} ${isStacked || index === 0 ? 'rounded-t-(--sheet-radius)' : ''}`}>
        <div className={`project-inner mx-auto grid max-w-[1440px] content-center items-center gap-x-16 px-5 low:gap-x-10 low:px-12 min-[600px]:px-10 lg:gap-y-24 ${isStacked ? 'h-svh' : ''} ${isMirrored ? 'low:grid-cols-[1fr_1.25fr] lg:grid-cols-[1fr_2fr]' : 'low:grid-cols-[1.25fr_1fr] lg:grid-cols-[2fr_1fr]'}`}>
          <div className={`project-stage relative ${isMirrored ? 'low:order-2 lg:order-2' : ''}`}>
            <LightBars isOn={isSettled} power={power} />
            <ProjectScene project={project} isMirrored={isMirrored} arrival={arrival} isNear={isNear} isCovered={isCovered} />
          </div>
          <motion.div style={{ y: copyRise }} className="project-copy relative">
            <p className="text-note text-mist">{project.kind}</p>
            <h3 className="mt-2 font-sign text-[clamp(52px,16.5vw,104px)] low:text-[52px] lg:text-[clamp(52px,6.2vw,104px)] leading-[0.92] text-ice">{project.name}</h3>
            <p className="mt-4 max-w-[23em] text-body text-pretty min-[600px]:text-lead low:text-note lg:mt-5 lg:text-body">{project.description}</p>
            <VisitLink project={project} className="mt-2 text-ice lg:mt-4" />
          </motion.div>
        </div>
        <motion.div aria-hidden="true" style={{ opacity: shade }} className="pointer-events-none absolute inset-0 bg-black" />
      </motion.article>
    </li>
  );
}
