import { Search } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

/** Barra de busca/filtros baseada em querystring (funciona sem JS). */
export function FilterBar({
  basePath,
  q,
  placeholder = 'Buscar...',
  filters,
  active,
  paramName = 'status',
}: {
  basePath: string;
  q?: string;
  placeholder?: string;
  filters?: { value: string; label: string; count?: number }[];
  active?: string;
  paramName?: string;
}) {
  const href = (value?: string) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (value) p.set(paramName, value);
    const s = p.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  return (
    <div className="mb-5 space-y-3">
      <form action={basePath} method="get" className="relative" role="search">
        {active && <input type="hidden" name={paramName} value={active} />}
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input name="q" defaultValue={q} placeholder={placeholder} className="input-base pl-10" aria-label={placeholder} />
      </form>
      {filters && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <Link href={href()} className={chip(!active)}>
            Todos
          </Link>
          {filters.map((f) => (
            <Link key={f.value} href={href(f.value)} className={chip(active === f.value)}>
              {f.label}
              {f.count !== undefined && <span className="ml-1.5 text-xs opacity-70">{f.count}</span>}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

const chip = (on: boolean) =>
  cn(
    'inline-flex shrink-0 items-center rounded-full px-3.5 py-1.5 text-sm ring-1 ring-inset transition',
    on ? 'bg-brand-500/20 text-white ring-brand-500/40' : 'text-zinc-400 ring-white/10 hover:text-white',
  );
