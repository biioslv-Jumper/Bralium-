import type { Metadata } from 'next';
import { ServiceForm } from '@/components/admin/forms/ServiceForm';
import { PageHeader } from '@/components/admin/PageHeader';
import { createClient } from '@/lib/supabase/server';
import type { ServiceCategory } from '@/types';

export const metadata: Metadata = { title: 'Novo serviço' };

export default async function NewServicePage() {
  const supabase = await createClient();
  const { data } = await supabase.from('service_categories').select('*').order('sort_order');
  return (
    <>
      <PageHeader title="Adicionar serviço" back={{ href: '/admin/servicos', label: 'Serviços' }} />
      <ServiceForm categories={(data ?? []) as ServiceCategory[]} />
    </>
  );
}
