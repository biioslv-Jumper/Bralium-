'use client';

import { updateQuote } from '@/app/admin/actions/content';
import { ActionForm } from '@/components/ui/ActionForm';
import { Select, Textarea } from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { QUOTE_STATUSES } from '@/lib/constants';
import type { Quote } from '@/types';

export function QuoteStatusForm({ quote }: { quote: Quote }) {
  return (
    <ActionForm action={updateQuote.bind(null, quote.id)} className="space-y-4">
      <Select name="status" label="Status" defaultValue={quote.status}>
        {QUOTE_STATUSES.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </Select>
      <Textarea name="admin_notes" label="Anotações internas" rows={5} defaultValue={quote.admin_notes ?? ''} hint="Visível apenas no painel." />
      <SubmitButton className="w-full">Salvar</SubmitButton>
    </ActionForm>
  );
}
