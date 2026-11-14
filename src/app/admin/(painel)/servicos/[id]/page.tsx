import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { deleteService } from '@/app/admin/actions/services';
import { ServiceForm } from '@/components/admin/forms/ServiceForm';
import { PageHeader } from '@/components/admin/PageHeader';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { createClient } from '@/lib/supabase/server';
import type { Service, ServiceCategory } from '@/types';

export const metadata: Metadata = { title: 'Editar serviço' };

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from('services').select('*').eq('id', id).maybeSingle(),
    supabase.from('service_categories').select('*').order('sort_order'),
  ]);
  if (!data) notFound();
  const service = data as Service;
  return (
    <>
      <PageHeader
        title="Editar serviço"
        description={service.name}
        back={{ href: '/admin/servicos', label: 'Serviços' }}
        actions={
          <ConfirmButton action={deleteService.bind(null, service.id)} variant="danger" title="Excluir serviço?" confirm="Esta ação não pode ser desfeita." confirmLabel="Excluir">
            <Trash2 className="h-4 w-4" /> Excluir
          </ConfirmButton>
        }
      />
      <ServiceForm service={service} categories={(cats ?? []) as ServiceCategory[]} />
    </>
  );
}
