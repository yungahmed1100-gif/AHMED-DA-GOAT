import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { motion } from 'motion/react';
import { CERTIFICATE_SIZE, profile, type Certificate, type Role } from '../../config/profile.config';
import { STAGGER, enter } from '../../motion.tokens';
import { LinkIcon, linkTarget } from '../LinkIcon';

const ONCE = { once: true, margin: '0px 0px -12% 0px' } as const;
const ROW = 'grid gap-x-10 gap-y-2 border-t border-deep/20 py-8 md:grid-cols-[180px_1fr]';

/** The heading stays in view beside its content on wide screens. */
function Chapter({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-8 lg:grid-cols-[1fr_2.6fr] lg:gap-16">
      <h3 id={id} className="self-start font-sign text-[clamp(32px,3.6vw,52px)] leading-none font-bold text-berry lg:sticky lg:top-16">{title}</h3>
      <motion.div initial={{ opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }} viewport={ONCE} transition={enter()}>
        {children}
      </motion.div>
    </section>
  );
}

function RoleRow({ role: { period, title, organisation, points } }: { role: Role }) {
  return (
    <li className={ROW}>
      <p className="pt-1 text-[15px] tabular-nums">{period}</p>
      <div>
        <h4 className="font-sign text-2xl leading-tight font-bold sm:text-[28px]">{title}</h4>
        <p className="mt-1 text-[15px] text-berry">{organisation}</p>
        {points.length > 0 && (
          <ul className="mt-5 max-w-[42em] space-y-3 text-[17px] leading-relaxed text-pretty">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function CertificateCard({ certificate: { id, title, issued, verifyUrl }, index }: { certificate: Certificate; index: number }) {
  return (
    <motion.li initial={{ opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }} viewport={ONCE} transition={enter(index * STAGGER * 2)}>
      <img src={`/profile/${id}.webp`} {...CERTIFICATE_SIZE} loading="lazy" alt={`Claude Academy course completion badge for ${title}`} className="h-auto w-full rounded-lg shadow-plate" />
      <h4 className="mt-6 font-sign text-2xl leading-tight font-bold">{title}</h4>
      <p className="mt-1 text-[15px]">Claude Academy, issued {issued}</p>
      <a href={verifyUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1.5 font-medium text-berry underline underline-offset-4">
        Verify <span className="sr-only">{title}, opens in a new tab</span>
        <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
      </a>
    </motion.li>
  );
}

export function Profile() {
  const { title, name, role, location, summary, links, experience, skills, education, certificates } = profile;
  return (
    <section id="profile" aria-labelledby="profile-title" className="bg-chalk px-5 py-24 text-deep min-[860px]:px-10 min-[860px]:py-36">
      <div className="mx-auto max-w-[1360px]">
        <header>
          <h2 id="profile-title" className="font-sign text-[clamp(56px,10vw,160px)] leading-[0.92] font-bold text-berry">{title}</h2>
          <div className="mt-12 grid gap-10 lg:mt-16 lg:grid-cols-[2.6fr_1fr] lg:gap-16">
            <p className="max-w-[26em] font-sign text-[clamp(24px,2.7vw,40px)] leading-[1.25] font-bold text-pretty">{summary}</p>
            <div className="self-end">
              <p className="font-medium">{name}</p>
              <p className="mt-1 text-[15px] leading-relaxed">{role}</p>
              <p className="text-[15px] leading-relaxed">{location}</p>
              <ul className="mt-3 flex flex-wrap gap-x-6">
                {links.map(({ label, href }) => (
                  <li key={href}>
                    <a href={href} {...linkTarget(href)} className="inline-flex min-h-11 items-center gap-1 font-medium text-berry underline underline-offset-4">
                      {label}
                      {href.startsWith('http') && <span className="sr-only">, opens in a new tab</span>}
                      <LinkIcon href={href} />
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </header>

        <div className="mt-24 flex flex-col gap-24 min-[860px]:mt-32 min-[860px]:gap-32">
          <Chapter id="experience" title="Experience">
            <ol>
              {experience.map((entry) => (
                <RoleRow key={entry.title} role={entry} />
              ))}
            </ol>
          </Chapter>
          <Chapter id="skills" title="Skills">
            <dl>
              {skills.map(({ name: group, skills: list }) => (
                <div key={group} className={ROW}>
                  <dt className="text-[15px] leading-relaxed text-berry">{group}</dt>
                  <dd className="max-w-[36em] text-[17px] leading-relaxed text-pretty sm:text-xl sm:leading-relaxed">{list}</dd>
                </div>
              ))}
            </dl>
          </Chapter>
          <Chapter id="education" title="Education">
            <ol>
              {education.map(({ period, title: study, organisation }) => (
                <li key={study} className={ROW}>
                  <p className="pt-1 text-[15px]">{period}</p>
                  <div>
                    <h4 className="max-w-[24em] font-sign text-2xl leading-tight font-bold text-balance">{study}</h4>
                    <p className="mt-1 text-[15px] text-berry">{organisation}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Chapter>
          <Chapter id="certificates" title="Certificates">
            <ul className="grid gap-x-10 gap-y-14 sm:grid-cols-2">
              {certificates.map((certificate, index) => (
                <CertificateCard key={certificate.id} certificate={certificate} index={index} />
              ))}
            </ul>
          </Chapter>
        </div>
      </div>
    </section>
  );
}
