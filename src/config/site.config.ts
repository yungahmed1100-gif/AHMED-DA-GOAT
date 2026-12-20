export interface LinkItem {
  label: string;
  href: string;
}

interface SiteConfig {
  brand: LinkName;
  nav: readonly LinkItem[];
  cta: LinkItem;
  hero: { headline: string; description: string; primary: LinkItem; secondary: LinkItem };
  work: { title: string; description: string; moreTitle: string };
  contact: { title: string; description: string; actions: readonly LinkItem[] };
}

interface LinkName {
  name: string;
  href: string;
}

export const siteConfig: SiteConfig = {
  brand: { name: 'Ahmed', href: '#top' },
  nav: [
    { label: 'Selected work', href: '#work' },
    { label: 'Tower film', href: '#parametric-tower' },
    { label: 'More work', href: '#more' },
    { label: 'Profile', href: '#profile' },
  ],
  cta: { label: 'Get in touch', href: '#contact' },
  hero: {
    // The no-break space keeps "Hi, I'm" on one line.
    headline: 'Hi,\u00a0I’m Ahmed.',
    description: 'I’m an AI engineer and the founder of BznsFlow. I build AI systems, web platforms and 3D films. Move the lights around, then come and see the work.',
    primary: { label: 'See the work', href: '#work' },
    secondary: { label: 'Watch the tower film', href: '#parametric-tower' },
  },
  work: {
    title: 'Selected work',
    description: 'Seven projects to start with: products, 3D and brand sites.',
    moreTitle: 'More work',
  },
  contact: {
    title: 'Have something to build?',
    description: 'Tell me what it is and who it is for.',
    actions: [
      { label: 'Message me on LinkedIn', href: 'https://www.linkedin.com/in/ahmeddarwish-723822230' },
      { label: 'Find me on GitHub', href: 'https://github.com/yungahmed1100-gif' },
    ],
  },
};
