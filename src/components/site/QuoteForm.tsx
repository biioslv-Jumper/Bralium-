'use client';

import { CheckCircle2, Send } from 'lucide-react';
import { useState } from 'react';
import { submitQuote } from '@/app/actions/public';
import { ActionForm } from '@/components/ui/ActionForm';
import { Input, Select, Textarea } from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { BUDGET_RANGES, DEADLINES } from '@/lib/constants';

export interface QuoteServiceOption {
  id: string;
  name: string;
  slug: string;
  category: string | null;
}

export function QuoteForm({ services, defaultServiceId }: { services: QuoteServiceOption[]; defaultServiceId?: string }) {
  const [sent, setSent] = useState(false);

  const groups = services.reduce<Record<string, QuoteServiceOption[]>>((acc, s) => {
    const key = s.category ?? 'Outros';
    (acc[key] ||= []).push(s);
    return acc;
  }, {});

  if (sent) {
    return (
      <div className="card flex flex-col items-center p-10 text-center" role="status">
        <CheckCircle2 className="h-14 w-14 text-emerald-400" />
        <h2 className="mt-4 text-2xl font-semibold">Solicitação recebida!</h2>
        <p className="mt-2 max-w-md text-zinc-400">
          Obrigado pelo interesse. Nossa equipe vai analisar seu projeto e entrar em contato pelo e-mail ou WhatsApp informado.
        </p>
        <button onClick={() => setSent(false)} className="mt-6 text-sm font-medium text-brand-300 hover:text-brand-200">
          Enviar outra solicitação
        </button>
      </div>
    );
  }

  return (
    <ActionForm action={submitQuote} resetOnSuccess onSuccess={() => setSent(true)} className="card space-y-5 p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input name="name" label="Nome" required autoComplete="name" maxLength={120} />
        <Input name="company" label="Empresa" autoComplete="organization" maxLength={160} />
        <Input name="email" type="email" label="E-mail" required autoComplete="email" maxLength={200} />
        <Input name="whatsapp" type="tel" label="WhatsApp" autoComplete="tel" placeholder="(00) 00000-0000" maxLength={30} />
      </div>
      <Select name="service_id" label="Serviço desejado" defaultValue={defaultServiceId ?? ''}>
        <option value="">Selecione (opcional)</option>
        {Object.entries(groups).map(([group, list]) => (
          <optgroup key={group} label={group}>
            {list.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </optgroup>
        ))}
      </Select>
      <Textarea
        name="description"
        label="Descrição do projeto"
        required
        rows={6}
        maxLength={5000}
        placeholder="Conte o que você precisa: objetivo, funcionalidades, referências..."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select name="budget_range" label="Orçamento aproximado" defaultValue="">
          <option value="">Selecione</option>
          {BUDGET_RANGES.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </Select>
        <Select name="deadline" label="Prazo desejado" defaultValue="">
          <option value="">Selecione</option>
          {DEADLINES.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </Select>
      </div>
      <div className="hidden" aria-hidden="true">
        <label>
          Não preencha <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <p className="text-xs text-zinc-500">Ao enviar, você concorda em ser contatado pela nossa equipe sobre esta solicitação.</p>
      <SubmitButton size="lg" pendingText="Enviando..." className="w-full sm:w-auto">
        Enviar solicitação <Send className="h-4 w-4" />
      </SubmitButton>
    </ActionForm>
  );
}
