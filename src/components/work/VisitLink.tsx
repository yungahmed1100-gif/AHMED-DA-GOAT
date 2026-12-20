import { ArrowUpRight } from 'lucide-react';
import type { Project } from '../../config/projects.config';

export function VisitLink({ project, className }: { project: Project; className: string }) {
  if (!project.url) return null;
  return (
    <a href={project.url} target="_blank" rel="noreferrer" className={`inline-flex min-h-11 items-center gap-1.5 font-medium underline underline-offset-4 ${className}`}>
      Visit <span className="sr-only">{project.name}, opens in a new tab</span>
      <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
    </a>
  );
}
