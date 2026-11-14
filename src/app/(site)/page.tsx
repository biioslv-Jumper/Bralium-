import { CtaSection } from '@/components/site/home/CtaSection';
import { Differentials } from '@/components/site/home/Differentials';
import { FeaturedProjects } from '@/components/site/home/FeaturedProjects';
import { Hero } from '@/components/site/home/Hero';
import { PartnersSection } from '@/components/site/home/PartnersSection';
import { ServicesSection } from '@/components/site/home/ServicesSection';
import { TestimonialsSection } from '@/components/site/home/TestimonialsSection';
import { ContactForm } from '@/components/site/ContactForm';
import { ContactInfo } from '@/components/site/ContactInfo';
import { SectionHeading } from '@/components/site/SectionHeading';
import {
  getFeaturedServices,
  getHomeSections,
  getProjects,
  getSiteSettings,
  getTestimonials,
} from '@/lib/data/public';
import type { HomeSection, HomeSectionKey } from '@/types';

export const revalidate = 60;

export default async function HomePage() {
  const [sections, settings] = await Promise.all([getHomeSections(), getSiteSettings()]);
  const partnersOn = settings.partners_page_enabled;

  const [services, projects, testimonials] = await Promise.all([
    sections.services ? getFeaturedServices(sections.services.content?.limit ?? 6) : Promise.resolve([]),
    partnersOn && (sections.partners || sections.featured_projects) ? getProjects() : Promise.resolve([]),
    sections.testimonials ? getTestimonials() : Promise.resolve([]),
  ]);

  // Ordem definida no painel (sort_order). Seções desativadas não vêm do banco.
  const ordered = (Object.values(sections) as (HomeSection | undefined)[])
    .filter((s): s is HomeSection => Boolean(s))
    .sort((a, b) => a.sort_order - b.sort_order);

  const render: Record<HomeSectionKey, (s: HomeSection) => React.ReactNode> = {
    hero: (s) => <Hero section={s} />,
    services: (s) => <ServicesSection section={s} services={services} />,
    differentials: (s) => <Differentials section={s} />,
    partners: (s) => (partnersOn ? <PartnersSection section={s} projects={projects} /> : null),
    featured_projects: (s) =>
      partnersOn ? <FeaturedProjects section={s} projects={projects} partnersTitle={settings.partners_page_title} /> : null,
    testimonials: (s) => <TestimonialsSection section={s} testimonials={testimonials} />,
    cta: (s) => <CtaSection section={s} />,
    contact: (s) => (
      <section id="contato" className="section">
        <div className="container grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="space-y-8">
            <SectionHeading eyebrow="Contato" title={s.title} subtitle={s.subtitle} align="left" />
            <ContactInfo settings={settings} />
          </div>
          <ContactForm />
        </div>
      </section>
    ),
  };

  if (!ordered.length) {
    return (
      <section className="container pb-24 pt-40 text-center">
        <h1 className="text-4xl font-bold">{settings.company_name}</h1>
        <p className="mt-4 text-zinc-400">Conteúdo em configuração. Ative as seções da Home no painel administrativo.</p>
      </section>
    );
  }

  return (
    <>
      {!sections.hero && <div className="h-20" aria-hidden />}
      {ordered.map((s) => (
        <div key={s.key}>{render[s.key](s)}</div>
      ))}
    </>
  );
}
