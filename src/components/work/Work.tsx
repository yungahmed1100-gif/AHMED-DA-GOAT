import { featuredProjects, moreProjects } from '../../config/projects.config';
import { siteConfig } from '../../config/site.config';
import { Wordmark } from '../brand/Logo';
import { Reveal, RevealTitle } from '../Reveal';
import { LinkIcon, linkTarget } from '../LinkIcon';
import { ProjectCard } from './ProjectCard';
import { STACK_QUERY } from './stack';
import { useMediaQuery } from './useMediaQuery';
import { VisitLink } from './VisitLink';

export function FeaturedWork() {
  const { title, description } = siteConfig.work;
  const isStacked = useMediaQuery(STACK_QUERY);
  return (
    <section id="work" aria-labelledby="work-title" className="sheet bg-ice">
      <header className="px-5 pt-24 pb-32 text-deep min-[860px]:px-10 min-[860px]:pt-36 min-[860px]:pb-44">
        <div className="mx-auto max-w-[1360px]">
          <RevealTitle id="work-title" className="title-1 text-berry">{title}</RevealTitle>
          <Reveal as="p" index={1} className="mt-6 max-w-[23em] text-lead">{description}</Reveal>
        </div>
      </header>
      <ol className="sheet sheet-lap overflow-x-clip bg-black pb-(--sheet-radius)">
        {featuredProjects.map((project, index) => (
          <ProjectCard key={project.id} project={project} index={index} isLast={index === featuredProjects.length - 1} isStacked={isStacked} />
        ))}
      </ol>
    </section>
  );
}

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

export function Contact() {
  const { title, description, actions } = siteConfig.contact;
  return (
    <footer id="contact" className="sheet sheet-lap bg-wall px-5 pt-28 pb-10 text-chalk min-[860px]:px-10 min-[860px]:pt-40 min-[860px]:pb-14">
      <div className="mx-auto max-w-[1360px]">
        <RevealTitle className="title-1">{title}</RevealTitle>
        <Reveal as="p" index={1} className="mt-6 text-lead text-mist">{description}</Reveal>
        <Reveal index={2} className="mt-8 flex flex-wrap gap-3">
          {actions.map(({ label, href }, index) => (
            <a key={href} href={href} {...linkTarget(href)} className={`pill ${index === 0 ? 'pill-solid' : 'pill-line'}`}>
              {label}
              <LinkIcon href={href} />
            </a>
          ))}
        </Reveal>
        <Wordmark label={siteConfig.brand.name} className="mt-28 h-auto w-full text-ice min-[860px]:mt-40" />
      </div>
    </footer>
  );
}
