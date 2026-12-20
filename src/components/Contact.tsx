import { siteConfig } from '../config/site.config';
import { Wordmark } from './brand/Logo';
import { LinkIcon, linkTarget } from './LinkIcon';
import { Reveal, RevealTitle } from './Reveal';

export function Contact() {
  const { title, description, actions } = siteConfig.contact;
  return (
    <footer id="contact" className="sheet sheet-lap bg-wall px-5 pt-28 pb-10 text-chalk min-[860px]:px-10 min-[860px]:pt-40 min-[860px]:pb-14">
      <div className="mx-auto max-w-[1360px]">
        <RevealTitle className="title-1">{title}</RevealTitle>
        <Reveal as="p" index={1} className="mt-6 text-lead text-mist">{description}</Reveal>
        <Reveal index={2} className="mt-8 flex flex-wrap gap-3">
          {actions.map(({ label, href }, index) => (
            <a key={href} href={href} {...linkTarget(href)} className={`pill ${index === 0 ? 'pill-solid' : 'pill-line'}`}>
              {label}
              <LinkIcon href={href} />
            </a>
          ))}
        </Reveal>
        <Wordmark label={siteConfig.brand.name} className="mt-28 h-auto w-full text-ice min-[860px]:mt-40" />
      </div>
    </footer>
  );
}
