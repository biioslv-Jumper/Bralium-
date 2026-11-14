'use client';

import { saveService } from '@/app/admin/actions/services';
import { ActionForm } from '@/components/ui/ActionForm';
import { Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { IconPicker } from '@/components/ui/IconPicker';
import { ImageUpload } from '@/components/ui/ImageUpload';
import type { Service, ServiceCategory } from '@/types';
import { Panel } from '../PageHeader';
import { FormActions } from './FormActions';

export function ServiceForm({ service, categories }: { service?: Service | null; categories: ServiceCategory[] }) {
  const action = saveService.bind(null, service?.id ?? null);
  return (
    <ActionForm action={action} className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <Panel title="Dados do serviço">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="name" label="Nome" required defaultValue={service?.name} maxLength={160} wrapperClassName="sm:col-span-2" />
            <Select name="category_id" label="Categoria" defaultValue={service?.category_id ?? ''}>
              <option value="">Sem categoria</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {!c.is_active ? ' (inativa)' : ''}
                </option>
              ))}
            </Select>
            <IconPicker name="icon" defaultValue={service?.icon} />
            <Textarea name="short_description" label="Descrição curta" rows={2} maxLength={300} defaultValue={service?.short_description ?? ''} hint="Aparece nos cards." wrapperClassName="sm:col-span-2" />
            <Textarea name="description" label="Descrição completa" rows={6} defaultValue={service?.description ?? ''} hint="Aparece na página do serviço." wrapperClassName="sm:col-span-2" />
            <Input name="price" inputMode="decimal" label="Preço (opcional)" defaultValue={service?.price ?? ''} placeholder="Ex.: 1500,00" />
            <Input name="price_label" label="Texto do preço" defaultValue={service?.price_label ?? ''} placeholder="Ex.: A partir de" maxLength={60} />
          </div>
        </Panel>
        <div className="space-y-6">
          <Panel title="Publicação">
            <div className="space-y-3">
              <Switch name="is_active" label="Ativo" description="Serviços inativos não aparecem no site." defaultChecked={service?.is_active ?? true} />
              <Switch name="is_featured" label="Destaque na Home" defaultChecked={service?.is_featured ?? false} />
              <div className="grid grid-cols-2 gap-3">
                <Input name="sort_order" type="number" min={0} label="Ordem de exibição" defaultValue={service?.sort_order ?? 0} />
                <Input name="slug" label="URL (slug)" defaultValue={service?.slug ?? ''} placeholder="automático" />
              </div>
            </div>
          </Panel>
          <Panel title="Imagem (opcional)">
            <ImageUpload name="image_url" folder="services" defaultValue={service?.image_url} />
          </Panel>
        </div>
      </div>
      <FormActions cancelHref="/admin/servicos" label={service ? 'Salvar alterações' : 'Criar serviço'} />
    </ActionForm>
  );
}
