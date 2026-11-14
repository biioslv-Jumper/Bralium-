'use client';

import { Send } from 'lucide-react';
import { useState } from 'react';
import { submitContact } from '@/app/actions/public';
import { ActionForm } from '@/components/ui/ActionForm';
import { Input, Textarea } from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { CheckCircle2 } from 'lucide-react';

export function ContactForm() {
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <div className="card flex flex-col items-center p-10 text-center" role="status">
        <CheckCircle2 className="h-12 w-12 text-emerald-400" />
        <h3 className="mt-4 text-xl font-semibold">Mensagem enviada!</h3>
        <p className="mt-2 text-sm text-zinc-400">Obrigado pelo contato. Responderemos o quanto antes.</p>
        <button onClick={() => setSent(false)} className="mt-6 text-sm font-medium text-brand-300 hover:text-brand-200">
          Enviar outra mensagem
        </button>
      </div>
    );
  }
  return (
    <ActionForm action={submitContact} resetOnSuccess onSuccess={() => setSent(true)} className="card space-y-4 p-6 sm:p-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input name="name" label="Nome" required autoComplete="name" maxLength={120} />
        <Input name="email" type="email" label="E-mail" required autoComplete="email" maxLength={200} />
        <Input name="whatsapp" type="tel" label="WhatsApp" autoComplete="tel" placeholder="(00) 00000-0000" maxLength={30} />
        <Input name="subject" label="Assunto" maxLength={200} />
      </div>
      <Textarea name="message" label="Mensagem" required rows={5} maxLength={5000} />
      {/* Honeypot anti-spam (oculto para humanos) */}
      <div className="hidden" aria-hidden="true">
        <label>
          Não preencha <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <SubmitButton pendingText="Enviando..." className="w-full sm:w-auto">
        Enviar mensagem <Send className="h-4 w-4" />
      </SubmitButton>
    </ActionForm>
  );
}
