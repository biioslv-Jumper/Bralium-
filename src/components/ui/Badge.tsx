import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type Tone = 'brand' | 'green' | 'red' | 'gray' | 'amber';

const tones: Record<Tone, string> = {
  brand: 'bg-brand-500/15 text-brand-200 ring-brand-500/30',
  green: 'bg-emerald-500/10 text-emerald-300 ring-emerald-500/30',
  red: 'bg-rose-500/10 text-rose-300 ring-rose-500/30',
  gray: 'bg-white/5 text-zinc-300 ring-white/10',
  amber: 'bg-amber-500/10 text-amber-200 ring-amber-500/30',
};

export function Badge({ children, tone = 'gray', className }: { children: ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', tones[tone], className)}>
      {children}
    </span>
  );
}

export function StatusBadge({ active }: { active: boolean }) {
  return <Badge tone={active ? 'green' : 'red'}>{active ? '● Ativo' : '● Inativo'}</Badge>;
}
