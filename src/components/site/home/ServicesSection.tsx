import { ArrowRight } from 'lucide-react';
import { ButtonLink } from '@/components/ui/Button';
import type { HomeSection, Service } from '@/types';
import { SectionHeading } from '../SectionHeading';
import { ServiceCard } from '../ServiceCard';

export function ServicesSection({ section, services }: { section: HomeSection; services: Service[] }) {
  if (!services.length) return null;
  return (
    <section id="servicos" className="section">
      <div className="container">
        <SectionHeading eyebrow="Serviços" title={section.title} subtitle={section.subtitle} />
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <ServiceCard key={s.id} service={s} showCategory />
          ))}
        </div>
        <div className="mt-10 text-center">
          <ButtonLink href="/servicos" variant="outline">
            Ver todos os serviços <ArrowRight className="h-4 w-4" />
          </ButtonLink>
        </div>
      </div>
    </section>
  );
}
