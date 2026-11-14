'use client';

import Link from 'next/link';
import { saveCategory } from '@/app/admin/actions/services';
import { ActionForm } from '@/components/ui/ActionForm';
import { Input, Switch, Textarea } from '@/components/ui/Field';
import { IconPicker } from '@/components/ui/IconPicker';
import { SubmitButton } from '@/components/ui/SubmitButton';
import type { ServiceCategory } from '@/types';

export function CategoryForm({ category }: { category?: ServiceCategory | null }) {
  const action = saveCategory.bind(null, category?.id ?? null);
  return (
    <ActionForm key={category?.id ?? 'new'} action={action} resetOnSuccess={!category} className="space-y-4">
      <Input name="name" label="Nome" required defaultValue={category?.name} maxLength={120} />
      <Textarea name="description" label="Descrição" rows={3} defaultValue={category?.description ?? ''} maxLength={500} />
      <IconPicker name="icon" defaultValue={category?.icon} />
      <div className="grid grid-cols-2 gap-3">
        <Input name="sort_order" type="number" min={0} label="Ordem" defaultValue={category?.sort_order ?? 0} />
        <Input name="slug" label="Slug" defaultValue={category?.slug ?? ''} placeholder="automático" />
      </div>
      <Switch name="is_active" label="Ativa" defaultChecked={category?.is_active ?? true} />
      <div className="flex gap-2">
        <SubmitButton>{category ? 'Salvar categoria' : 'Adicionar categoria'}</SubmitButton>
        {category && (
          <Link href="/admin/servicos/categorias" className="inline-flex items-center px-3 text-sm text-zinc-400 hover:text-white">
            Cancelar
          </Link>
        )}
      </div>
    </ActionForm>
  );
}
