import type { Metadata } from 'next';
import Link from 'next/link';
import { FolderKanban, Layers, Mail, Plus, ReceiptText, type LucideIcon } from 'lucide-react';
import { PageHeader, Panel } from '@/components/admin/PageHeader';
import { PartnersToggle } from '@/components/admin/PartnersToggle';
import { buttonClasses } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { QUOTE_STATUSES } from '@/lib/constants';
import { createClient } from '@/lib/supabase/server';
import { formatDateTime } from '@/lib/utils';

export const metadata: Metadata = { title: 'Dashboard' };

export default async function DashboardPage() {
  const supabase = await createClient();
  const count = (table: string, filter?: [string, boolean | string]) => {
    let q = supabase.from(table).select('id', { count: 'exact', head: true });
    if (filter) q = q.eq(filter[0], filter[1]);
    return q.then((r) => r.count ?? 0);
  };

  const since = new Date();
  since.setMonth(since.getMonth() - 5, 1);
  since.setHours(0, 0, 0, 0);

  const [projects, projectsActive, services, servicesActive, messages, unread, quotesTotal, settings, quotesRecent, msgsRecent, latestQuotes] =
    await Promise.all([
      count('projects'),
      count('projects', ['is_active', true]),
      count('services'),
      count('services', ['is_active', true]),
      count('contact_messages'),
      count('contact_messages', ['is_read', false]),
      count('quotes'),
      supabase.from('site_settings').select('partners_page_enabled').eq('id', 1).maybeSingle(),
      supabase.from('quotes').select('status, created_at').gte('created_at', since.toISOString()),
      supabase.from('contact_messages').select('created_at').gte('created_at', since.toISOString()),
      supabase.from('quotes').select('id, name, company, service_name, status, created_at').order('created_at', { ascending: false }).limit(5),
    ]);

  // Contagem de orçamentos por status (todos os registros)
  const { data: allStatuses } = await supabase.from('quotes').select('status');
  const byStatus = QUOTE_STATUSES.map((s) => ({ ...s, count: (allStatuses ?? []).filter((q) => q.status === s.value).length }));
  const maxStatus = Math.max(1, ...byStatus.map((s) => s.count));

  // Últimos 6 meses
  const months = Array.from({ length: 6 }).map((_, i) => {
    const d = new Date(since);
    d.setMonth(since.getMonth() + i);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', ''), quotes: 0, messages: 0 };
  });
  const monthKey = (iso: string) => {
    const d = new Date(iso);
    return `${d.getFullYear()}-${d.getMonth()}`;
  };
  for (const q of quotesRecent.data ?? []) {
    const m = months.find((x) => x.key === monthKey(q.created_at));
    if (m) m.quotes++;
  }
  for (const msg of msgsRecent.data ?? []) {
    const m = months.find((x) => x.key === monthKey(msg.created_at));
    if (m) m.messages++;
  }
  const maxMonth = Math.max(1, ...months.map((m) => Math.max(m.quotes, m.messages)));
  const newQuotes = byStatus.find((s) => s.value === 'novo')?.count ?? 0;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description="Visão geral do site e dos contatos recebidos."
        actions={
          <>
            <Link href="/admin/projetos/novo" className={buttonClasses('secondary', 'sm')}>
              <Plus className="h-4 w-4" /> Projeto
            </Link>
            <Link href="/admin/servicos/novo" className={buttonClasses('primary', 'sm')}>
              <Plus className="h-4 w-4" /> Serviço
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat href="/admin/projetos" icon={FolderKanban} label="Projetos" value={projects} detail={`${projectsActive} ativos`} />
        <Stat href="/admin/servicos" icon={Layers} label="Serviços" value={services} detail={`${servicesActive} ativos`} />
        <Stat href="/admin/mensagens" icon={Mail} label="Mensagens" value={messages} detail={`${unread} não lidas`} highlight={unread > 0} />
        <Stat href="/admin/orcamentos" icon={ReceiptText} label="Solicitações de orçamento" value={quotesTotal} detail={`${newQuotes} novas`} highlight={newQuotes > 0} />
      </div>

      <div className="mt-6">
        <PartnersToggle enabled={settings.data?.partners_page_enabled ?? false} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Contatos nos últimos 6 meses">
          <div className="flex h-48 items-end gap-3" role="img" aria-label="Gráfico de orçamentos e mensagens por mês">
            {months.map((m) => (
              <div key={m.key} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex h-40 w-full items-end justify-center gap-1">
                  <div className="w-1/2 max-w-5 rounded-t bg-brand-500" style={{ height: `${(m.quotes / maxMonth) * 100}%` }} title={`${m.quotes} orçamentos`} />
                  <div className="w-1/2 max-w-5 rounded-t bg-zinc-500" style={{ height: `${(m.messages / maxMonth) * 100}%` }} title={`${m.messages} mensagens`} />
                </div>
                <span className="text-xs capitalize text-zinc-500">{m.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 flex gap-4 text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-brand-500" /> Orçamentos
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-zinc-500" /> Mensagens
            </span>
          </div>
        </Panel>

        <Panel title="Orçamentos por status">
          <ul className="space-y-3">
            {byStatus.map((s) => (
              <li key={s.value}>
                <Link href={`/admin/orcamentos?status=${s.value}`} className="group block">
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-zinc-300 group-hover:text-white">{s.label}</span>
                    <span className="font-medium text-white">{s.count}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-white/5">
                    <div className="h-full rounded-full bg-gradient-to-r from-brand-700 to-brand-400" style={{ width: `${(s.count / maxStatus) * 100}%` }} />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>

      <Panel title="Últimas solicitações de orçamento" className="mt-6">
        {latestQuotes.data?.length ? (
          <ul className="divide-y divide-white/[0.05]">
            {latestQuotes.data.map((q) => {
              const st = QUOTE_STATUSES.find((s) => s.value === q.status);
              return (
                <li key={q.id}>
                  <Link href={`/admin/orcamentos/${q.id}`} className="flex flex-col gap-1 py-3 hover:text-white sm:flex-row sm:items-center sm:justify-between">
                    <span>
                      <span className="font-medium text-white">{q.name}</span>
                      {q.company && <span className="text-zinc-500"> · {q.company}</span>}
                      <span className="block text-xs text-zinc-500">{q.service_name ?? 'Serviço não informado'}</span>
                    </span>
                    <span className="flex items-center gap-3 text-xs text-zinc-500">
                      {formatDateTime(q.created_at)}
                      <span className={`rounded-full px-2.5 py-0.5 ring-1 ring-inset ${st?.tone}`}>{st?.label}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-zinc-500">Nenhuma solicitação ainda.</p>
        )}
      </Panel>

      <p className="mt-6 text-xs text-zinc-600">
        Visitantes: ative o <Badge tone="gray">Vercel Analytics</Badge> ou outra ferramenta de analytics para acompanhar acessos (veja o README).
      </p>
    </>
  );
}

function Stat({ href, icon: Icon, label, value, detail, highlight }: { href: string; icon: LucideIcon; label: string; value: number; detail: string; highlight?: boolean }) {
  return (
    <Link href={href} className="rounded-2xl border border-white/[0.07] bg-ink-900/70 p-5 transition hover:border-brand-500/40">
      <div className="flex items-center justify-between">
        <span className="text-sm text-zinc-400">{label}</span>
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
          <Icon className="h-[18px] w-[18px]" />
        </span>
      </div>
      <p className="mt-3 font-display text-3xl font-bold text-white">{value}</p>
      <p className={`mt-1 text-xs ${highlight ? 'font-medium text-brand-300' : 'text-zinc-500'}`}>{detail}</p>
    </Link>
  );
}
