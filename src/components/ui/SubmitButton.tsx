'use client';

import { useFormStatus } from 'react-dom';
import type { ReactNode } from 'react';
import { Button } from './Button';
import { Spinner } from './Spinner';
import { useFormPending } from './ActionForm';

export function SubmitButton({
  children,
  pendingText = 'Salvando...',
  variant = 'primary',
  size = 'md',
  className,
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const status = useFormStatus();
  const ctxPending = useFormPending();
  const pending = ctxPending ?? status.pending;
  return (
    <Button type="submit" disabled={pending} aria-busy={pending} variant={variant} size={size} className={className}>
      {pending ? (
        <>
          <Spinner /> {pendingText}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
