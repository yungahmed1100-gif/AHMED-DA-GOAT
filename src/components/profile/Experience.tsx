import { profile, type Role } from '../../config/profile.config';
import { Reveal } from '../Reveal';
import { Chapter, ENTRY } from './Chapter';

function RoleRow({ role: { period, title, organisation, points } }: { role: Role }) {
  return (
    <Reveal as="li" className={ENTRY}>
      <p className="pt-1 text-note tabular-nums">{period}</p>
      <div>
        <h4 className="font-label text-3xl leading-none sm:text-4xl">{title}</h4>
        <p className="mt-1 text-note text-berry">{organisation}</p>
        {points.length > 0 && (
          <ul className="mt-4 max-w-[27em] space-y-2 text-note text-pretty sm:mt-5 sm:space-y-3 sm:text-body">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        )}
      </div>
    </Reveal>
  );
}

export function Experience() {
  return (
    <Chapter id="experience" title="Experience">
      <ol>
        {profile.experience.map((entry) => (
          <RoleRow key={entry.title} role={entry} />
        ))}
      </ol>
    </Chapter>
  );
}
