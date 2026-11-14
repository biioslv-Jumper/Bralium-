import type { Metadata } from 'next';
import { ProjectForm } from '@/components/admin/forms/ProjectForm';
import { PageHeader } from '@/components/admin/PageHeader';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Novo projeto' };

export default async function NewProjectPage() {
  const supabase = await createClient();
  const { data } = await supabase.from('projects').select('category');
  const categories = Array.from(new Set((data ?? []).map((d) => d.category).filter(Boolean))) as string[];
  return (
    <>
      <PageHeader title="Adicionar projeto" back={{ href: '/admin/projetos', label: 'Projetos' }} />
      <ProjectForm categories={categories} />
    </>
  );
}
