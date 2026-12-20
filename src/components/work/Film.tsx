import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { IMAGE_BASE } from './assets';

/** The button sits on the side the phone leaves free. */
export function Film({ id, name, isMirrored, isCovered }: { id: string; name: string; isMirrored: boolean; isCovered: boolean }) {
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
