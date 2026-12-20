import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Pause, Play } from 'lucide-react';
import { motion, useReducedMotion, useSpring, useTransform, type MotionValue } from 'motion/react';
import type { Project } from '../../config/projects.config';
import { SPRING_PANEL } from '../../motion.tokens';

const MAX_TILT = 9;
const IMAGE_BASE = '/work/';
/** Pixels each layer still has to travel when its card first appears. Nearer layers travel further. */
const RISE = { screen: 50, phone: 190, logo: 120 };

interface ProjectSceneProps {
  project: Project;
  isMirrored: boolean;
  /** 0 when the card appears at the bottom of the screen, 1 when it has settled. */
  arrival: MotionValue<number>;
  isCovered: boolean;
}

/** A screen, a phone and a logo at three real depths. They land one after the other, and part as the scene tilts to the cursor. */
export function ProjectScene({ project, isMirrored, arrival, isCovered }: ProjectSceneProps) {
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
          <Film id={id} name={name} isMirrored={isMirrored} isCovered={isCovered} />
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
          className={`absolute -bottom-[9%] h-auto w-[19%] translate-z-[70px] rounded-[10px] bg-deep shadow-plate outline-1 outline-offset-[3px] outline-chalk/30 ring-[3px] ring-wall sm:rounded-2xl sm:outline-offset-[5px] sm:ring-[5px] ${isMirrored ? '-left-[3%]' : '-right-[3%]'}`}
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

/** The button sits on the side the phone leaves free. */
function Film({ id, name, isMirrored, isCovered }: { id: string; name: string; isMirrored: boolean; isCovered: boolean }) {
  const isMotionReduced = useReducedMotion() ?? false;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isWanted, setIsWanted] = useState(!isMotionReduced);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting || !isWanted || isCovered) {
          video.pause();
          return;
        }
        video.play().catch((error: unknown) => {
          // Low-power mode blocks autoplay. The poster stays up and the button still works.
          if (error instanceof DOMException && error.name === 'AbortError') return;
          setIsWanted(false);
        });
      },
      { threshold: 0.35 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, [isWanted, isCovered]);

  return (
    <div className="relative transform-3d">
      <video
        ref={videoRef}
        src={`${IMAGE_BASE}${id}.mp4`}
        poster={`${IMAGE_BASE}${id}-poster.webp`}
        width={1280}
        height={720}
        muted
        loop
        playsInline
        preload="none"
        aria-label={`Film of ${name}`}
        className="block h-auto w-full rounded-lg bg-deep shadow-plate"
      />
      <button
        type="button"
        onClick={() => setIsWanted((current) => !current)}
        aria-label={`${isWanted ? 'Pause' : 'Play'} the ${name} film`}
        className={`absolute bottom-3 flex h-11 w-11 items-center justify-center rounded-full bg-wall/80 text-chalk transition-colors hover:bg-wall ${isMirrored ? 'right-3' : 'left-3'}`}
      >
        {isWanted ? <Pause aria-hidden="true" className="h-4 w-4" /> : <Play aria-hidden="true" className="h-4 w-4" />}
      </button>
    </div>
  );
}
