import type { Metadata } from 'next';
import Link from 'next/link';
import { Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { deleteTestimonial, toggleTestimonial } from '@/app/admin/actions/content';
import { PageHeader } from '@/components/admin/PageHeader';
import { ToggleSwitch } from '@/components/admin/ToggleSwitch';
import { buttonClasses } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { createClient } from '@/lib/supabase/server';
import type { Testimonial } from '@/types';

export const metadata: Metadata = { title: 'Depoimentos' };

export default async function TestimonialsAdminPage() {
  const supabase = await createClient();
  const { data } = await supabase.from('testimonials').select('*').order('sort_order').order('created_at', { ascending: false });
  const list = (data ?? []) as Testimonial[];
  const addBtn = (
    <Link href="/admin/depoimentos/novo" className={buttonClasses('primary', 'sm')}>
      <Plus className="h-4 w-4" /> Adicionar depoimento
    </Link>
  );
  return (
    <>
      <PageHeader title="Depoimentos" description="Use apenas depoimentos reais, autorizados pelos clientes." actions={addBtn} />
      {list.length === 0 ? (
        <EmptyState title="Nenhum depoimento" description="A seção de depoimentos só aparece na Home quando houver depoimentos ativos." action={addBtn} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {list.map((t) => (
            <article key={t.id} className="flex flex-col rounded-2xl border border-white/[0.07] bg-ink-900/70 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-white">{t.name}</p>
                  <p className="text-xs text-zinc-500">{[t.role, t.company].filter(Boolean).join(' · ') || '—'}</p>
                </div>
                <span className="flex gap-0.5" aria-label={`${t.rating} estrelas`}>
                  {Array.from({ length: t.rating }).map((_, i) => (
                    <Star key={i} className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  ))}
                </span>
              </div>
              <p className="mt-3 line-clamp-3 flex-1 text-sm text-zinc-400">“{t.content}”</p>
              <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                <ToggleSwitch checked={t.is_active} action={toggleTestimonial.bind(null, t.id)} label={`Ativar depoimento de ${t.name}`} />
                <div className="flex gap-1">
                  <Link href={`/admin/depoimentos/${t.id}`} className={buttonClasses('ghost', 'sm')} aria-label="Editar">
                    <Pencil className="h-4 w-4" />
                  </Link>
                  <ConfirmButton action={deleteTestimonial.bind(null, t.id)} title="Excluir depoimento?" confirm="Esta ação não pode ser desfeita." confirmLabel="Excluir" ariaLabel="Excluir">
                    <Trash2 className="h-4 w-4 text-rose-400" />
                  </ConfirmButton>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  );
}
