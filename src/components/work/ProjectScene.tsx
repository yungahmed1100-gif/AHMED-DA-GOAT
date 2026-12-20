import type { PointerEvent } from 'react';
import { motion, useReducedMotion, useSpring, useTransform, type MotionValue } from 'motion/react';
import type { Project } from '../../config/projects.config';
import { SPRING_PANEL } from '../../motion.tokens';
import { Film } from './Film';
import { IMAGE_BASE } from './assets';

const MAX_TILT = 9;
/** Pixels each layer still has to travel when its card first appears. Nearer layers travel further. */
const RISE = { screen: 50, phone: 190, logo: 120 };

interface ProjectSceneProps {
  project: Project;
  isMirrored: boolean;
  /** 0 when the card appears at the bottom of the screen, 1 when it has settled. */
  arrival: MotionValue<number>;
  /** On or close to the screen. */
  isNear: boolean;
  isCovered: boolean;
}

/** A screen, a phone and a logo at three real depths. They land one after the other, and part as the scene tilts to the cursor. */
export function ProjectScene({ project, isMirrored, arrival, isNear, isCovered }: ProjectSceneProps) {
  const isMotionReduced = useReducedMotion() ?? false;
  const x = useSpring(0, SPRING_PANEL);
  const y = useSpring(0, SPRING_PANEL);
  const rotateY = useTransform(x, (value) => value * MAX_TILT + (isMirrored ? 7 : -7));
  const rotateX = useTransform(y, (value) => -value * MAX_TILT + 2);
  const screenRise = useTransform(arrival, (value) => (1 - value) * RISE.screen);
  const phoneRise = useTransform(arrival, (value) => (1 - value) * RISE.phone);
  const logoRise = useTransform(arrival, (value) => (1 - value) * RISE.logo);
  const { id, name, logo, film } = project;

  const tilt = (event: PointerEvent<HTMLDivElement>) => {
    if (isMotionReduced || event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    x.set(((event.clientX - box.left) / box.width) * 2 - 1);
    y.set(((event.clientY - box.top) / box.height) * 2 - 1);
  };
  const rest = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <div onPointerMove={tilt} onPointerLeave={rest} className="project-scene">
      <motion.div style={{ rotateX, rotateY, y: screenRise }} className="relative transform-3d">
        {film ? (
          <Film id={id} name={name} isMirrored={isMirrored} isNear={isNear} isCovered={isCovered} />
        ) : (
          <img
            src={`${IMAGE_BASE}${id}.webp`}
            srcSet={`${IMAGE_BASE}${id}-720.webp 720w, ${IMAGE_BASE}${id}.webp 1440w`}
            sizes="(min-width: 1024px) 58vw, 92vw"
            width={1440}
            height={900}
            loading="lazy"
            alt={`${name} home page on a desktop screen`}
            className="block h-auto w-full rounded-lg bg-deep shadow-plate"
          />
        )}
        <motion.img
          style={{ y: phoneRise }}
          src={`${IMAGE_BASE}${id}-phone.webp`}
          width={440}
          height={952}
          loading="lazy"
          alt={`${name} on a phone`}
          className={`scene-phone absolute h-auto translate-z-[70px] rounded-[10px] bg-deep shadow-plate outline-1 outline-offset-[3px] outline-chalk/30 ring-[3px] ring-wall sm:rounded-2xl sm:outline-offset-[5px] sm:ring-[5px] ${isMirrored ? 'low:-left-[3%] lg:-left-[3%]' : 'low:-right-[3%] lg:-right-[3%]'}`}
        />
        {logo && (
          <motion.span style={{ y: logoRise }} className={`absolute -top-[5%] flex h-[17%] translate-z-[110px] items-center rounded-lg p-[1.6%] shadow-plate ${logo.needsPlate ? 'bg-chalk' : 'bg-wall ring-1 ring-chalk/20'} ${isMirrored ? 'right-[4%]' : 'left-[4%]'}`}>
            <img src={`${IMAGE_BASE}${id}-logo.webp`} width={logo.width} height={logo.height} loading="lazy" alt="" className="h-full w-auto" />
          </motion.span>
        )}
      </motion.div>
    </div>
  );
}
