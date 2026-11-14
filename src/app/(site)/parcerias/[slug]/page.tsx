import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, ExternalLink, Tag } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import { getProjectBySlug, getSiteSettings } from '@/lib/data/public';
import { formatDate, safeHref } from '@/lib/utils';

export const revalidate = 60;
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProjectBySlug(slug);
  if (!p) return { title: 'Projeto não encontrado', robots: { index: false } };
  return {
    title: p.client_name ? `${p.client_name} — ${p.title}` : p.title,
    description: p.short_description ?? undefined,
    alternates: { canonical: `/parcerias/${p.slug}` },
    openGraph: p.cover_url ? { images: [p.cover_url] } : undefined,
  };
}

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const [project, settings] = await Promise.all([getProjectBySlug(slug), getSiteSettings()]);
  if (!project) notFound();

  const link = safeHref(project.project_url);
  const paragraphs = (project.description ?? '').split(/\n{2,}/).filter(Boolean);

  return (
    <article className="pb-24 pt-32 sm:pt-40">
      <div className="container max-w-5xl">
        <Link href="/parcerias" className="inline-flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> {settings.partners_page_title}
        </Link>

        <header className="mt-8">
          {project.client_name && <p className="eyebrow">{project.client_name}</p>}
          <h1 className="mt-4 text-balance text-3xl font-bold sm:text-5xl">{project.title}</h1>
          {project.short_description && <p className="mt-5 max-w-3xl text-lg text-zinc-400">{project.short_description}</p>}
          <div className="mt-6 flex flex-wrap items-center gap-4 text-sm text-zinc-400">
            {project.category && (
              <span className="inline-flex items-center gap-1.5">
                <Tag className="h-4 w-4 text-brand-400" /> {project.category}
              </span>
            )}
            {project.project_date && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-brand-400" /> {formatDate(project.project_date, { month: 'long', year: 'numeric' })}
              </span>
            )}
            {link && (
              <ButtonLink href={link} size="sm" external>
                Ver projeto <ExternalLink className="h-4 w-4" />
              </ButtonLink>
            )}
          </div>
        </header>

        {project.cover_url && (
          <div className="relative mt-10 aspect-[16/9] overflow-hidden rounded-3xl border border-white/10">
            <Image src={project.cover_url} alt={project.title} fill priority sizes="(min-width:1024px) 1024px, 100vw" className="object-cover" />
          </div>
        )}

        <div className="mt-12 grid gap-10 lg:grid-cols-[1.4fr_0.6fr]">
          <div>
            {paragraphs.length > 0 && (
              <section>
                <h2 className="mb-4 text-xl font-semibold">Sobre o projeto</h2>
                <div className="prose-bralium">
                  {paragraphs.map((p, i) => (
                    <p key={i}>{p}</p>
                  ))}
                </div>
              </section>
            )}
            {project.result && (
              <section className="card mt-8 border-brand-500/20 bg-brand-500/[0.06] p-6">
                <h2 className="mb-2 text-lg font-semibold">Resultado</h2>
                <p className="leading-relaxed text-zinc-300">{project.result}</p>
              </section>
            )}
          </div>
          {project.technologies.length > 0 && (
            <aside>
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-zinc-400">Tecnologias</h2>
              <ul className="flex flex-wrap gap-2">
                {project.technologies.map((t) => (
                  <li key={t} className="rounded-lg bg-white/5 px-3 py-1.5 text-sm text-zinc-200 ring-1 ring-white/10">
                    {t}
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </div>

        {project.images && project.images.length > 0 && (
          <section className="mt-16" aria-labelledby="galeria">
            <h2 id="galeria" className="mb-6 text-xl font-semibold">
              Galeria
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {project.images.map((img) => (
                <figure key={img.id} className="overflow-hidden rounded-2xl border border-white/10 bg-ink-850">
                  <div className="relative aspect-video">
                    <Image src={img.image_url} alt={img.caption ?? project.title} fill sizes="(min-width:640px) 50vw, 100vw" className="object-cover" loading="lazy" />
                  </div>
                  {img.caption && <figcaption className="px-4 py-3 text-sm text-zinc-400">{img.caption}</figcaption>}
                </figure>
              ))}
            </div>
          </section>
        )}

        <div className="card mt-16 flex flex-col items-center gap-4 p-8 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <h2 className="text-xl font-semibold">Quer um projeto como este?</h2>
            <p className="mt-1 text-sm text-zinc-400">Conte sua ideia e receba uma proposta personalizada.</p>
          </div>
          <ButtonLink href="/orcamento">Solicitar orçamento</ButtonLink>
        </div>
      </div>
    </article>
  );
}
