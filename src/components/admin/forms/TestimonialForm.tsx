'use client';

import { saveTestimonial } from '@/app/admin/actions/content';
import { ActionForm } from '@/components/ui/ActionForm';
import { Input, Select, Switch, Textarea } from '@/components/ui/Field';
import { ImageUpload } from '@/components/ui/ImageUpload';
import type { Testimonial } from '@/types';
import { Panel } from '../PageHeader';
import { FormActions } from './FormActions';

export function TestimonialForm({ testimonial }: { testimonial?: Testimonial | null }) {
  const action = saveTestimonial.bind(null, testimonial?.id ?? null);
  return (
    <ActionForm action={action} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Panel title="Depoimento">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="name" label="Nome" required defaultValue={testimonial?.name} maxLength={120} />
            <Input name="company" label="Empresa" defaultValue={testimonial?.company ?? ''} maxLength={160} />
            <Input name="role" label="Cargo" defaultValue={testimonial?.role ?? ''} maxLength={120} />
            <Select name="rating" label="Avaliação" defaultValue={String(testimonial?.rating ?? 5)}>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {'★'.repeat(n)} ({n})
                </option>
              ))}
            </Select>
            <Textarea name="content" label="Depoimento" required rows={5} maxLength={2000} defaultValue={testimonial?.content} wrapperClassName="sm:col-span-2" />
          </div>
        </Panel>
        <div className="space-y-6">
          <Panel title="Publicação">
            <div className="space-y-3">
              <Switch name="is_active" label="Ativo" defaultChecked={testimonial?.is_active ?? true} />
              <Input name="sort_order" type="number" min={0} label="Ordem" defaultValue={testimonial?.sort_order ?? 0} />
            </div>
          </Panel>
          <Panel title="Foto (opcional)">
            <ImageUpload name="photo_url" folder="testimonials" defaultValue={testimonial?.photo_url} aspect="aspect-square" />
          </Panel>
        </div>
      </div>
      <FormActions cancelHref="/admin/depoimentos" />
    </ActionForm>
  );
}
