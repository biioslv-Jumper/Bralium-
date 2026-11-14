'use client';

import { useState } from 'react';
import { DynamicIcon, ICON_NAMES } from '@/lib/icons';
import { cn } from '@/lib/utils';

export function IconPicker({
  name,
  defaultValue,
  label = 'Ícone',
  onChange,
}: {
  name?: string;
  defaultValue?: string | null;
  label?: string;
  onChange?: (value: string) => void;
}) {
  const [value, setValue] = useState(defaultValue || 'Sparkles');
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const list = ICON_NAMES.filter((n) => n.toLowerCase().includes(query.toLowerCase()));

  return (
    <div className="space-y-1.5">
      <span className="block text-sm font-medium text-zinc-200">{label}</span>
      {name && <input type="hidden" name={name} value={value} />}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="input-base flex items-center gap-3 text-left"
        aria-expanded={open}
      >
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-500/15 text-brand-300">
          <DynamicIcon name={value} className="h-4 w-4" />
        </span>
        <span className="flex-1">{value}</span>
        <span className="text-xs text-zinc-500">{open ? 'Fechar' : 'Alterar'}</span>
      </button>
      {open && (
        <div className="rounded-xl border border-white/10 bg-ink-900 p-3">
          <input value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()} placeholder="Buscar ícone..." className="input-base mb-3 py-1.5" />
          <div className="grid max-h-56 grid-cols-6 gap-1.5 overflow-y-auto sm:grid-cols-8">
            {list.map((n) => (
              <button
                key={n}
                type="button"
                title={n}
                aria-label={n}
                onClick={() => {
                  setValue(n);
                  onChange?.(n);
                  setOpen(false);
                }}
                className={cn(
                  'grid aspect-square place-items-center rounded-lg text-zinc-300 transition hover:bg-brand-500/20 hover:text-white',
                  value === n && 'bg-brand-500/30 text-white ring-1 ring-brand-400',
                )}
              >
                <DynamicIcon name={n} className="h-4 w-4" />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
