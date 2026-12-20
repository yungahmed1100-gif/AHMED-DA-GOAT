import { profile } from '../../config/profile.config';
import { Reveal } from '../Reveal';
import { Chapter } from './Chapter';

const { title, items } = profile.commitments;

export function Commitments() {
  return (
    <Chapter id="commitments" title={title}>
      <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-3">
        {items.map(({ title: promise, text }, index) => (
          <Reveal as="li" key={promise} index={index} className="border-t-2 border-berry pt-6">
            <h4 className="font-label text-3xl leading-none sm:text-4xl">{promise}</h4>
            <p className="mt-3 max-w-[22em] sm:mt-4 sm:max-w-[17em] text-body text-pretty">{text}</p>
          </Reveal>
        ))}
      </ul>
    </Chapter>
  );
}
