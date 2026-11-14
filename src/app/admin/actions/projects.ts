'use server';

import { dbError, uniqueSlug, withAdmin } from '@/lib/admin';
import { removeImages } from '@/lib/storage';
import { parseForm, projectSchema } from '@/lib/validations';
import type { ActionResult } from '@/types';

export async function saveProject(id: string | null, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(projectSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Verifique os campos destacados.' };

  return withAdmin(async (supabase) => {
    const { gallery, ...data } = parsed.data;
    const slug = await uniqueSlug(supabase, 'projects', data.slug || data.title, id);
    const payload = { ...data, slug };

    let projectId = id;
    const removed: (string | null)[] = [];

    if (id) {
      const { data: old } = await supabase.from('projects').select('cover_url, client_logo_url').eq('id', id).maybeSingle();
      const { error } = await supabase.from('projects').update(payload).eq('id', id);
      if (error) return dbError(error);
      if (old?.cover_url && old.cover_url !== payload.cover_url) removed.push(old.cover_url);
      if (old?.client_logo_url && old.client_logo_url !== payload.client_logo_url) removed.push(old.client_logo_url);
    } else {
      const { data: created, error } = await supabase.from('projects').insert(payload).select('id').single();
      if (error) return dbError(error);
      projectId = created.id;
    }

    // Sincroniza a galeria (substitui o conjunto, preservando a ordem).
    const { data: oldImages } = await supabase.from('project_images').select('image_url').eq('project_id', projectId!);
    const keep = new Set(gallery.map((g) => g.image_url));
    for (const img of oldImages ?? []) if (!keep.has(img.image_url)) removed.push(img.image_url);

    const { error: delErr } = await supabase.from('project_images').delete().eq('project_id', projectId!);
    if (delErr) return dbError(delErr, 'Projeto salvo, mas houve erro ao atualizar a galeria.');
    if (gallery.length) {
      const { error: insErr } = await supabase
        .from('project_images')
        .insert(gallery.map((g, i) => ({ project_id: projectId, image_url: g.image_url, caption: g.caption ?? null, sort_order: i })));
      if (insErr) return dbError(insErr, 'Projeto salvo, mas houve erro ao salvar a galeria.');
    }

    await removeImages(supabase, removed);
    return { ok: true, message: id ? 'Projeto atualizado com sucesso!' : 'Projeto criado com sucesso!', redirectTo: '/admin/projetos' };
  });
}

export async function deleteProject(id: string): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { data: project } = await supabase.from('projects').select('cover_url, client_logo_url').eq('id', id).maybeSingle();
    const { data: images } = await supabase.from('project_images').select('image_url').eq('project_id', id);
    const { error } = await supabase.from('projects').delete().eq('id', id);
    if (error) return dbError(error, 'Não foi possível excluir o projeto.');
    await removeImages(supabase, [project?.cover_url, project?.client_logo_url, ...(images ?? []).map((i) => i.image_url)]);
    return { ok: true, message: 'Projeto excluído.', redirectTo: '/admin/projetos' };
  });
}

export async function toggleProject(id: string, field: 'is_active' | 'is_featured', value: boolean): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('projects').update({ [field]: value }).eq('id', id);
    if (error) return dbError(error);
    const label = field === 'is_active' ? (value ? 'Projeto ativado.' : 'Projeto desativado.') : value ? 'Projeto destacado.' : 'Destaque removido.';
    return { ok: true, message: label };
  });
}

/** Liga/desliga a página de Parcerias inteira (menu, Home e página pública). */
export async function setPartnersEnabled(value: boolean): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('site_settings').update({ partners_page_enabled: value }).eq('id', 1);
    if (error) return dbError(error);
    return { ok: true, message: value ? '🟢 Página de Parcerias ativada.' : '🔴 Página de Parcerias desativada.' };
  });
}
