import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { deleteProject, toggleProject } from '@/app/admin/actions/projects';
import { FilterBar } from '@/components/admin/FilterBar';
import { PageHeader } from '@/components/admin/PageHeader';
import { PartnersToggle } from '@/components/admin/PartnersToggle';
import { Table, Td } from '@/components/admin/Table';
import { ToggleSwitch } from '@/components/admin/ToggleSwitch';
import { buttonClasses } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { createClient } from '@/lib/supabase/server';
import { formatDate } from '@/lib/utils';
import type { Project } from '@/types';

export const metadata: Metadata = { title: 'Projetos / Parcerias' };

type Props = { searchParams: Promise<{ q?: string; status?: string }> };

export default async function ProjectsAdminPage({ searchParams }: Props) {
  const { q, status } = await searchParams;
  const supabase = await createClient();
  let query = supabase.from('projects').select('*').order('sort_order').order('created_at', { ascending: false });
  if (q) query = query.or(`title.ilike.%${q.replace(/[%,()]/g, '')}%,client_name.ilike.%${q.replace(/[%,()]/g, '')}%`);
  if (status === 'ativos') query = query.eq('is_active', true);
  if (status === 'inativos') query = query.eq('is_active', false);
  if (status === 'destaque') query = query.eq('is_featured', true);

  const [{ data, error }, { data: settings }] = await Promise.all([
    query,
    supabase.from('site_settings').select('partners_page_enabled').eq('id', 1).maybeSingle(),
  ]);
  const projects = (data ?? []) as Project[];

  return (
    <>
      <PageHeader
        title="Projetos / Parcerias"
        description="Trabalhos exibidos na página de Parcerias e na Home."
        actions={
          <Link href="/admin/projetos/novo" className={buttonClasses('primary', 'sm')}>
            <Plus className="h-4 w-4" /> Adicionar projeto
          </Link>
        }
      />
      <div className="mb-6">
        <PartnersToggle enabled={settings?.partners_page_enabled ?? false} />
      </div>
      <FilterBar
        basePath="/admin/projetos"
        q={q}
        placeholder="Buscar por projeto ou cliente..."
        active={status}
        filters={[
          { value: 'ativos', label: 'Ativos' },
          { value: 'inativos', label: 'Inativos' },
          { value: 'destaque', label: 'Em destaque' },
        ]}
      />
      {error && <p className="mb-4 text-sm text-rose-400">Erro ao carregar projetos.</p>}
      {projects.length === 0 ? (
        <EmptyState
          title="Nenhum projeto encontrado"
          description="Adicione o primeiro trabalho realizado pela empresa."
          action={
            <Link href="/admin/projetos/novo" className={buttonClasses('primary', 'sm')}>
              <Plus className="h-4 w-4" /> Adicionar projeto
            </Link>
          }
        />
      ) : (
        <Table head={['Projeto', 'Categoria', 'Data', 'Status', 'Destaque', 'Ações']}>
          {projects.map((p) => (
            <tr key={p.id} className="hover:bg-white/[0.02]">
              <Td>
                <div className="flex items-center gap-3">
                  <div className="relative h-11 w-16 shrink-0 overflow-hidden rounded-lg bg-ink-800">
                    {p.cover_url && <Image src={p.cover_url} alt="" fill sizes="64px" className="object-cover" />}
                  </div>
                  <div className="min-w-0">
                    <Link href={`/admin/projetos/${p.id}`} className="font-medium text-white hover:text-brand-200">
                      {p.title}
                    </Link>
                    <p className="truncate text-xs text-zinc-500">{p.client_name ?? '—'}</p>
                  </div>
                </div>
              </Td>
              <Td className="text-zinc-400">{p.category ?? '—'}</Td>
              <Td className="whitespace-nowrap text-zinc-400">{formatDate(p.project_date) || '—'}</Td>
              <Td>
                <ToggleSwitch checked={p.is_active} action={toggleProject.bind(null, p.id, 'is_active')} label={`Ativar ${p.title}`} />
              </Td>
              <Td>
                <ToggleSwitch
                  checked={p.is_featured}
                  action={toggleProject.bind(null, p.id, 'is_featured')}
                  label={`Destacar ${p.title}`}
                  onLabel="Sim"
                  offLabel="Não"
                />
              </Td>
              <Td className="text-right">
                <div className="flex justify-end gap-1">
                  {p.is_featured && <Star className="mr-1 mt-2.5 h-4 w-4 fill-amber-400 text-amber-400" aria-label="Em destaque" />}
                  <Link href={`/admin/projetos/${p.id}`} className={buttonClasses('ghost', 'sm')} aria-label={`Editar ${p.title}`}>
                    <Pencil className="h-4 w-4" />
                  </Link>
                  <ConfirmButton
                    action={deleteProject.bind(null, p.id)}
                    title="Excluir projeto?"
                    confirm={
                      <>
                        O projeto <strong className="text-white">{p.title}</strong> e suas imagens serão removidos permanentemente. Para apenas ocultar, desative-o.
                      </>
                    }
                    confirmLabel="Excluir"
                    ariaLabel={`Excluir ${p.title}`}
                  >
                    <Trash2 className="h-4 w-4 text-rose-400" />
                  </ConfirmButton>
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
