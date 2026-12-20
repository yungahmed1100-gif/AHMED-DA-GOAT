import { profile } from '../../config/profile.config';
import { Reveal } from '../Reveal';
import { Chapter } from './Chapter';

export function Skills() {
  return (
    <Chapter id="skills" title="Skills">
      <dl className="grid gap-x-5 min-[360px]:grid-cols-2 sm:gap-x-10">
        {profile.skills.map(({ name: group, skills: list }, index) => (
          <Reveal key={group} index={index % 2} className="border-t border-deep/20 pt-4 pb-7 sm:pt-5 sm:pb-9">
            <dt className="font-label text-2xl leading-none sm:text-3xl">{group}</dt>
            <dd className="mt-2 max-w-[20em] text-note text-pretty sm:mt-3 sm:text-body">{list}</dd>
          </Reveal>
        ))}
      </dl>
    </Chapter>
  );
}
