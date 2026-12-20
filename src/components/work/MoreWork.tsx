import { moreProjects } from '../../config/projects.config';
import { siteConfig } from '../../config/site.config';
import { Reveal, RevealTitle } from '../Reveal';
import { VisitLink } from './VisitLink';

export function MoreWork() {
  return (
    <section id="more" aria-labelledby="more-title" className="sheet sheet-lap bg-berry px-5 pt-24 pb-32 text-chalk min-[860px]:px-10 min-[860px]:pt-32 min-[860px]:pb-44">
      <div className="mx-auto max-w-[1360px]">
        <RevealTitle id="more-title" className="title-2 text-ice">{siteConfig.work.moreTitle}</RevealTitle>
        <ul className="mt-14 min-[860px]:mt-20">
          {moreProjects.map((project) => (
            <Reveal as="li" key={project.id} className="work-row grid grid-cols-[112px_1fr] items-center gap-x-5 gap-y-1 border-t border-ice/35 py-5 sm:grid-cols-[200px_1fr] sm:gap-x-8 lg:grid-cols-[240px_1.1fr_1.6fr_88px]">
              <span className="row-span-3 overflow-hidden rounded-md lg:row-span-1">
                <img src={`/work/${project.id}-720.webp`} width={720} height={450} loading="lazy" alt={`${project.name} home page`} className="zoom h-auto w-full" />
              </span>
              <div className="nudge">
                <h3 className="font-label text-3xl leading-none sm:text-4xl">{project.name}</h3>
                <p className="mt-1 text-note text-ice">{project.kind}</p>
              </div>
              <p className="max-w-[24em] text-note sm:text-body text-pretty">{project.description}</p>
              <VisitLink project={project} className="text-ice" />
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
