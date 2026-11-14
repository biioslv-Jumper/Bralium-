import { DynamicIcon } from '@/lib/icons';
import type { HomeSection } from '@/types';
import { SectionHeading } from '../SectionHeading';

export function Differentials({ section }: { section: HomeSection }) {
  const items = section.content?.items ?? [];
  if (!items.length) return null;
  return (
    <section className="section relative overflow-hidden border-y border-white/[0.05] bg-ink-900/60">
      <div className="absolute right-0 top-0 h-80 w-80 rounded-full bg-brand-700/20 blur-[120px]" aria-hidden />
      <div className="container relative">
        <SectionHeading eyebrow="Diferenciais" title={section.title} subtitle={section.subtitle} />
        <div className="mt-12 grid gap-px overflow-hidden rounded-2xl border border-white/[0.07] bg-white/[0.07] sm:grid-cols-2 lg:grid-cols-4">
          {items.map((item) => (
            <div key={item.title} className="group bg-ink-900 p-6 transition hover:bg-ink-850">
              <span className="mb-4 inline-grid h-11 w-11 place-items-center rounded-xl bg-brand-500/10 text-brand-300 ring-1 ring-brand-500/20 transition group-hover:bg-brand-500/20">
                <DynamicIcon name={item.icon} className="h-5 w-5" />
              </span>
              <h3 className="text-base font-semibold text-white">{item.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">{item.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
