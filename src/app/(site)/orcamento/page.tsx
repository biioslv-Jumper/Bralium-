import type { Metadata } from 'next';
import { CheckCircle2 } from 'lucide-react';
import { PageHero } from '@/components/site/PageHero';
import { QuoteForm, type QuoteServiceOption } from '@/components/site/QuoteForm';
import { getServices } from '@/lib/data/public';

export const metadata: Metadata = {
  title: 'Solicitar orçamento',
  description: 'Conte sobre o seu projeto e receba uma proposta personalizada.',
  alternates: { canonical: '/orcamento' },
};

type Props = { searchParams: Promise<{ servico?: string }> };

export default async function QuotePage({ searchParams }: Props) {
  const { servico } = await searchParams;
  const services = await getServices();
  const options: QuoteServiceOption[] = services.map((s) => ({ id: s.id, name: s.name, slug: s.slug, category: s.category?.name ?? null }));
  const preselected = servico ? options.find((o) => o.slug === servico)?.id : undefined;

  return (
    <>
      <PageHero eyebrow="Orçamento" title="Solicite um orçamento" subtitle="Preencha o formulário. Analisamos cada pedido com atenção e retornamos com uma proposta sob medida." />
      <section className="container grid gap-10 pb-24 lg:grid-cols-[1.4fr_0.6fr]">
        <QuoteForm services={options} defaultServiceId={preselected} />
        <aside className="space-y-4 lg:pt-2">
          <h2 className="text-lg font-semibold">O que acontece depois?</h2>
          {[
            'Analisamos sua solicitação e entendemos o objetivo do projeto.',
            'Entramos em contato para alinhar detalhes e tirar dúvidas.',
            'Você recebe uma proposta clara com escopo, prazo e investimento.',
          ].map((t, i) => (
            <div key={i} className="flex gap-3 text-sm text-zinc-400">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-400" />
              {t}
            </div>
          ))}
        </aside>
      </section>
    </>
  );
}
