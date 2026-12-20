import { MotionConfig } from 'motion/react';
import { Hero } from './components/hero/Hero';
import { Profile } from './components/profile/Profile';
import { Contact, FeaturedWork, MoreWork } from './components/work/Work';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <a href="#work" className="fixed top-3 left-3 z-40 -translate-y-24 rounded-full bg-ice px-5 py-3 text-wall focus:translate-y-0">
        Skip to the work
      </a>
      <main id="top">
        <Hero />
        <FeaturedWork />
        <MoreWork />
        <Profile />
      </main>
      <Contact />
    </MotionConfig>
  );
}
