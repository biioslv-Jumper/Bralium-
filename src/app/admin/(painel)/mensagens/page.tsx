import type { Metadata } from 'next';
import Link from 'next/link';
import { Mail, MailOpen, Trash2 } from 'lucide-react';
import { deleteMessage, setMessageRead } from '@/app/admin/actions/content';
import { FilterBar } from '@/components/admin/FilterBar';
import { PageHeader } from '@/components/admin/PageHeader';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime, truncate } from '@/lib/utils';
import type { ContactMessage } from '@/types';

export const metadata: Metadata = { title: 'Mensagens' };

type Props = { searchParams: Promise<{ q?: string; status?: string }> };

export default async function MessagesPage({ searchParams }: Props) {
  const { q, status } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from('contact_messages').select('*').order('created_at', { ascending: false }).limit(500);
  if (status === 'nao-lidas') query = query.eq('is_read', false);
  if (status === 'lidas') query = query.eq('is_read', true);
  if (q) {
    const term = q.replace(/[%,()]/g, '');
    query = query.or(`name.ilike.%${term}%,email.ilike.%${term}%,subject.ilike.%${term}%,message.ilike.%${term}%`);
  }
  const { data } = await query;
  const messages = (data ?? []) as ContactMessage[];

  return (
    <>
      <PageHeader title="Mensagens" description="Mensagens enviadas pelo formulário de contato." />
      <FilterBar
        basePath="/admin/mensagens"
        q={q}
        placeholder="Buscar mensagens..."
        active={status}
        filters={[
          { value: 'nao-lidas', label: 'Não lidas' },
          { value: 'lidas', label: 'Lidas' },
        ]}
      />
      {messages.length === 0 ? (
        <EmptyState title="Nenhuma mensagem" />
      ) : (
        <ul className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.07] bg-ink-900/70">
          {messages.map((m) => (
            <li key={m.id} className={`flex items-start gap-3 p-4 ${m.is_read ? '' : 'bg-brand-500/[0.05]'}`}>
              <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${m.is_read ? 'bg-transparent' : 'bg-brand-400'}`} aria-label={m.is_read ? 'Lida' : 'Não lida'} />
              <Link href={`/admin/mensagens/${m.id}`} className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <p className={`truncate ${m.is_read ? 'text-zinc-300' : 'font-semibold text-white'}`}>{m.name}</p>
                  <span className="text-xs text-zinc-500">{formatDateTime(m.created_at)}</span>
                </div>
                <p className="truncate text-sm text-zinc-400">{m.subject || 'Sem assunto'}</p>
                <p className="truncate text-xs text-zinc-500">{truncate(m.message, 120)}</p>
              </Link>
              <div className="flex shrink-0 gap-0.5">
                <ConfirmButton action={setMessageRead.bind(null, m.id, !m.is_read)} ariaLabel={m.is_read ? 'Marcar como não lida' : 'Marcar como lida'}>
                  {m.is_read ? <Mail className="h-4 w-4" /> : <MailOpen className="h-4 w-4" />}
                </ConfirmButton>
                <ConfirmButton action={deleteMessage.bind(null, m.id)} title="Excluir mensagem?" confirm="Esta ação não pode ser desfeita." confirmLabel="Excluir" ariaLabel="Excluir">
                  <Trash2 className="h-4 w-4 text-rose-400" />
                </ConfirmButton>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
