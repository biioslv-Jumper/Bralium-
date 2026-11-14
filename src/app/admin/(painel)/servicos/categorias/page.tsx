import type { Metadata } from 'next';
import Link from 'next/link';
import { Pencil, Trash2 } from 'lucide-react';
import { deleteCategory, toggleCategory } from '@/app/admin/actions/services';
import { CategoryForm } from '@/components/admin/forms/CategoryForm';
import { PageHeader, Panel } from '@/components/admin/PageHeader';
import { ToggleSwitch } from '@/components/admin/ToggleSwitch';
import { buttonClasses } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { DynamicIcon } from '@/lib/icons';
import { createClient } from '@/lib/supabase/server';
import type { ServiceCategory } from '@/types';

export const metadata: Metadata = { title: 'Categorias de serviços' };

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ editar?: string }> }) {
  const { editar } = await searchParams;
  const supabase = await createClient();
  const [{ data }, { data: svc }] = await Promise.all([
    supabase.from('service_categories').select('*').order('sort_order'),
    supabase.from('services').select('category_id'),
  ]);
  const categories = (data ?? []) as ServiceCategory[];
  const counts = new Map<string, number>();
  for (const s of svc ?? []) if (s.category_id) counts.set(s.category_id, (counts.get(s.category_id) ?? 0) + 1);
  const editing = categories.find((c) => c.id === editar) ?? null;

  return (
    <>
      <PageHeader title="Categorias de serviços" back={{ href: '/admin/servicos', label: 'Serviços' }} />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <ul className="space-y-2">
          {categories.map((c) => (
            <li key={c.id} className={`flex items-center gap-3 rounded-xl border p-3 ${c.id === editar ? 'border-brand-500/50 bg-brand-500/5' : 'border-white/[0.07] bg-ink-900/70'}`}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-500/15 text-brand-300">
                <DynamicIcon name={c.icon} className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-white">{c.name}</p>
                <p className="text-xs text-zinc-500">
                  {counts.get(c.id) ?? 0} serviço(s) · ordem {c.sort_order}
                </p>
              </div>
              <ToggleSwitch checked={c.is_active} action={toggleCategory.bind(null, c.id)} label={`Ativar ${c.name}`} showText={false} />
              <Link href={`/admin/servicos/categorias?editar=${c.id}`} className={buttonClasses('ghost', 'sm')} aria-label={`Editar ${c.name}`}>
                <Pencil className="h-4 w-4" />
              </Link>
              <ConfirmButton
                action={deleteCategory.bind(null, c.id)}
                title="Excluir categoria?"
                confirm="Os serviços desta categoria não serão excluídos — ficarão sem categoria."
                confirmLabel="Excluir"
                ariaLabel={`Excluir ${c.name}`}
              >
                <Trash2 className="h-4 w-4 text-rose-400" />
              </ConfirmButton>
            </li>
          ))}
        </ul>
        <Panel title={editing ? `Editar: ${editing.name}` : 'Nova categoria'} className="lg:sticky lg:top-6 lg:self-start">
          <CategoryForm category={editing} />
        </Panel>
      </div>
    </>
  );
}
