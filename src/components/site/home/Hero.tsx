import Image from 'next/image';
import { ArrowRight, CheckCircle2, Code2, ShieldCheck, Workflow } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { safeHref } from '@/lib/utils';
import type { HomeSection } from '@/types';

export function Hero({ section }: { section: HomeSection }) {
  const c = section.content ?? {};
  const primaryHref = safeHref(c.primary_href) ?? '/orcamento';
  const secondaryHref = safeHref(c.secondary_href) ?? '/servicos';

  return (
    <section className="relative isolate overflow-hidden pb-20 pt-32 sm:pt-40 lg:pb-28 lg:pt-44">
      {/* Fundo: grade + brilhos diagonais inspirados na identidade */}
      <div className="absolute inset-0 -z-10 bg-grid-faint [background-size:56px_56px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]" aria-hidden />
      <div className="absolute -top-40 right-[-10%] -z-10 h-[520px] w-[520px] rounded-full bg-brand-600/25 blur-[140px]" aria-hidden />
      <div className="absolute bottom-0 left-[-10%] -z-10 h-[360px] w-[360px] rounded-full bg-brand-800/30 blur-[120px]" aria-hidden />
      <div className="glow-line -left-1/3 top-[30%] -z-10" aria-hidden />
      <div className="glow-line -right-1/2 top-[85%] -z-10 opacity-60" aria-hidden />

      <div className="container grid items-center gap-14 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="animate-fade-up">
          {c.badge && (
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-4 py-1.5 text-xs font-medium text-brand-200">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-400 shadow-[0_0_10px_2px_rgba(169,92,255,0.8)]" />
              {c.badge}
            </p>
          )}
          <h1 className="text-balance text-4xl font-bold leading-[1.08] sm:text-5xl lg:text-6xl xl:text-[4.25rem]">
            <span className="text-gradient">{section.title}</span>
          </h1>
          {section.subtitle && <p className="mt-6 max-w-xl text-pretty text-lg leading-relaxed text-zinc-400">{section.subtitle}</p>}
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href={primaryHref} size="lg">
              {c.primary_label || 'Solicitar orçamento'} <ArrowRight className="h-4 w-4" />
            </ButtonLink>
            <ButtonLink href={secondaryHref} size="lg" variant="secondary">
              {c.secondary_label || 'Conhecer nossos serviços'}
            </ButtonLink>
          </div>
          {c.stats && c.stats.length > 0 && (
            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-white/[0.07] pt-8">
              {c.stats.map((s) => (
                <div key={s.label}>
                  <dt className="sr-only">{s.label}</dt>
                  <dd className="font-display text-2xl font-bold text-white sm:text-3xl">{s.value}</dd>
                  <dd className="mt-1 text-xs text-zinc-500 sm:text-sm">{s.label}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>

        <div className="relative mx-auto w-full max-w-lg lg:max-w-none" aria-hidden>
          {c.image_url ? (
            <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-white/10 shadow-2xl shadow-brand-900/40">
              <Image src={c.image_url} alt="" fill priority sizes="(min-width:1024px) 45vw, 90vw" className="object-cover" />
            </div>
          ) : (
            <HeroIllustration />
          )}
        </div>
      </div>
    </section>
  );
}

/** Composição visual em HTML/CSS (sem imagem): janela de app + cartões flutuantes. */
function HeroIllustration() {
  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-[2rem] bg-gradient-to-tr from-brand-600/30 via-transparent to-zinc-400/10 blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-ink-850/90 shadow-2xl backdrop-blur">
        <div className="flex items-center gap-1.5 border-b border-white/[0.06] px-4 py-3">
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-600" />
          <span className="h-2.5 w-2.5 rounded-full bg-zinc-600" />
          <span className="h-2.5 w-2.5 rounded-full bg-brand-500" />
          <span className="ml-3 h-5 flex-1 rounded-md bg-white/[0.04]" />
        </div>
        <div className="grid grid-cols-[72px_1fr] gap-4 p-4 sm:grid-cols-[96px_1fr]">
          <div className="space-y-2">
            {[60, 80, 70, 50, 65].map((w, i) => (
              <div key={i} className={`h-2.5 rounded-full ${i === 1 ? 'bg-brand-500/70' : 'bg-white/10'}`} style={{ width: `${w}%` }} />
            ))}
          </div>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              {['bg-brand-500/25', 'bg-white/[0.06]', 'bg-white/[0.06]'].map((bg, i) => (
                <div key={i} className={`h-16 rounded-xl ${bg} p-2.5`}>
                  <div className="h-2 w-8 rounded-full bg-white/30" />
                  <div className="mt-3 h-3.5 w-12 rounded-full bg-white/60" />
                </div>
              ))}
            </div>
            <div className="flex h-32 items-end gap-2 rounded-xl bg-white/[0.03] p-3">
              {[35, 55, 40, 70, 60, 85, 75, 95].map((h, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t-md bg-gradient-to-t from-brand-700 to-brand-400"
                  style={{ height: `${h}%`, opacity: 0.45 + i * 0.07 }}
                />
              ))}
            </div>
            <div className="space-y-2">
              <div className="h-2.5 w-full rounded-full bg-white/[0.07]" />
              <div className="h-2.5 w-4/5 rounded-full bg-white/[0.07]" />
            </div>
          </div>
        </div>
      </div>

      <div className="absolute -left-4 top-1/3 hidden items-center gap-3 rounded-xl border border-white/10 bg-ink-800/95 px-4 py-3 shadow-xl backdrop-blur sm:flex lg:-left-10">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-emerald-500/15 text-emerald-300">
          <ShieldCheck className="h-5 w-5" />
        </span>
        <span className="text-xs">
          <span className="block font-semibold text-white">Seguro por padrão</span>
          <span className="text-zinc-500">Auth + RLS</span>
        </span>
      </div>
      <div className="absolute -right-3 -top-5 hidden items-center gap-3 rounded-xl border border-white/10 bg-ink-800/95 px-4 py-3 shadow-xl backdrop-blur sm:flex">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-500/20 text-brand-300">
          <Workflow className="h-5 w-5" />
        </span>
        <span className="text-xs">
          <span className="block font-semibold text-white">Automação ativa</span>
          <span className="text-zinc-500">12 fluxos rodando</span>
        </span>
      </div>
      <div className="absolute -bottom-5 right-6 hidden items-center gap-2 rounded-xl border border-white/10 bg-ink-800/95 px-4 py-2.5 text-xs shadow-xl backdrop-blur sm:flex">
        <Code2 className="h-4 w-4 text-brand-300" />
        <span className="text-zinc-300">Deploy concluído</span>
        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
      </div>
    </div>
  );
}
