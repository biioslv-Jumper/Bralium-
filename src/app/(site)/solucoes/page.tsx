import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { SectionHeading } from '@/components/site/SectionHeading';
import { ButtonLink } from '@/components/ui/Button';
import { getCatalog, getSiteSettings } from '@/lib/data/public';
import { DynamicIcon } from '@/lib/icons';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Soluções',
  description: 'Soluções digitais completas: presença digital, vendas online, gestão, automação, integrações e inteligência artificial.',
  alternates: { canonical: '/solucoes' },
};

const STEPS = [
  { title: 'Diagnóstico', text: 'Entendemos seu negócio, seus processos e seus objetivos.' },
  { title: 'Planejamento', text: 'Definimos escopo, prazos, tecnologias e a melhor arquitetura.' },
  { title: 'Desenvolvimento', text: 'Construímos com entregas parciais para você acompanhar tudo.' },
  { title: 'Entrega e suporte', text: 'Publicamos, treinamos sua equipe e seguimos ao seu lado.' },
];

export default async function SolutionsPage() {
  const [{ grouped }, settings] = await Promise.all([getCatalog(), getSiteSettings()]);

  return (
    <>
      <PageHero
        eyebrow="Soluções"
        title={settings.solutions_title || 'Soluções digitais para cada etapa do seu negócio'}
        subtitle={settings.solutions_text}
      >
        <ButtonLink href="/orcamento">
          Quero uma solução <ArrowRight className="h-4 w-4" />
        </ButtonLink>
      </PageHero>

      <section className="container pb-20">
        <div className="grid gap-5 md:grid-cols-2">
          {grouped.map((c, i) => (
            <article key={c.id} className="card card-hover relative overflow-hidden p-7">
              <span className="absolute right-6 top-5 font-display text-5xl font-bold text-white/[0.04]">{String(i + 1).padStart(2, '0')}</span>
              <span className="grid h-12 w-12 place-items-center rounded-xl bg-brand-500/15 text-brand-300 ring-1 ring-brand-500/25">
                <DynamicIcon name={c.icon} className="h-6 w-6" />
              </span>
              <h2 className="mt-5 text-xl font-semibold">{c.name}</h2>
              {c.description && <p className="mt-2 text-sm leading-relaxed text-zinc-400">{c.description}</p>}
              <ul className="mt-5 grid gap-2 text-sm text-zinc-300 sm:grid-cols-2">
                {c.services.slice(0, 6).map((s) => (
                  <li key={s.id} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" />
                    <Link href={`/servicos/${s.slug}`} className="hover:text-white">
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
              <Link href={`/servicos#${c.slug}`} className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-300 hover:text-brand-200">
                Ver todos <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section className="section border-t border-white/[0.05] bg-ink-900/50">
        <div className="container">
          <SectionHeading eyebrow="Como trabalhamos" title="Um processo claro, do início ao fim" />
          <ol className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="card p-6">
                <span className="font-display text-sm font-bold text-brand-400">Etapa {i + 1}</span>
                <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-zinc-400">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </>
  );
}
