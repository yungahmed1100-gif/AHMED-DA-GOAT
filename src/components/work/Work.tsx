import { featuredProjects, moreProjects } from '../../config/projects.config';
import { siteConfig } from '../../config/site.config';
import { Wordmark } from '../brand/Logo';
import { LinkIcon, linkTarget } from '../LinkIcon';
import { ProjectCard } from './ProjectCard';
import { STACK_QUERY } from './stack';
import { useMediaQuery } from './useMediaQuery';
import { VisitLink } from './VisitLink';

export function FeaturedWork() {
  const { title, description } = siteConfig.work;
  const isStacked = useMediaQuery(STACK_QUERY);
  return (
    <section id="work" aria-labelledby="work-title">
      <header className="bg-ice px-5 py-24 text-deep min-[860px]:px-10 min-[860px]:py-36">
        <div className="mx-auto max-w-[1360px]">
          <h2 id="work-title" className="font-sign text-[clamp(56px,10vw,160px)] leading-[0.92] font-bold text-berry">{title}</h2>
          <p className="mt-6 max-w-[34em] text-lg leading-relaxed">{description}</p>
        </div>
      </header>
      <ol className="overflow-x-clip bg-black">
        {featuredProjects.map((project, index) => (
          <ProjectCard key={project.id} project={project} index={index} isLast={index === featuredProjects.length - 1} isStacked={isStacked} />
        ))}
      </ol>
    </section>
  );
}

export function MoreWork() {
  return (
    <section id="more" aria-labelledby="more-title" className="bg-berry px-5 py-24 text-chalk min-[860px]:px-10 min-[860px]:py-32">
      <div className="mx-auto max-w-[1360px]">
        <h2 id="more-title" className="font-sign text-[clamp(48px,7.5vw,120px)] leading-[0.92] font-bold text-ice">{siteConfig.work.moreTitle}</h2>
        <ul className="mt-14 min-[860px]:mt-20">
          {moreProjects.map((project) => (
            <li key={project.id} className="grid grid-cols-[112px_1fr] items-center gap-x-5 gap-y-1 border-t border-ice/35 py-5 sm:grid-cols-[200px_1fr] sm:gap-x-8 lg:grid-cols-[240px_1.1fr_1.6fr_88px]">
              <img
                src={`/work/${project.id}-720.webp`}
                width={720}
                height={450}
                loading="lazy"
                alt={`${project.name} home page`}
                className="row-span-3 h-auto w-full rounded-md lg:row-span-1"
              />
              <div>
                <h3 className="font-sign text-2xl leading-tight font-bold sm:text-3xl">{project.name}</h3>
                <p className="text-[15px] text-ice">{project.kind}</p>
              </div>
              <p className="max-w-[36em] text-[15px] leading-relaxed text-pretty sm:text-base">{project.description}</p>
              <VisitLink project={project} className="text-ice" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function Contact() {
  const { title, description, actions } = siteConfig.contact;
  return (
    <footer id="contact" className="bg-wall px-5 pt-28 pb-10 text-chalk min-[860px]:px-10 min-[860px]:pt-40 min-[860px]:pb-14">
      <div className="mx-auto max-w-[1360px]">
        <h2 className="max-w-[12ch] font-sign text-[clamp(48px,8vw,128px)] leading-[0.94] font-bold">{title}</h2>
        <p className="mt-6 text-lg text-mist">{description}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {actions.map(({ label, href }, index) => (
            <a key={href} href={href} {...linkTarget(href)} className={`inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-medium transition-colors ${index === 0 ? 'bg-ice text-wall hover:bg-chalk' : 'ring-1 ring-chalk/35 hover:bg-chalk/10'}`}>
              {label}
              <LinkIcon href={href} />
            </a>
          ))}
        </div>
        <Wordmark label={siteConfig.brand.name} className="mt-28 h-auto w-full text-ice min-[860px]:mt-40" />
      </div>
    </footer>
  );
}
