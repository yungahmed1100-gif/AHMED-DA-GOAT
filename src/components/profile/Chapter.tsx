import type { ReactNode } from 'react';
import { RevealTitle } from '../Reveal';

/** A dated entry: when on the left, what on the right. */
export const ENTRY = 'grid gap-x-10 gap-y-2 border-t border-deep/20 py-6 md:py-8 md:grid-cols-[180px_1fr]';

/** The heading stays in view beside its content on wide screens. */
export function Chapter({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-6 lg:gap-8 lg:grid-cols-[1fr_2.6fr] lg:gap-16">
      <RevealTitle as="h3" id={id} className="self-start font-sign text-[clamp(44px,5.4vw,84px)] leading-[0.92] text-berry lg:sticky lg:top-16">{title}</RevealTitle>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
