import { ArrowRight } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { safeHref } from '@/lib/utils';
import type { HomeSection } from '@/types';

export function CtaSection({ section }: { section: HomeSection }) {
  const c = section.content ?? {};
  return (
    <section className="section">
      <div className="container">
        <div className="relative overflow-hidden rounded-3xl border border-brand-500/30 bg-gradient-to-br from-brand-800/60 via-ink-850 to-ink-900 px-6 py-14 text-center sm:px-12 sm:py-20">
          <div className="glow-line -left-1/4 top-1/4" aria-hidden />
          <div className="glow-line -left-1/4 top-3/4 opacity-50" aria-hidden />
          <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full bg-brand-500/30 blur-[100px]" aria-hidden />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-balance text-3xl font-bold sm:text-4xl lg:text-5xl">{section.title}</h2>
            {section.subtitle && <p className="mt-4 text-lg text-zinc-300">{section.subtitle}</p>}
            <ButtonLink href={safeHref(c.button_href) ?? '/orcamento'} size="lg" className="mt-8">
              {c.button_label || 'Solicitar orçamento'} <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          </div>
        </div>
      </div>
    </section>
  );
}
