import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { DynamicIcon } from '@/lib/icons';
import { formatCurrency } from '@/lib/utils';
import type { Service } from '@/types';

export function ServiceCard({ service, showCategory = false }: { service: Service; showCategory?: boolean }) {
  return (
    <Link
      href={`/servicos/${service.slug}`}
      className="card card-hover group relative flex h-full flex-col overflow-hidden p-6"
    >
      <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full bg-brand-500/10 blur-2xl transition group-hover:bg-brand-500/25" aria-hidden />
      <div className="mb-5 flex items-start justify-between">
        <span className="grid h-12 w-12 place-items-center rounded-xl bg-gradient-to-br from-brand-500/25 to-brand-700/10 text-brand-300 ring-1 ring-brand-500/25">
          <DynamicIcon name={service.icon} className="h-6 w-6" />
        </span>
        <ArrowUpRight className="h-5 w-5 text-zinc-600 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand-300" />
      </div>
      {showCategory && service.category && (
        <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-brand-300/80">{service.category.name}</p>
      )}
      <h3 className="text-lg font-semibold text-white">{service.name}</h3>
      {service.short_description && <p className="mt-2 flex-1 text-sm leading-relaxed text-zinc-400">{service.short_description}</p>}
      {(service.price !== null || service.price_label) && (
        <p className="mt-4 text-sm text-zinc-300">
          {service.price_label && <span className="text-zinc-500">{service.price_label} </span>}
          {service.price !== null && <strong className="text-white">{formatCurrency(service.price)}</strong>}
        </p>
      )}
    </Link>
  );
}
