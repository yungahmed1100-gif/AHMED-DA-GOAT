import { profile } from '../../config/profile.config';
import { Reveal } from '../Reveal';
import { Chapter, ENTRY } from './Chapter';

export function Education() {
  return (
    <Chapter id="education" title="Education">
      <ol>
        {profile.education.map(({ period, title: study, organisation }) => (
          <Reveal as="li" key={study} className={ENTRY}>
            <p className="pt-1 text-note">{period}</p>
            <div>
              <h4 className="max-w-[24em] font-label text-3xl leading-none text-balance">{study}</h4>
              <p className="mt-1 text-note text-berry">{organisation}</p>
            </div>
          </Reveal>
        ))}
      </ol>
    </Chapter>
  );
}
