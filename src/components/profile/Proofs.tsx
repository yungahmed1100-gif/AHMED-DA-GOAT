import { profile } from '../../config/profile.config';
import { LinkIcon, linkTarget } from '../LinkIcon';
import { Reveal } from '../Reveal';
import { Chapter } from './Chapter';

const { title, items } = profile.proofs;

export function Proofs() {
  return (
    <Chapter id="proofs" title={title}>
      <ul>
        {items.map(({ label, href, text }) => (
          <Reveal as="li" key={href} className="proof-row border-t border-deep/20">
            <a href={href} {...linkTarget(href)} className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-1 py-6 md:grid-cols-[1fr_1.5fr_auto]">
              <span className="nudge font-label text-3xl leading-none text-berry sm:text-4xl">{label}</span>
              <span className="col-start-1 text-body md:col-start-2">{text}</span>
              <span className="col-start-2 row-start-1 md:col-start-3"><LinkIcon href={href} /></span>
              <span className="sr-only">, opens in a new tab</span>
            </a>
          </Reveal>
        ))}
      </ul>
    </Chapter>
  );
}
