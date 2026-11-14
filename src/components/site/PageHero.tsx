import type { ReactNode } from 'react';
import { SectionHeading } from './SectionHeading';

/** Cabeçalho das páginas internas. */
export function PageHero({ eyebrow, title, subtitle, children }: { eyebrow?: string; title: string; subtitle?: string | null; children?: ReactNode }) {
  return (
    <section className="relative overflow-hidden pb-14 pt-32 sm:pb-16 sm:pt-40">
      <div className="absolute inset-0 -z-10 bg-grid-faint [background-size:48px_48px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" aria-hidden />
      <div className="absolute left-1/2 top-0 -z-10 h-[420px] w-[820px] -translate-x-1/2 rounded-full bg-brand-600/20 blur-[120px]" aria-hidden />
      <div className="container">
        <SectionHeading as="h1" eyebrow={eyebrow} title={title} subtitle={subtitle} />
        {children && <div className="mt-8 flex flex-wrap justify-center gap-3">{children}</div>}
      </div>
    </section>
  );
}
