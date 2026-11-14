import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ExternalLink, Trash2 } from 'lucide-react';
import { deleteProject } from '@/app/admin/actions/projects';
import { ProjectForm } from '@/components/admin/forms/ProjectForm';
import { PageHeader } from '@/components/admin/PageHeader';
import { buttonClasses } from '@/components/ui/Button';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { createClient } from '@/lib/supabase/server';
import type { Project } from '@/types';

export const metadata: Metadata = { title: 'Editar projeto' };

export default async function EditProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data }, { data: cats }] = await Promise.all([
    supabase.from('projects').select('*, images:project_images(*)').eq('id', id).maybeSingle(),
    supabase.from('projects').select('category'),
  ]);
  if (!data) notFound();
  const project = data as Project;
  project.images?.sort((a, b) => a.sort_order - b.sort_order);
  const categories = Array.from(new Set((cats ?? []).map((d) => d.category).filter(Boolean))) as string[];

  return (
    <>
      <PageHeader
        title="Editar projeto"
        description={project.title}
        back={{ href: '/admin/projetos', label: 'Projetos' }}
        actions={
          <>
            {project.is_active && (
              <Link href={`/parcerias/${project.slug}`} target="_blank" className={buttonClasses('secondary', 'sm')}>
                <ExternalLink className="h-4 w-4" /> Ver no site
              </Link>
            )}
            <ConfirmButton
              action={deleteProject.bind(null, project.id)}
              variant="danger"
              title="Excluir projeto?"
              confirm="Esta ação não pode ser desfeita. As imagens também serão apagadas."
              confirmLabel="Excluir"
            >
              <Trash2 className="h-4 w-4" /> Excluir
            </ConfirmButton>
          </>
        }
      />
      <ProjectForm project={project} categories={categories} />
    </>
  );
}
