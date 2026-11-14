import Image from 'next/image';
import Link from 'next/link';
import type { HomeSection, Project } from '@/types';
import { SectionHeading } from '../SectionHeading';

/** Faixa de clientes/parcerias (logos ou nomes), vinda dos projetos ativos. */
export function PartnersSection({ section, projects }: { section: HomeSection; projects: Project[] }) {
  const seen = new Set<string>();
  const partners = projects.filter((p) => {
    const key = (p.client_name ?? p.title).toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const limit = section.content?.limit ?? 6;
  if (!partners.length) return null;

  return (
    <section className="py-14 sm:py-16">
      <div className="container">
        <SectionHeading title={section.title} subtitle={section.subtitle} className="[&_h2]:text-2xl [&_h2]:sm:text-3xl" />
        <ul className="mt-10 flex flex-wrap items-center justify-center gap-4">
          {partners.slice(0, limit).map((p) => (
            <li key={p.id}>
              <Link
                href={`/parcerias/${p.slug}`}
                className="flex h-20 min-w-[180px] items-center justify-center gap-3 rounded-2xl border border-white/[0.07] bg-ink-850/60 px-6 text-zinc-400 transition hover:border-brand-500/40 hover:text-white"
              >
                {p.client_logo_url ? (
                  <Image src={p.client_logo_url} alt={p.client_name ?? p.title} width={140} height={48} className="h-10 w-auto object-contain opacity-80 grayscale transition hover:opacity-100 hover:grayscale-0" />
                ) : (
                  <span className="font-display text-base font-semibold tracking-wide">{p.client_name ?? p.title}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
