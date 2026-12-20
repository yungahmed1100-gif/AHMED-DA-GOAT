import type { ReactNode } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { CERTIFICATE_SIZE, profile, type Certificate, type Quote, type Role } from '../../config/profile.config';
import { LinkIcon, linkTarget } from '../LinkIcon';
import { Reveal, RevealTitle } from '../Reveal';

const ROW = 'grid gap-x-10 gap-y-2 border-t border-deep/20 py-8 md:grid-cols-[180px_1fr]';

/** The heading stays in view beside its content on wide screens. */
function Chapter({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-8 lg:grid-cols-[1fr_2.6fr] lg:gap-16">
      <RevealTitle as="h3" id={id} className="self-start font-sign text-[clamp(44px,5.4vw,84px)] leading-[0.92] text-berry lg:sticky lg:top-16">{title}</RevealTitle>
      <div>{children}</div>
    </section>
  );
}

/** The first quote leads, across the full width. The others stand side by side under it. */
function QuoteCard({ quote: { words, business, place }, index }: { quote: Quote; index: number }) {
  const isLead = index === 0;
  return (
    <Reveal index={index} className={`flex flex-col justify-between gap-10 rounded-[28px] p-7 sm:p-10 ${isLead ? 'bg-berry text-chalk lg:col-span-2 lg:p-14' : 'bg-ice text-deep'}`}>
      <blockquote className={`font-label text-balance ${isLead ? 'max-w-[22em] text-[clamp(34px,4.7vw,76px)] leading-[1.04]' : 'text-[clamp(28px,2.7vw,42px)] leading-[1.1]'}`}>“{words}”</blockquote>
      <p className="text-body">
        <strong className="font-label text-2xl leading-none font-normal">{business}</strong>
        <br />
        {place}
      </p>
    </Reveal>
  );
}

function RoleRow({ role: { period, title, organisation, points } }: { role: Role }) {
  return (
    <Reveal as="li" className={ROW}>
      <p className="pt-1 text-note tabular-nums">{period}</p>
      <div>
        <h4 className="font-label text-3xl leading-none sm:text-4xl">{title}</h4>
        <p className="mt-1 text-note text-berry">{organisation}</p>
        {points.length > 0 && (
          <ul className="mt-5 max-w-[27em] space-y-3 text-body text-pretty">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}
      </div>
    </Reveal>
  );
}

function CertificateCard({ certificate: { id, title, issuer, issued, note, verifyUrl }, index }: { certificate: Certificate; index: number }) {
  return (
    <Reveal as="li" index={index} className="certificate">
      <img src={`/profile/${id}.webp`} {...CERTIFICATE_SIZE} loading="lazy" alt={`${issuer} certificate for ${title}`} className="lift h-auto w-full rounded-lg shadow-plate" />
      <h4 className="mt-6 font-label text-3xl leading-none">{title}</h4>
      <p className="mt-1 text-note">{issuer}, issued {issued}</p>
      {note && <p className="text-note">{note}</p>}
      {verifyUrl && (
        <a href={verifyUrl} target="_blank" rel="noreferrer" className="link mt-1 text-berry">
          Verify <span className="sr-only">{title}, opens in a new tab</span>
          <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
        </a>
      )}
    </Reveal>
  );
}

export function Profile() {
  const { title, name, role, location, summary, ambition, quotes, commitments, proofs, links, experience, skills, education, certificates } = profile;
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

        <section aria-labelledby="quotes" className="mt-24 min-[860px]:mt-36">
          <RevealTitle as="h3" id="quotes" className="font-sign text-[clamp(52px,7.4vw,120px)] leading-[0.92] text-berry">{quotes.title}</RevealTitle>
          <div className="mt-10 grid gap-5 lg:mt-14 lg:grid-cols-2">
            {quotes.items.map((quote, index) => (
              <QuoteCard key={quote.business} quote={quote} index={index} />
            ))}
          </div>
          <p className="mt-6 text-note">{quotes.note}</p>
        </section>

        <div className="mt-24 flex flex-col gap-24 min-[860px]:mt-32 min-[860px]:gap-32">
          <Chapter id="commitments" title={commitments.title}>
            <ul className="grid gap-x-10 gap-y-12 sm:grid-cols-3">
              {commitments.items.map(({ title: promise, text }, index) => (
                <Reveal as="li" key={promise} index={index} className="border-t-2 border-berry pt-6">
                  <h4 className="font-label text-3xl leading-none sm:text-4xl">{promise}</h4>
                  <p className="mt-4 max-w-[17em] text-body text-pretty">{text}</p>
                </Reveal>
              ))}
            </ul>
          </Chapter>
          <Chapter id="proofs" title={proofs.title}>
            <ul>
              {proofs.items.map(({ label, href, text }) => (
                <Reveal as="li" key={href} className="proof-row border-t border-deep/20">
                  <a href={href} {...linkTarget(href)} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-6 md:grid-cols-[1fr_1.5fr_auto]">
                    <span className="nudge font-label text-3xl leading-none text-berry sm:text-4xl">{label}</span>
                    <span className="col-start-1 text-body md:col-start-2">{text}</span>
                    <span className="col-start-2 row-start-1 md:col-start-3"><LinkIcon href={href} /></span>
                    <span className="sr-only">, opens in a new tab</span>
                  </a>
                </Reveal>
              ))}
            </ul>
          </Chapter>
          <Chapter id="experience" title="Experience">
            <ol>
              {experience.map((entry) => (
                <RoleRow key={entry.title} role={entry} />
              ))}
            </ol>
          </Chapter>
          <Chapter id="skills" title="Skills">
            <dl className="grid gap-x-10 sm:grid-cols-2">
              {skills.map(({ name: group, skills: list }, index) => (
                <Reveal key={group} index={index % 2} className="border-t border-deep/20 pt-5 pb-9">
                  <dt className="font-label text-3xl leading-none">{group}</dt>
                  <dd className="mt-3 max-w-[20em] text-body text-pretty">{list}</dd>
                </Reveal>
              ))}
            </dl>
          </Chapter>
          <Chapter id="education" title="Education">
            <ol>
              {education.map(({ period, title: study, organisation }) => (
                <Reveal as="li" key={study} className={ROW}>
                  <p className="pt-1 text-note">{period}</p>
                  <div>
                    <h4 className="max-w-[24em] font-label text-3xl leading-none text-balance">{study}</h4>
                    <p className="mt-1 text-note text-berry">{organisation}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
          </Chapter>
          <Chapter id="certificates" title="Certificates">
            <ul className="grid gap-x-10 gap-y-14 sm:grid-cols-2 xl:grid-cols-3">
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
