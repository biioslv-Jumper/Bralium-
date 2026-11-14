import type { Metadata } from 'next';
import Link from 'next/link';
import { FilterBar } from '@/components/admin/FilterBar';
import { PageHeader } from '@/components/admin/PageHeader';
import { Table, Td } from '@/components/admin/Table';
import { EmptyState } from '@/components/ui/EmptyState';
import { QUOTE_STATUSES } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/utils';
import type { Quote } from '@/types';

export const metadata: Metadata = { title: 'Solicitações de orçamento' };

type Props = { searchParams: Promise<{ q?: string; status?: string }> };

export default async function QuotesPage({ searchParams }: Props) {
  const { q, status } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from('quotes').select('*').order('created_at', { ascending: false }).limit(500);
  if (status && QUOTE_STATUSES.some((s) => s.value === status)) query = query.eq('status', status);
  if (q) {
    const term = q.replace(/[%,()]/g, '');
    query = query.or(`name.ilike.%${term}%,company.ilike.%${term}%,email.ilike.%${term}%,service_name.ilike.%${term}%`);
  }
  const [{ data }, { data: all }] = await Promise.all([query, supabase.from('quotes').select('status')]);
  const quotes = (data ?? []) as Quote[];
  const filters = QUOTE_STATUSES.map((s) => ({ value: s.value, label: s.label, count: (all ?? []).filter((x) => x.status === s.value).length }));

  return (
    <>
      <PageHeader title="Solicitações de orçamento" description="Pedidos enviados pelo formulário do site." />
      <FilterBar basePath="/admin/orcamentos" q={q} placeholder="Buscar por nome, empresa, e-mail ou serviço..." active={status} filters={filters} />
      {quotes.length === 0 ? (
        <EmptyState title="Nenhuma solicitação encontrada" />
      ) : (
        <Table head={['Cliente', 'Serviço', 'Orçamento / prazo', 'Recebido em', 'Status']}>
          {quotes.map((qt) => {
            const st = QUOTE_STATUSES.find((s) => s.value === qt.status);
            return (
              <tr key={qt.id} className={`hover:bg-white/[0.02] ${qt.status === 'novo' ? 'bg-brand-500/[0.04]' : ''}`}>
                <Td>
                  <Link href={`/admin/orcamentos/${qt.id}`} className="font-medium text-white hover:text-brand-200">
                    {qt.name}
                  </Link>
                  <p className="text-xs text-zinc-500">{qt.company ?? qt.email}</p>
                </Td>
                <Td className="text-zinc-400">{qt.service_name ?? '—'}</Td>
                <Td className="text-xs text-zinc-400">
                  {qt.budget_range ?? '—'}
                  <br />
                  {qt.deadline ?? ''}
                </Td>
                <Td className="whitespace-nowrap text-zinc-400">{formatDateTime(qt.created_at)}</Td>
                <Td className="text-right">
                  <Link href={`/admin/orcamentos/${qt.id}`} className={`inline-block rounded-full px-2.5 py-0.5 text-xs ring-1 ring-inset ${st?.tone}`}>
                    {st?.label}
                  </Link>
                </Td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
