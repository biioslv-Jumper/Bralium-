import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2 } from 'lucide-react';
import { ServiceCard } from '@/components/site/ServiceCard';
import { ButtonLink } from '@/components/ui/Button';
import { getServiceBySlug, getServices } from '@/lib/data/public';
import { DynamicIcon } from '@/lib/icons';
import { formatCurrency } from '@/lib/utils';

export const revalidate = 60;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const s = await getServiceBySlug(slug);
  if (!s) return { title: 'Serviço não encontrado' };
  return {
    title: s.name,
    description: s.short_description ?? undefined,
    alternates: { canonical: `/servicos/${s.slug}` },
    openGraph: s.image_url ? { images: [s.image_url] } : undefined,
  };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = await getServiceBySlug(slug);
  if (!service) notFound();

  const related = (await getServices()).filter((s) => s.category_id === service.category_id && s.id !== service.id).slice(0, 3);
  const paragraphs = (service.description || service.short_description || '').split(/\n{2,}|\r\n\r\n/).filter(Boolean);

  return (
    <article className="pb-24 pt-32 sm:pt-40">
      <div className="container">
        <Link href="/servicos" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Todos os serviços
        </Link>
        <div className="mt-8 grid gap-12 lg:grid-cols-[1.2fr_0.8fr]">
          <div>
            {service.category && (
              <Link href={`/servicos#${service.category.slug}`} className="eyebrow">
                {service.category.name}
              </Link>
            )}
            <div className="mt-4 flex items-center gap-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-brand-500/20 text-brand-200 ring-1 ring-brand-500/30">
                <DynamicIcon name={service.icon} className="h-7 w-7" />
              </span>
              <h1 className="text-3xl font-bold sm:text-5xl">{service.name}</h1>
            </div>
            <div className="prose-bralium mt-8 text-lg">
              {paragraphs.map((p, i) => (
                <p key={i}>{p}</p>
              ))}
            </div>
            {service.image_url && (
              <div className="relative mt-8 aspect-video overflow-hidden rounded-2xl border border-white/10">
                <Image src={service.image_url} alt={service.name} fill sizes="(min-width:1024px) 60vw, 100vw" className="object-cover" />
              </div>
            )}
          </div>
          <aside className="lg:sticky lg:top-28 lg:self-start">
            <div className="card space-y-5 p-6">
              {(service.price !== null || service.price_label) && (
                <div>
                  <p className="text-sm text-zinc-500">Investimento</p>
                  <p className="mt-1 text-2xl font-bold text-white">
                    {service.price_label && <span className="mr-1 text-base font-normal text-zinc-400">{service.price_label}</span>}
                    {service.price !== null && formatCurrency(service.price)}
                  </p>
                </div>
              )}
              <ul className="space-y-2.5 text-sm text-zinc-300">
                {['Projeto sob medida', 'Layout responsivo', 'Boas práticas de segurança', 'Suporte após a entrega'].map((f) => (
                  <li key={f} className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-brand-400" /> {f}
                  </li>
                ))}
              </ul>
              <ButtonLink href={`/orcamento?servico=${service.slug}`} className="w-full">
                Solicitar orçamento <ArrowRight className="h-4 w-4" />
              </ButtonLink>
            </div>
          </aside>
        </div>

        {related.length > 0 && (
          <section className="mt-20" aria-labelledby="relacionados">
            <h2 id="relacionados" className="mb-6 text-2xl font-bold">
              Serviços relacionados
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((s) => (
                <ServiceCard key={s.id} service={s} />
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
