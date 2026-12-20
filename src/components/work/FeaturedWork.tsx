import { featuredProjects } from '../../config/projects.config';
import { siteConfig } from '../../config/site.config';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { Reveal, RevealTitle } from '../Reveal';
import { ProjectCard } from './ProjectCard';
import { STACK_QUERY } from './stack';

export function FeaturedWork() {
  const { title, description } = siteConfig.work;
  const isStacked = useMediaQuery(STACK_QUERY);
  return (
    <section id="work" aria-labelledby="work-title" className="sheet bg-ice">
      <header className="sheet-pad text-deep">
        <div className="measure">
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
