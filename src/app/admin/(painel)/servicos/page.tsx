import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowDown, ArrowUp, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { deleteService, moveService, toggleService } from '@/app/admin/actions/services';
import { FilterBar } from '@/components/admin/FilterBar';
import { PageHeader } from '@/components/admin/PageHeader';
import { Table, Td } from '@/components/admin/Table';
import { ToggleSwitch } from '@/components/admin/ToggleSwitch';
import { buttonClasses } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { DynamicIcon } from '@/lib/icons';
import { createClient } from '@/lib/supabase/server';
import { formatCurrency } from '@/lib/utils';
import type { Service, ServiceCategory } from '@/types';

export const metadata: Metadata = { title: 'Serviços' };

type Props = { searchParams: Promise<{ q?: string; categoria?: string }> };

export default async function ServicesAdminPage({ searchParams }: Props) {
  const { q, categoria } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from('services').select('*, category:service_categories(id, name, slug)').order('sort_order');
  if (q) query = query.ilike('name', `%${q.replace(/[%,()]/g, '')}%`);
  if (categoria === 'sem') query = query.is('category_id', null);
  else if (categoria) query = query.eq('category_id', categoria);

  const [{ data }, { data: cats }] = await Promise.all([query, supabase.from('service_categories').select('*').order('sort_order')]);
  const services = (data ?? []) as Service[];
  const categories = (cats ?? []) as ServiceCategory[];

  // Agrupa por categoria na ordem das categorias
  const groups = [
    ...categories.map((c) => ({ id: c.id, name: c.name, items: services.filter((s) => s.category_id === c.id) })),
    { id: 'sem', name: 'Sem categoria', items: services.filter((s) => !s.category_id) },
  ].filter((g) => g.items.length);

  return (
    <>
      <PageHeader
        title="Serviços"
        description={`${services.length} serviço(s). Novos serviços aparecem no site sem alterar código.`}
        actions={
          <>
            <Link href="/admin/servicos/categorias" className={buttonClasses('secondary', 'sm')}>
              <FolderTree className="h-4 w-4" /> Categorias
            </Link>
            <Link href="/admin/servicos/novo" className={buttonClasses('primary', 'sm')}>
              <Plus className="h-4 w-4" /> Adicionar serviço
            </Link>
          </>
        }
      />
      <FilterBar
        basePath="/admin/servicos"
        q={q}
        placeholder="Buscar serviço..."
        paramName="categoria"
        active={categoria}
        filters={[...categories.map((c) => ({ value: c.id, label: c.name })), { value: 'sem', label: 'Sem categoria' }]}
      />
      {groups.length === 0 ? (
        <EmptyState title="Nenhum serviço encontrado" action={<Link href="/admin/servicos/novo" className={buttonClasses('primary', 'sm')}>Adicionar serviço</Link>} />
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.id}>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-zinc-400">{g.name}</h2>
              <Table head={['Serviço', 'Preço', 'Ordem', 'Status', 'Destaque', 'Ações']}>
                {g.items.map((s) => (
                  <tr key={s.id} className="hover:bg-white/[0.02]">
                    <Td>
                      <div className="flex items-center gap-3">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-500/15 text-brand-300">
                          <DynamicIcon name={s.icon} className="h-4 w-4" />
                        </span>
                        <div className="min-w-0">
                          <Link href={`/admin/servicos/${s.id}`} className="font-medium text-white hover:text-brand-200">
                            {s.name}
                          </Link>
                          <p className="max-w-xs truncate text-xs text-zinc-500">{s.short_description}</p>
                        </div>
                      </div>
                    </Td>
                    <Td className="whitespace-nowrap text-zinc-400">
                      {s.price !== null ? `${s.price_label ? s.price_label + ' ' : ''}${formatCurrency(s.price)}` : s.price_label || '—'}
                    </Td>
                    <Td>
                      <div className="flex items-center gap-0.5">
                        <ConfirmButton action={moveService.bind(null, s.id, 'up')} ariaLabel="Subir">
                          <ArrowUp className="h-4 w-4" />
                        </ConfirmButton>
                        <ConfirmButton action={moveService.bind(null, s.id, 'down')} ariaLabel="Descer">
                          <ArrowDown className="h-4 w-4" />
                        </ConfirmButton>
                      </div>
                    </Td>
                    <Td>
                      <ToggleSwitch checked={s.is_active} action={toggleService.bind(null, s.id, 'is_active')} label={`Ativar ${s.name}`} />
                    </Td>
                    <Td>
                      <ToggleSwitch checked={s.is_featured} action={toggleService.bind(null, s.id, 'is_featured')} label={`Destacar ${s.name}`} onLabel="Sim" offLabel="Não" />
                    </Td>
                    <Td className="text-right">
                      <div className="flex justify-end gap-1">
                        <Link href={`/admin/servicos/${s.id}`} className={buttonClasses('ghost', 'sm')} aria-label={`Editar ${s.name}`}>
                          <Pencil className="h-4 w-4" />
                        </Link>
                        <ConfirmButton
                          action={deleteService.bind(null, s.id)}
                          title="Excluir serviço?"
                          confirm={<>O serviço <strong className="text-white">{s.name}</strong> será removido. Para apenas ocultar, desative-o.</>}
                          confirmLabel="Excluir"
                          ariaLabel={`Excluir ${s.name}`}
                        >
                          <Trash2 className="h-4 w-4 text-rose-400" />
                        </ConfirmButton>
                      </div>
                    </Td>
                  </tr>
                ))}
              </Table>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
