import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Mail, MessageCircle, Trash2 } from 'lucide-react';
import { deleteQuote } from '@/app/admin/actions/content';
import { QuoteStatusForm } from '@/components/admin/forms/QuoteStatusForm';
import { PageHeader, Panel } from '@/components/admin/PageHeader';
import { buttonClasses } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime, whatsappLink } from '@/lib/utils';
import type { Quote } from '@/types';

export const metadata: Metadata = { title: 'Solicitação de orçamento' };

export default async function QuoteDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('quotes').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const q = data as Quote;
  const wa = whatsappLink(q.whatsapp, `Olá ${q.name}! Recebemos sua solicitação de orçamento.`);

  const rows: [string, string | null][] = [
    ['Nome', q.name],
    ['Empresa', q.company],
    ['E-mail', q.email],
    ['WhatsApp', q.whatsapp],
    ['Serviço desejado', q.service_name],
    ['Orçamento aproximado', q.budget_range],
    ['Prazo desejado', q.deadline],
    ['Recebido em', formatDateTime(q.created_at)],
  ];

  return (
    <>
      <PageHeader
        title={q.name}
        description={q.company ?? undefined}
        back={{ href: '/admin/orcamentos', label: 'Orçamentos' }}
        actions={
          <>
            <a href={`mailto:${q.email}`} className={buttonClasses('secondary', 'sm')}>
              <Mail className="h-4 w-4" /> E-mail
            </a>
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary', 'sm')}>
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            )}
            <ConfirmButton action={deleteQuote.bind(null, q.id)} variant="danger" title="Excluir solicitação?" confirm="Esta ação não pode ser desfeita." confirmLabel="Excluir">
              <Trash2 className="h-4 w-4" /> Excluir
            </ConfirmButton>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Descrição do projeto">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">{q.description}</p>
          </Panel>
          <Panel title="Dados do cliente">
            <dl className="grid gap-4 sm:grid-cols-2">
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs uppercase tracking-wider text-zinc-500">{k}</dt>
                  <dd className="mt-0.5 break-words text-sm text-white">{v || '—'}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
        <Panel title="Acompanhamento" className="lg:self-start">
          <QuoteStatusForm quote={q} />
        </Panel>
      </div>
    </>
  );
}
