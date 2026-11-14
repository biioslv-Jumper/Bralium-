import Image from 'next/image';
import { Quote, Star } from 'lucide-react';
import type { Testimonial } from '@/types';

export function TestimonialCard({ t }: { t: Testimonial }) {
  return (
    <figure className="card flex h-full flex-col p-6">
      <Quote className="h-8 w-8 text-brand-500/60" aria-hidden />
      <div className="mt-3 flex gap-0.5" aria-label={`Avaliação: ${t.rating} de 5`}>
        {Array.from({ length: 5 }).map((_, i) => (
          <Star key={i} className={`h-4 w-4 ${i < t.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-700'}`} aria-hidden />
        ))}
      </div>
      <blockquote className="mt-4 flex-1 text-sm leading-relaxed text-zinc-300">“{t.content}”</blockquote>
      <figcaption className="mt-6 flex items-center gap-3">
        {t.photo_url ? (
          <Image src={t.photo_url} alt="" width={44} height={44} className="h-11 w-11 rounded-full object-cover ring-2 ring-brand-500/30" />
        ) : (
          <span className="grid h-11 w-11 place-items-center rounded-full bg-brand-500/20 font-semibold text-brand-200">{t.name.charAt(0)}</span>
        )}
        <span>
          <span className="block text-sm font-semibold text-white">{t.name}</span>
          <span className="block text-xs text-zinc-500">{[t.role, t.company].filter(Boolean).join(' · ')}</span>
        </span>
      </figcaption>
    </figure>
  );
}
