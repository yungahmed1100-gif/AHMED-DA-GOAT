export interface LinkItem {
  label: string;
  href: string;
}

interface SiteConfig {
  brand: LinkName;
  nav: readonly LinkItem[];
  cta: LinkItem;
  hero: { headlines: readonly (readonly [string, string])[]; description: string; primary: LinkItem; secondary: LinkItem };
  work: { title: string; description: string; moreTitle: string };
  contact: { title: string; description: string; actions: readonly LinkItem[] };
}

interface LinkName {
  name: string;
  href: string;
}

export const siteConfig: SiteConfig = {
  brand: { name: 'Ahmed Darwish', href: '#top' },
  nav: [
    { label: 'Selected work', href: '#work' },
    { label: 'More work', href: '#more' },
    { label: 'ABOUT ME', href: '#about' },
    { label: 'Profile', href: '#profile' },
  ],
  cta: { label: 'Get in touch', href: '#contact' },
  hero: {
    // Two lines each. The first one is what screen readers hear, and what stays put without animation.
    headlines: [
      ['It’s', 'AHMED.'],
      ['Ideas in,', 'systems out.'],
      ['Built to', 'be used.'],
      ['Every pixel,', 'on purpose.'],
    ],
    description: 'AI engineer and founder of BznsFlow. I build AI systems, web platforms and 3D films. The lights are yours to move.',
    primary: { label: 'See the work', href: '#work' },
    secondary: { label: 'ABOUT ME', href: '#about' },
  },
  work: {
    title: 'Selected work',
    description: 'Ten projects. Products, 3D and brand sites.',
    moreTitle: 'More work',
  },
  contact: {
    title: 'Building something?',
    description: 'Tell me what, and for whom.',
    actions: [
      { label: 'Email ahmed@bznsflowai.com', href: 'mailto:ahmed@bznsflowai.com' },
      { label: 'Call +968 7113 4025', href: 'tel:+96871134025' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ahmed-darwish-723822230' },
      { label: 'Instagram', href: 'https://www.instagram.com/yungahmed21/' },
      { label: 'GitHub', href: 'https://github.com/yungahmed1100-gif' },
    ],
  },
};
