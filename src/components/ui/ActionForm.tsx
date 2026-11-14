'use client';

import { useRouter } from 'next/navigation';
import { createContext, startTransition, useActionState, useContext, useEffect, useRef, type FormEvent, type ReactNode } from 'react';
import type { ActionResult } from '@/types';
import { useToast } from './Toast';

const FormErrorsContext = createContext<Record<string, string>>({});
const FormPendingContext = createContext<boolean | null>(null);

export const useFieldError = (name?: string) => {
  const errors = useContext(FormErrorsContext);
  return name ? errors[name] : undefined;
};
export const useFormPending = () => useContext(FormPendingContext);

type ServerAction = (prev: ActionResult | null, formData: FormData) => Promise<ActionResult>;

/**
 * Formulário ligado a uma Server Action: loading, toasts de sucesso/erro,
 * erros por campo e redirecionamento. Os campos NÃO são limpos em caso de
 * erro (enviamos via onSubmit para evitar o reset automático do React 19).
 */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess = false,
  onSuccess,
}: {
  action: ServerAction;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  onSuccess?: (result: ActionResult) => void;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const { toast } = useToast();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (!state) return;
    if (state.message) toast(state.message, state.ok ? 'success' : 'error');
    if (state.ok) {
      if (resetOnSuccess) formRef.current?.reset();
      onSuccess?.(state);
      if (state.redirectTo) router.push(state.redirectTo);
      else router.refresh();
    } else if (state.errors) {
      const first = Object.keys(state.errors)[0];
      const el = first ? formRef.current?.querySelector<HTMLElement>(`[name="${CSS.escape(first)}"]`) : null;
      el?.focus();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const fd = new FormData(e.currentTarget);
    startTransition(() => formAction(fd));
  }

  return (
    <FormPendingContext.Provider value={pending}>
      <FormErrorsContext.Provider value={state && !state.ok ? (state.errors ?? {}) : {}}>
        <form ref={formRef} onSubmit={handleSubmit} className={className} noValidate>
          {children}
        </form>
      </FormErrorsContext.Provider>
    </FormPendingContext.Provider>
  );
}
