import { useRef, useState, type FocusEvent } from 'react';
import { motion, useInView, useMotionValueEvent, useScroll, useSpring, useTransform } from 'motion/react';
import type { Project } from '../../config/projects.config';
import { SPRING_SCROLL } from '../../motion.tokens';
import { LightBars } from './LightBars';
import { ProjectScene } from './ProjectScene';
import { VisitLink } from './VisitLink';
import { HIDDEN_AT, coverAt, sinkLook } from './stack';

/** Share of the card that has to show before its bars switch on. */
const SETTLED_SHARE = 0.85;
const LOOSE_SHARE = 0.3;
/** Pixels the copy still has to rise when its card first appears. */
const COPY_RISE = 70;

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
  const [isCovered, setIsCovered] = useState(false);
  const isSettled = useInView(cardRef, { once: true, amount: isStacked ? SETTLED_SHARE : LOOSE_SHARE });

  const { scrollYProgress: entering } = useScroll({ target: itemRef, offset: ['start end', 'start start'] });
  const { scrollYProgress: leaving } = useScroll({ target: itemRef, offset: ['start start', 'end start'] });
  const cover = useTransform(leaving, (progress) => (isStacked ? coverAt(progress, isLast) : 0));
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
    <li ref={itemRef} id={project.id} onFocus={bringBack} className={isStacked ? `stack-item ${isLast ? 'stack-item-last' : ''}` : 'relative'}>
      <motion.article ref={cardRef} style={{ scale }} className={`project-card isolate overflow-hidden bg-wall text-chalk ${isStacked ? 'stack-card' : 'py-16'} ${isStacked && index > 0 ? 'rounded-t-[28px] min-[860px]:rounded-t-[40px]' : ''}`}>
        <div className={`project-inner mx-auto grid max-w-[1440px] content-center items-center gap-x-16 gap-y-10 px-5 min-[600px]:gap-y-24 min-[600px]:px-10 ${isStacked ? 'h-svh' : ''} ${isMirrored ? 'lg:grid-cols-[1fr_2fr]' : 'lg:grid-cols-[2fr_1fr]'}`}>
          <div className={`project-stage relative ${isMirrored ? 'lg:order-2' : ''}`}>
            <LightBars isOn={isSettled} power={power} />
            <ProjectScene project={project} isMirrored={isMirrored} arrival={arrival} isCovered={isCovered} />
          </div>
          <motion.div style={{ y: copyRise }} className="project-copy">
            <p className="text-[15px] text-mist">{project.kind}</p>
            <h3 className="mt-2 font-sign text-[clamp(34px,4.2vw,64px)] leading-none font-bold text-ice">{project.name}</h3>
            <p className="mt-4 max-w-[34em] text-base leading-relaxed text-pretty lg:mt-5 lg:text-[17px]">{project.description}</p>
            <VisitLink project={project} className="mt-2 text-ice lg:mt-4" />
          </motion.div>
        </div>
        <motion.div aria-hidden="true" style={{ opacity: shade }} className="pointer-events-none absolute inset-0 bg-black" />
      </motion.article>
    </li>
  );
}
