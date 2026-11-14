'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition, type ReactNode } from 'react';
import type { ActionResult } from '@/types';
import { Button } from './Button';
import { Modal } from './Modal';
import { Spinner } from './Spinner';
import { useToast } from './Toast';

/**
 * Botão que executa uma Server Action (já com argumentos via .bind),
 * opcionalmente pedindo confirmação antes (ex.: exclusões).
 */
export function ConfirmButton({
  action,
  children,
  confirm,
  title = 'Tem certeza?',
  confirmLabel = 'Confirmar',
  variant = 'ghost',
  size = 'sm',
  className,
  ariaLabel,
}: {
  action: () => Promise<ActionResult>;
  children: ReactNode;
  confirm?: ReactNode;
  title?: string;
  confirmLabel?: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const { toast } = useToast();
  const router = useRouter();

  function run() {
    startTransition(async () => {
      try {
        const result = await action();
        if (result.message) toast(result.message, result.ok ? 'success' : 'error');
        setOpen(false);
        if (result.ok && result.redirectTo) router.push(result.redirectTo);
        else router.refresh();
      } catch {
        toast('Não foi possível concluir a ação. Tente novamente.', 'error');
      }
    });
  }

  return (
    <>
      <Button
        variant={variant}
        size={size}
        className={className}
        disabled={pending}
        aria-label={ariaLabel}
        onClick={() => (confirm ? setOpen(true) : run())}
      >
        {pending && !open ? <Spinner /> : children}
      </Button>
      {confirm && (
        <Modal open={open} onClose={() => !pending && setOpen(false)} title={title}>
          <div className="text-sm text-zinc-400">{confirm}</div>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button variant="danger" onClick={run} disabled={pending}>
              {pending ? <Spinner /> : null} {confirmLabel}
            </Button>
          </div>
        </Modal>
      )}
    </>
  );
}
