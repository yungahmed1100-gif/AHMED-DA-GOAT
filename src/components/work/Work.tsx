import { ArrowUpRight } from 'lucide-react';
import { motion } from 'motion/react';
import { featuredProjects, moreProjects, type Project } from '../../config/projects.config';
import { siteConfig } from '../../config/site.config';
import { enter } from '../../motion.tokens';
import { ProjectScene } from './ProjectScene';

const ONCE = { once: true, margin: '0px 0px -15% 0px' } as const;

function VisitLink({ project, className }: { project: Project; className: string }) {
  if (!project.url) return null;
  return (
    <a href={project.url} target="_blank" rel="noreferrer" className={`inline-flex min-h-11 items-center gap-1.5 font-medium underline underline-offset-4 ${className}`}>
      Visit <span className="sr-only">{project.name}, opens in a new tab</span>
      <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
    </a>
  );
}

export function FeaturedWork() {
  const { title, description } = siteConfig.work;
  return (
    <section id="work" aria-labelledby="work-title" className="overflow-x-clip bg-ice px-5 py-24 text-deep min-[860px]:px-10 min-[860px]:py-36">
      <header className="mx-auto max-w-[1360px]">
        <h2 id="work-title" className="font-sign text-[clamp(56px,10vw,160px)] leading-[0.92] font-bold text-berry">{title}</h2>
        <p className="mt-6 max-w-[34em] text-lg leading-relaxed">{description}</p>
      </header>
      <ol className="mx-auto mt-20 flex max-w-[1360px] flex-col gap-28 min-[860px]:mt-28 min-[860px]:gap-44">
        {featuredProjects.map((project, index) => {
          const isMirrored = index % 2 === 1;
          return (
            <li key={project.id} id={project.id} className="scroll-mt-20">
              <motion.article
                initial={{ opacity: 0, y: 48 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={ONCE}
                transition={enter()}
                className={`grid items-center gap-14 lg:gap-20 ${isMirrored ? 'lg:grid-cols-[1fr_2fr]' : 'lg:grid-cols-[2fr_1fr]'}`}
              >
                <div className={isMirrored ? 'lg:order-2' : ''}>
                  <ProjectScene project={project} isMirrored={isMirrored} />
                </div>
                <div>
                  <p className="text-[15px]">{project.kind}</p>
                  <h3 className="mt-2 font-sign text-[clamp(36px,4.4vw,64px)] leading-none font-bold text-berry">{project.name}</h3>
                  <p className="mt-5 max-w-[34em] text-[17px] leading-relaxed text-pretty">{project.description}</p>
                  <VisitLink project={project} className="mt-4 text-berry" />
                </div>
              </motion.article>
            </li>
          );
        })}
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
    <footer id="contact" className="bg-wall px-5 py-28 text-chalk min-[860px]:px-10 min-[860px]:py-40">
      <div className="mx-auto max-w-[1360px]">
        <h2 className="max-w-[12ch] font-sign text-[clamp(48px,8vw,128px)] leading-[0.94] font-bold">{title}</h2>
        <p className="mt-6 text-lg text-mist">{description}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          {actions.map(({ label, href }, index) => (
            <a key={href} href={href} target="_blank" rel="noreferrer" className={`inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-medium transition-colors ${index === 0 ? 'bg-ice text-wall hover:bg-chalk' : 'ring-1 ring-chalk/35 hover:bg-chalk/10'}`}>
              {label}
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
