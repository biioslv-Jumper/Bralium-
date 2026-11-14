import type { HomeSection, Testimonial } from '@/types';
import { SectionHeading } from '../SectionHeading';
import { TestimonialCard } from '../TestimonialCard';

export function TestimonialsSection({ section, testimonials }: { section: HomeSection; testimonials: Testimonial[] }) {
  if (!testimonials.length) return null;
  return (
    <section className="section border-t border-white/[0.05] bg-ink-900/40">
      <div className="container">
        <SectionHeading eyebrow="Depoimentos" title={section.title} subtitle={section.subtitle} />
        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((t) => (
            <TestimonialCard key={t.id} t={t} />
          ))}
        </div>
      </div>
    </section>
  );
}
