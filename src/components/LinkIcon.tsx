import { ArrowUpRight, Mail, Phone } from 'lucide-react';

const isWebsite = (href: string) => href.startsWith('http');

/** Websites open beside the portfolio. Phone numbers and email addresses open their own app. */
export const linkTarget = (href: string) => (isWebsite(href) ? ({ target: '_blank', rel: 'noreferrer' } as const) : {});

export function LinkIcon({ href }: { href: string }) {
  const Icon = isWebsite(href) ? ArrowUpRight : href.startsWith('mailto:') ? Mail : Phone;
  return <Icon aria-hidden="true" className="h-4 w-4" />;
}
