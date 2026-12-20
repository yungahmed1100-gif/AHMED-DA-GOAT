import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { IMAGE_BASE } from './assets';

/** Phones get a smaller file. The query is read once, because a film that is playing should not start over. */
const SMALL_SCREEN = '(max-width: 859px), (max-height: 499px)';

interface FilmProps {
  id: string;
  name: string;
  isMirrored: boolean;
  isNear: boolean;
  isCovered: boolean;
}

/**
 * A film of a website. The player itself exists only near the screen, because it holds on to a decoder and
 * Chrome fits the frame rate of the page to it. The poster always lies under it. The button sits on the side the phone leaves free.
 */
export function Film({ id, name, isMirrored, isNear, isCovered }: FilmProps) {
  const isMotionReduced = useReducedMotion() ?? false;
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isWanted, setIsWanted] = useState(!isMotionReduced);
  const [suffix] = useState(() => (window.matchMedia(SMALL_SCREEN).matches ? '-small' : ''));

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
  }, [isWanted, isNear, isCovered]);

  return (
    <div className="relative transform-3d">
      <img src={`${IMAGE_BASE}${id}-poster.webp`} width={1280} height={720} loading="lazy" alt={`${name} on a desktop screen`} className="block h-auto w-full rounded-lg bg-deep shadow-plate" />
      {isNear && (
        <video
          ref={videoRef}
          src={`${IMAGE_BASE}${id}${suffix}.mp4`}
          poster={`${IMAGE_BASE}${id}-poster.webp`}
          width={1280}
          height={720}
          muted
          loop
          playsInline
          preload="none"
          aria-label={`Film of ${name}`}
          className="absolute inset-0 h-full w-full rounded-lg"
        />
      )}
      <button
        type="button"
        onClick={() => setIsWanted((current) => !current)}
        aria-label={`${isWanted ? 'Pause' : 'Play'} the ${name} film`}
        className={`group absolute bottom-0 flex h-12 w-12 items-center justify-center text-chalk lg:bottom-2 ${isMirrored ? 'left-0 low:right-0 low:left-auto lg:right-2 lg:left-auto' : 'left-0 lg:left-2'}`}
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-wall/80 transition-colors group-hover:bg-wall lg:h-11 lg:w-11">
          {isWanted ? <Pause aria-hidden="true" className="h-3.5 w-3.5 lg:h-4 lg:w-4" /> : <Play aria-hidden="true" className="h-3.5 w-3.5 lg:h-4 lg:w-4" />}
        </span>
      </button>
    </div>
  );
}
