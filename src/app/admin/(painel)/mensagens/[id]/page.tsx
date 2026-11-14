import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Mail, MailOpen, MessageCircle, Trash2 } from 'lucide-react';
import { deleteMessage, setMessageRead } from '@/app/admin/actions/content';
import { PageHeader, Panel } from '@/components/admin/PageHeader';
import { Badge } from '@/components/ui/Badge';
import { buttonClasses } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime, whatsappLink } from '@/lib/utils';
import type { ContactMessage } from '@/types';

export const metadata: Metadata = { title: 'Mensagem' };

export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('contact_messages').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const m = data as ContactMessage;
  const wa = whatsappLink(m.whatsapp);

  return (
    <>
      <PageHeader
        title={m.subject || 'Sem assunto'}
        description={
          <>
            {m.name} · {formatDateTime(m.created_at)} · <Badge tone={m.is_read ? 'gray' : 'brand'}>{m.is_read ? 'Lida' : 'Não lida'}</Badge>
          </>
        }
        back={{ href: '/admin/mensagens', label: 'Mensagens' }}
        actions={
          <>
            <ConfirmButton action={setMessageRead.bind(null, m.id, !m.is_read)} variant="secondary">
              {m.is_read ? <Mail className="h-4 w-4" /> : <MailOpen className="h-4 w-4" />} {m.is_read ? 'Marcar como não lida' : 'Marcar como lida'}
            </ConfirmButton>
            <ConfirmButton action={deleteMessage.bind(null, m.id)} variant="danger" title="Excluir mensagem?" confirm="Esta ação não pode ser desfeita." confirmLabel="Excluir">
              <Trash2 className="h-4 w-4" /> Excluir
            </ConfirmButton>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="Mensagem">
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-300">{m.message}</p>
        </Panel>
        <Panel title="Remetente" className="lg:self-start">
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs uppercase tracking-wider text-zinc-500">Nome</dt>
              <dd className="text-white">{m.name}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-zinc-500">E-mail</dt>
              <dd className="break-all text-white">{m.email}</dd>
            </div>
            {m.whatsapp && (
              <div>
                <dt className="text-xs uppercase tracking-wider text-zinc-500">WhatsApp</dt>
                <dd className="text-white">{m.whatsapp}</dd>
              </div>
            )}
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <a href={`mailto:${m.email}?subject=${encodeURIComponent('Re: ' + (m.subject ?? 'Contato'))}`} className={buttonClasses('primary', 'sm')}>
              <Mail className="h-4 w-4" /> Responder
            </a>
            {wa && (
              <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClasses('secondary', 'sm')}>
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}
