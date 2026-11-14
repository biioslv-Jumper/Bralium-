'use client';

import { saveProject } from '@/app/admin/actions/projects';
import { ActionForm } from '@/components/ui/ActionForm';
import { Input, Switch, Textarea } from '@/components/ui/Field';
import { GalleryUpload } from '@/components/ui/GalleryUpload';
import { ImageUpload } from '@/components/ui/ImageUpload';
import type { Project } from '@/types';
import { Panel } from '../PageHeader';
import { FormActions } from './FormActions';

export function ProjectForm({ project, categories }: { project?: Project | null; categories: string[] }) {
  const action = saveProject.bind(null, project?.id ?? null);
  return (
    <ActionForm action={action} className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Panel title="Informações do projeto">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input name="title" label="Nome do projeto" required defaultValue={project?.title} maxLength={160} wrapperClassName="sm:col-span-2" />
              <Input name="client_name" label="Cliente" defaultValue={project?.client_name ?? ''} maxLength={160} />
              <Input name="category" label="Categoria" defaultValue={project?.category ?? ''} list="project-categories" maxLength={100} placeholder="Ex.: Sites e Sistemas" />
              <datalist id="project-categories">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <Input name="project_url" type="url" label="Link do projeto" defaultValue={project?.project_url ?? ''} placeholder="https://..." />
              <Input name="project_date" type="date" label="Data" defaultValue={project?.project_date ?? ''} />
              <Textarea
                name="short_description"
                label="Resumo"
                rows={2}
                maxLength={300}
                defaultValue={project?.short_description ?? ''}
                hint="Aparece nos cards (até 300 caracteres)."
                wrapperClassName="sm:col-span-2"
              />
              <Textarea name="description" label="Descrição completa" rows={7} defaultValue={project?.description ?? ''} hint="Separe parágrafos com uma linha em branco." wrapperClassName="sm:col-span-2" />
              <Textarea name="result" label="Resultado do trabalho" rows={3} defaultValue={project?.result ?? ''} wrapperClassName="sm:col-span-2" />
              <Input
                name="technologies"
                label="Tecnologias"
                defaultValue={project?.technologies.join(', ') ?? ''}
                placeholder="Next.js, Supabase, Tailwind CSS"
                hint="Separe por vírgula."
                wrapperClassName="sm:col-span-2"
              />
            </div>
          </Panel>
          <Panel title="Galeria de imagens" description="Opcional. Exibida na página do projeto.">
            <GalleryUpload name="gallery" defaultValue={(project?.images ?? []).map((i) => ({ image_url: i.image_url, caption: i.caption }))} />
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Publicação">
            <div className="space-y-3">
              <Switch name="is_active" label="Ativo" description="Projetos inativos não aparecem no site." defaultChecked={project?.is_active ?? true} />
              <Switch name="is_featured" label="Projeto em destaque" description="Pode aparecer na Home." defaultChecked={project?.is_featured ?? false} />
              <div className="grid grid-cols-2 gap-3">
                <Input name="sort_order" type="number" min={0} label="Ordem" defaultValue={project?.sort_order ?? 0} />
                <Input name="slug" label="URL (slug)" defaultValue={project?.slug ?? ''} placeholder="gerado automaticamente" />
              </div>
            </div>
          </Panel>
          <Panel title="Imagem principal (capa)">
            <ImageUpload name="cover_url" folder="projects" defaultValue={project?.cover_url} />
          </Panel>
          <Panel title="Logo do cliente" description="Opcional. Usada na faixa de parcerias da Home.">
            <ImageUpload name="client_logo_url" folder="projects" defaultValue={project?.client_logo_url} aspect="aspect-[3/1]" />
          </Panel>
        </div>
      </div>
      <FormActions cancelHref="/admin/projetos" label={project ? 'Salvar alterações' : 'Criar projeto'} />
    </ActionForm>
  );
}
