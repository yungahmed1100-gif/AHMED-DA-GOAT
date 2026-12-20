import { siteConfig } from '../config/site.config';
import { Wordmark } from './brand/Logo';
import { LinkIcon, linkTarget } from './LinkIcon';
import { Reveal, RevealTitle } from './Reveal';

export function Contact() {
  const { title, description, actions } = siteConfig.contact;
  return (
    <footer id="contact" className="sheet sheet-lap sheet-pad !pb-[max(2.5rem,env(safe-area-inset-bottom))] bg-wall text-chalk desk:!pb-14">
      <div className="measure">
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
        <Wordmark label={siteConfig.brand.name} className="mt-20 h-auto w-full text-ice min-[860px]:mt-40" />
      </div>
    </footer>
  );
}
