'use client';

import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { useFieldError } from './ActionForm';

interface FieldWrapProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string;
  id: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}

function FieldWrap({ label, hint, error, id, required, className, children }: FieldWrapProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-zinc-200">
          {label} {required && <span className="text-brand-400">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs text-rose-400">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-zinc-500">{hint}</p>
      ) : null}
    </div>
  );
}

type Common = { label?: ReactNode; hint?: ReactNode; wrapperClassName?: string };

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & Common>(function Input(
  { label, hint, wrapperClassName, className, id, name, required, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const error = useFieldError(name);
  return (
    <FieldWrap label={label} hint={hint} error={error} id={fid} required={required} className={wrapperClassName}>
      <input
        ref={ref}
        id={fid}
        name={name}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${fid}-error` : undefined}
        className={cn('input-base', error && 'border-rose-500/70', className)}
        {...props}
      />
    </FieldWrap>
  );
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & Common>(function Textarea(
  { label, hint, wrapperClassName, className, id, name, required, rows = 4, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const error = useFieldError(name);
  return (
    <FieldWrap label={label} hint={hint} error={error} id={fid} required={required} className={wrapperClassName}>
      <textarea
        ref={ref}
        id={fid}
        name={name}
        rows={rows}
        required={required}
        aria-invalid={Boolean(error)}
        className={cn('input-base resize-y', error && 'border-rose-500/70', className)}
        {...props}
      />
    </FieldWrap>
  );
});

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & Common>(function Select(
  { label, hint, wrapperClassName, className, id, name, required, children, ...props },
  ref,
) {
  const auto = useId();
  const fid = id ?? auto;
  const error = useFieldError(name);
  return (
    <FieldWrap label={label} hint={hint} error={error} id={fid} required={required} className={wrapperClassName}>
      <select
        ref={ref}
        id={fid}
        name={name}
        required={required}
        aria-invalid={Boolean(error)}
        className={cn('input-base appearance-none bg-[length:16px] bg-[right_0.75rem_center] bg-no-repeat pr-10', error && 'border-rose-500/70', className)}
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%23a1a1aa' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e\")",
        }}
        {...props}
      >
        {children}
      </select>
    </FieldWrap>
  );
});

/** Interruptor ativo/inativo baseado em checkbox nativo (funciona sem JS). */
export function Switch({
  name,
  label,
  description,
  defaultChecked,
  checked,
  onChange,
  disabled,
}: {
  name?: string;
  label: ReactNode;
  description?: ReactNode;
  defaultChecked?: boolean;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-white/[0.07] bg-ink-900/60 p-4">
      <span>
        <span className="block text-sm font-medium text-white">{label}</span>
        {description && <span className="mt-0.5 block text-xs text-zinc-500">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input
          id={id}
          type="checkbox"
          name={name}
          defaultChecked={defaultChecked}
          checked={checked}
          disabled={disabled}
          onChange={onChange ? (e) => onChange(e.target.checked) : undefined}
          className="peer sr-only"
        />
        <span className="h-6 w-11 rounded-full bg-zinc-700 transition peer-checked:bg-emerald-500 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 peer-disabled:opacity-50" />
        <span className="pointer-events-none absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
