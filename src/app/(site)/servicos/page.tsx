import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { ServiceCard } from '@/components/site/ServiceCard';
import { ButtonLink } from '@/components/ui/Button';
import { getCatalog } from '@/lib/data/public';
import { DynamicIcon } from '@/lib/icons';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Serviços',
  description: 'Sites, e-commerce, sistemas web, aplicativos, APIs, automações, inteligência artificial, segurança, manutenção e infraestrutura.',
  alternates: { canonical: '/servicos' },
};

export default async function ServicesPage() {
  const { grouped, uncategorized } = await getCatalog();

  return (
    <>
      <PageHero
        eyebrow="Serviços"
        title="Tudo o que sua empresa precisa no digital"
        subtitle="Do primeiro site ao sistema completo com automação e inteligência artificial. Escolha uma categoria ou fale com a gente para uma solução sob medida."
      />

      {grouped.length > 0 && (
        <nav aria-label="Categorias de serviços" className="sticky top-16 z-30 border-y border-white/[0.06] bg-ink-950/85 backdrop-blur-xl lg:top-20">
          <div className="container flex gap-2 overflow-x-auto py-3 [scrollbar-width:none]">
            {grouped.map((c) => (
              <a
                key={c.id}
                href={`#${c.slug}`}
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white/5 px-3.5 py-1.5 text-sm text-zinc-300 ring-1 ring-white/10 transition hover:bg-brand-500/15 hover:text-white"
              >
                <DynamicIcon name={c.icon} className="h-4 w-4 text-brand-300" />
                {c.name}
              </a>
            ))}
          </div>
        </nav>
      )}

      <div className="container space-y-20 py-16 sm:py-20">
        {grouped.length === 0 && uncategorized.length === 0 && (
          <p className="text-center text-zinc-400">Nenhum serviço publicado no momento.</p>
        )}
        {grouped.map((c) => (
          <section key={c.id} id={c.slug} className="scroll-mt-40" aria-labelledby={`t-${c.slug}`}>
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="flex items-start gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500/30 to-brand-800/20 text-brand-200 ring-1 ring-brand-500/30">
                  <DynamicIcon name={c.icon} className="h-7 w-7" />
                </span>
                <div>
                  <h2 id={`t-${c.slug}`} className="text-2xl font-bold sm:text-3xl">
                    {c.name}
                  </h2>
                  {c.description && <p className="mt-1.5 max-w-2xl text-zinc-400">{c.description}</p>}
                </div>
              </div>
              <Link href={`/orcamento`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-300 hover:text-brand-200">
                Pedir orçamento <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {c.services.map((s) => (
                <ServiceCard key={s.id} service={s} />
              ))}
            </div>
          </section>
        ))}
        {uncategorized.length > 0 && (
          <section aria-labelledby="t-outros">
            <h2 id="t-outros" className="mb-8 text-2xl font-bold sm:text-3xl">
              Outros serviços
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {uncategorized.map((s) => (
                <ServiceCard key={s.id} service={s} />
              ))}
            </div>
          </section>
        )}
      </div>

      <section className="container pb-24 text-center">
        <div className="card mx-auto max-w-3xl p-10">
          <h2 className="text-2xl font-bold sm:text-3xl">Não encontrou o que procura?</h2>
          <p className="mt-3 text-zinc-400">Desenvolvemos soluções personalizadas para necessidades específicas.</p>
          <ButtonLink href="/orcamento" className="mt-6">
            Solicitar orçamento <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
