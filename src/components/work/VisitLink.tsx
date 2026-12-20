import { ArrowUpRight } from 'lucide-react';
import type { Project } from '../../config/projects.config';

export function VisitLink({ project, className }: { project: Project; className: string }) {
  return (
    <a href={project.url} target="_blank" rel="noreferrer" className={`link ${className}`}>
      Visit <span className="sr-only">{project.name}, opens in a new tab</span>
      <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
    </a>
  );
}
