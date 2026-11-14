import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Star } from 'lucide-react';
import { truncate } from '@/lib/utils';
import type { Project } from '@/types';

export function ProjectCard({ project, priority = false }: { project: Project; priority?: boolean }) {
  return (
    <article className="card card-hover group relative flex h-full flex-col overflow-hidden">
      <Link href={`/parcerias/${project.slug}`} className="relative block aspect-[16/10] overflow-hidden bg-ink-800" tabIndex={-1} aria-hidden>
        {project.cover_url ? (
          <Image
            src={project.cover_url}
            alt=""
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-500 group-hover:scale-105"
            priority={priority}
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-brand-700/40 via-ink-800 to-ink-900">
            <span className="font-display text-3xl font-bold text-white/80">{(project.client_name ?? project.title).slice(0, 2).toUpperCase()}</span>
          </div>
        )}
        {project.is_featured && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-amber-200 backdrop-blur">
            <Star className="h-3 w-3 fill-current" /> Destaque
          </span>
        )}
      </Link>
      <div className="flex flex-1 flex-col p-6">
        <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
          {project.category && <span className="font-medium uppercase tracking-wider text-brand-300">{project.category}</span>}
        </div>
        {project.client_name && <p className="text-sm text-zinc-500">{project.client_name}</p>}
        <h3 className="mt-0.5 text-lg font-semibold text-white">
          <Link href={`/parcerias/${project.slug}`} className="after:absolute after:inset-0 focus:outline-none">
            <span className="relative">{project.title}</span>
          </Link>
        </h3>
        {project.short_description && <p className="mt-2 text-sm leading-relaxed text-zinc-400">{truncate(project.short_description, 160)}</p>}
        {project.technologies.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5" aria-label="Tecnologias">
            {project.technologies.slice(0, 5).map((t) => (
              <li key={t} className="rounded-md bg-white/5 px-2 py-0.5 text-xs text-zinc-300 ring-1 ring-white/10">
                {t}
              </li>
            ))}
          </ul>
        )}
        <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-brand-300 group-hover:text-brand-200">
          Ver projeto <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
        </span>
      </div>
    </article>
  );
}
