import { MotionConfig } from 'motion/react';
import { About } from './components/about/About';
import { Contact } from './components/Contact';
import { Hero } from './components/hero/Hero';
import { MobileMenu } from './components/MobileMenu';
import { SmoothScroll } from './components/SmoothScroll';
import { Profile } from './components/profile/Profile';
import { FeaturedWork } from './components/work/FeaturedWork';
import { MoreWork } from './components/work/MoreWork';

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <SmoothScroll />
      <a href="#work" className="fixed top-3 left-3 z-40 -translate-y-24 rounded-full bg-ice px-5 py-3 text-wall focus:translate-y-0">
        Skip to the work
      </a>
      <MobileMenu />
      <main id="top">
        <Hero />
        <FeaturedWork />
        <MoreWork />
        <About />
        <Profile />
      </main>
      <Contact />
    </MotionConfig>
  );
}
