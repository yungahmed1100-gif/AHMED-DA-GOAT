import { profile } from '../../config/profile.config';
import { LinkIcon, linkTarget } from '../LinkIcon';
import { Reveal, RevealTitle } from '../Reveal';
import { Certificates } from './Certificates';
import { Commitments } from './Commitments';
import { Education } from './Education';
import { Experience } from './Experience';
import { Proofs } from './Proofs';
import { Skills } from './Skills';

export function Profile() {
  const { title, name, role, location, summary, ambition, links } = profile;
  return (
    <section id="profile" aria-labelledby="profile-title" className="sheet sheet-lap bg-chalk px-5 pt-24 pb-32 text-deep min-[860px]:px-10 min-[860px]:pt-36 min-[860px]:pb-44">
      <div className="mx-auto max-w-[1360px]">
        <header>
          <RevealTitle id="profile-title" className="title-1 text-berry">{title}</RevealTitle>
          <div className="mt-12 grid gap-10 lg:mt-16 lg:grid-cols-[2.6fr_1fr] lg:gap-16">
            <div>
              <Reveal as="p" index={1} className="max-w-[21em] font-label text-[clamp(34px,4.3vw,68px)] leading-[1.04] text-pretty">{summary}</Reveal>
              <Reveal as="p" index={2} className="mt-8 max-w-[22em] text-lead text-pretty">{ambition}</Reveal>
            </div>
            <Reveal index={2} className="self-end">
              <p>{name}</p>
              <p className="mt-1 text-note">{role}</p>
              <p className="text-note">{location}</p>
              <ul className="mt-3 flex flex-wrap gap-x-6">
                {links.map(({ label, href }) => (
                  <li key={href}>
                    <a href={href} {...linkTarget(href)} className="link text-berry">
                      {label}
                      {href.startsWith('http') && <span className="sr-only">, opens in a new tab</span>}
                      <LinkIcon href={href} />
                    </a>
                  </li>
                ))}
              </ul>
            </Reveal>
          </div>
        </header>

        <div className="mt-24 flex flex-col gap-24 min-[860px]:mt-32 min-[860px]:gap-32">
          <Commitments />
          <Proofs />
          <Experience />
          <Skills />
          <Education />
          <Certificates />
        </div>
      </div>
    </section>
  );
}
