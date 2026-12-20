import { motion } from 'motion/react';
import { about } from '../../config/about.config';
import { enter } from '../../motion.tokens';
import { Decode } from '../scramble/Decode';
import { Curve } from './Curve';

const ONCE = { once: true, margin: '0px 0px -12% 0px' } as const;
const CHAPTER = 'measure grid gap-6 lg:gap-10 lg:grid-cols-[1fr_2fr] lg:gap-16';
const CHAPTER_TITLE = 'self-start font-sign text-[clamp(44px,5.4vw,84px)] leading-[0.92] text-ice lg:sticky lg:top-16';
/** Milliseconds the text under a title waits for it. */
const AFTER_TITLE = 260;
const BETWEEN_FIGURES = 180;

/** A hairline that is drawn like the curve: it runs in from the left, already lit. */
function LitRule() {
  return <motion.span aria-hidden="true" initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={ONCE} transition={enter()} className="lit-rule" />;
}

/** Everything written here decodes once, from the first word to the last, as the visitor gets to it. */
export function About() {
  const { title, statement, method, proof, next } = about;
  return (
    <section id="about" aria-labelledby="about-title" className="sheet sheet-lap bg-wall text-chalk">
      <div className="sheet-pad !pb-12 desk:!pb-32">
        <div className="measure">
          <h2 id="about-title" className="title-1 text-ice"><Decode text={title} /></h2>
          <p className="mt-8 max-w-[19em] font-label text-[clamp(38px,5.6vw,88px)] leading-[1.04] min-[860px]:mt-16"><Decode text={statement} by="scroll" /></p>
        </div>
      </div>

      <Curve />

      <div className="sheet-pad space-y-20 !pt-12 desk:space-y-40 desk:!pt-16 desk:!pb-48">
        <div className={CHAPTER}>
          <h3 className={CHAPTER_TITLE}><Decode text={method.title} /></h3>
          <ol>
            {method.steps.map(({ title: step, text }, index) => (
              <li key={step} className="relative grid gap-x-8 gap-y-2 py-7 sm:grid-cols-[56px_1fr] min-[860px]:py-12">
                <LitRule />
                <span aria-hidden="true" className="font-label text-3xl leading-none text-berry-lit sm:text-5xl">{index + 1}</span>
                <div>
                  <h4 className="font-label text-4xl leading-none sm:text-5xl"><Decode text={step} /></h4>
                  <p className="mt-4 max-w-[23em] text-body text-mist"><Decode text={text} delay={AFTER_TITLE} /></p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <div className={CHAPTER}>
          <h3 className={CHAPTER_TITLE}><Decode text={proof.title} /></h3>
          <div>
            <p className="max-w-[26em] font-label text-[clamp(26px,2.9vw,42px)] leading-[1.14]"><Decode text={proof.text} /></p>
            <div className="mt-10 grid gap-x-10 gap-y-7 sm:mt-16 sm:grid-cols-3">
              {proof.figures.map(({ value, text }, index) => (
                <div key={value} data-figure className="grid grid-cols-[8.5rem_1fr] items-center gap-x-4 sm:block">
                  <p className="font-sign text-[clamp(72px,8.4vw,132px)] leading-[0.92]"><Decode text={value} delay={index * BETWEEN_FIGURES} /></p>
                  <p className="max-w-[16em] text-note text-mist sm:mt-3 sm:text-body"><Decode text={text} delay={index * BETWEEN_FIGURES + AFTER_TITLE} /></p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="measure relative pt-12 min-[860px]:pt-20">
          <LitRule />
          <h3 className="max-w-[14em] font-sign text-[clamp(60px,9.5vw,152px)] leading-[0.92]"><Decode text={next.title} /></h3>
          <p className="mt-6 max-w-[23em] text-lead text-mist"><Decode text={next.text} delay={AFTER_TITLE} /></p>
          <a href={next.link.href} className="pill pill-solid mt-8">{next.link.label}</a>
        </div>
      </div>
    </section>
  );
}
