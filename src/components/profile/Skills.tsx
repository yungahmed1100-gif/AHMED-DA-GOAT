import { profile } from '../../config/profile.config';
import { Reveal } from '../Reveal';
import { Chapter } from './Chapter';

export function Skills() {
  return (
    <Chapter id="skills" title="Skills">
      <dl className="grid gap-x-10 sm:grid-cols-2">
        {profile.skills.map(({ name: group, skills: list }, index) => (
          <Reveal key={group} index={index % 2} className="border-t border-deep/20 pt-5 pb-9">
            <dt className="font-label text-3xl leading-none">{group}</dt>
            <dd className="mt-3 max-w-[20em] text-body text-pretty">{list}</dd>
          </Reveal>
        ))}
      </dl>
    </Chapter>
  );
}
