import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PageHero } from '@/components/site/PageHero';
import { ProjectCard } from '@/components/site/ProjectCard';
import { getProjects, getSiteSettings } from '@/lib/data/public';

export const revalidate = 60;

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  return {
    title: s.partners_page_title,
    description: s.partners_page_subtitle ?? undefined,
    alternates: { canonical: '/parcerias' },
    robots: s.partners_page_enabled ? undefined : { index: false },
  };
}

export default async function PartnersPage() {
  const settings = await getSiteSettings();
  // Página desativada no painel => 404 (o banco também não retorna projetos).
  if (!settings.partners_page_enabled) notFound();

  const projects = await getProjects();
  const categories = Array.from(new Set(projects.map((p) => p.category).filter(Boolean))) as string[];

  return (
    <>
      <PageHero eyebrow="Trabalhos realizados" title={settings.partners_page_title} subtitle={settings.partners_page_subtitle} />
      <section className="container pb-24">
        {categories.length > 1 && (
          <p className="mb-8 text-center text-sm text-zinc-500">
            Categorias: <span className="text-zinc-300">{categories.join(' · ')}</span>
          </p>
        )}
        {projects.length === 0 ? (
          <p className="py-16 text-center text-zinc-400">Em breve publicaremos nossos projetos aqui.</p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p, i) => (
              <ProjectCard key={p.id} project={p} priority={i < 3} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
