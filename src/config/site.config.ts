interface LinkItem {
  label: string;
  href: string;
}

interface SiteConfig {
  brand: LinkName;
  nav: readonly LinkItem[];
  cta: LinkItem;
  hero: { headline: string; description: string; primary: LinkItem; secondary: LinkItem };
  work: { title: string; description: string; moreTitle: string };
  contact: { title: string; description: string; action: LinkItem };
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
  ],
  cta: { label: 'Get in touch', href: '#contact' },
  hero: {
    // The no-break space keeps "Hi, I'm" on one line.
    headline: 'Hi,\u00a0I’m Ahmed.',
    description: 'I design and build learning platforms, marketplaces, 3D films and brand websites. Move the lights around, then come and see the work.',
    primary: { label: 'See the work', href: '#work' },
    secondary: { label: 'Watch the tower film', href: '#parametric-tower' },
  },
  work: {
    title: 'Selected work',
    description: 'Six projects to start with: products, 3D and brand sites.',
    moreTitle: 'More work',
  },
  contact: {
    title: 'Have something to build?',
    description: 'Tell me what it is and who it is for.',
    action: { label: 'Find me on GitHub', href: 'https://github.com/yungahmed1100-gif' },
  },
};
