import { ArrowRight } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import type { HomeSection, Project } from '@/types';
import { ProjectCard } from '../ProjectCard';
import { SectionHeading } from '../SectionHeading';

export function FeaturedProjects({ section, projects, partnersTitle }: { section: HomeSection; projects: Project[]; partnersTitle: string }) {
  const featured = projects.filter((p) => p.is_featured);
  const list = (featured.length ? featured : projects).slice(0, section.content?.limit ?? 3);
  if (!list.length) return null;
  return (
    <section className="section">
      <div className="container">
        <SectionHeading eyebrow="Trabalhos realizados" title={section.title} subtitle={section.subtitle} />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
        <div className="mt-10 text-center">
          <ButtonLink href="/parcerias" variant="outline">
            Ver todos em {partnersTitle} <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
