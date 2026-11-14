'use client';

import { useOptimistic, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import type { ActionResult } from '@/types';
import { useToast } from '@/components/ui/Toast';
import { cn } from '@/lib/utils';

/** Interruptor que chama uma Server Action imediatamente (UI otimista). */
export function ToggleSwitch({
  checked,
  action,
  label,
  onLabel = 'Ativo',
  offLabel = 'Inativo',
  showText = true,
}: {
  checked: boolean;
  action: (value: boolean) => Promise<ActionResult>;
  label: string;
  onLabel?: string;
  offLabel?: string;
  showText?: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(checked);
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();
  const router = useRouter();

  function toggle() {
    const next = !optimistic;
    startTransition(async () => {
      setOptimistic(next);
      const res = await action(next);
      if (res.message) toast(res.message, res.ok ? 'success' : 'error');
      router.refresh();
    });
  }

  return (
    <button
      type="button"
      role="switch"
      aria-checked={optimistic}
      aria-label={label}
      onClick={(e) => {
        e.preventDefault(); // evita abrir/fechar <details> quando usado dentro de <summary>
        toggle();
      }}
      disabled={pending}
      className="inline-flex items-center gap-2 disabled:opacity-60"
    >
      <span className={cn('relative h-6 w-11 rounded-full transition', optimistic ? 'bg-emerald-500' : 'bg-zinc-700')}>
        <span className={cn('absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition', optimistic && 'translate-x-5')} />
      </span>
      {showText && <span className={cn('text-xs font-medium', optimistic ? 'text-emerald-300' : 'text-zinc-500')}>{optimistic ? onLabel : offLabel}</span>}
    </button>
  );
}
