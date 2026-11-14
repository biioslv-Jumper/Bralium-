'use server';

import { dbError, uniqueSlug, withAdmin } from '@/lib/admin';
import { removeImages } from '@/lib/storage';
import { categorySchema, parseForm, serviceSchema } from '@/lib/validations';
import type { ActionResult } from '@/types';

export async function saveService(id: string | null, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(serviceSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Verifique os campos destacados.' };

  return withAdmin(async (supabase) => {
    const slug = await uniqueSlug(supabase, 'services', parsed.data.slug || parsed.data.name, id);
    const payload = { ...parsed.data, slug };
    if (id) {
      const { data: old } = await supabase.from('services').select('image_url').eq('id', id).maybeSingle();
      const { error } = await supabase.from('services').update(payload).eq('id', id);
      if (error) return dbError(error);
      if (old?.image_url && old.image_url !== payload.image_url) await removeImages(supabase, [old.image_url]);
    } else {
      const { error } = await supabase.from('services').insert(payload);
      if (error) return dbError(error);
    }
    return { ok: true, message: id ? 'Serviço atualizado!' : 'Serviço criado!', redirectTo: '/admin/servicos' };
  });
}

export async function deleteService(id: string): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { data: old } = await supabase.from('services').select('image_url').eq('id', id).maybeSingle();
    const { error } = await supabase.from('services').delete().eq('id', id);
    if (error) return dbError(error, 'Não foi possível excluir o serviço.');
    await removeImages(supabase, [old?.image_url]);
    return { ok: true, message: 'Serviço excluído.', redirectTo: '/admin/servicos' };
  });
}

export async function toggleService(id: string, field: 'is_active' | 'is_featured', value: boolean): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('services').update({ [field]: value }).eq('id', id);
    if (error) return dbError(error);
    return { ok: true, message: field === 'is_active' ? (value ? 'Serviço ativado.' : 'Serviço desativado.') : value ? 'Serviço destacado na Home.' : 'Destaque removido.' };
  });
}

/** Ajusta a ordem de exibição (sobe/desce) trocando com o vizinho. */
export async function moveService(id: string, direction: 'up' | 'down'): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { data: current } = await supabase.from('services').select('id, sort_order, category_id').eq('id', id).single();
    if (!current) return { ok: false, message: 'Serviço não encontrado.' };
    let q = supabase.from('services').select('id, sort_order');
    q = current.category_id ? q.eq('category_id', current.category_id) : q.is('category_id', null);
    q = direction === 'up' ? q.lt('sort_order', current.sort_order).order('sort_order', { ascending: false }) : q.gt('sort_order', current.sort_order).order('sort_order');
    const { data: neighbor } = await q.limit(1).maybeSingle();
    if (!neighbor) return { ok: true };
    await supabase.from('services').update({ sort_order: neighbor.sort_order }).eq('id', current.id);
    await supabase.from('services').update({ sort_order: current.sort_order }).eq('id', neighbor.id);
    return { ok: true };
  });
}

export async function saveCategory(id: string | null, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(categorySchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Verifique os campos destacados.' };
  return withAdmin(async (supabase) => {
    const slug = await uniqueSlug(supabase, 'service_categories', parsed.data.slug || parsed.data.name, id);
    const payload = { ...parsed.data, slug };
    const { error } = id
      ? await supabase.from('service_categories').update(payload).eq('id', id)
      : await supabase.from('service_categories').insert(payload);
    if (error) return dbError(error);
    return { ok: true, message: id ? 'Categoria atualizada!' : 'Categoria criada!', redirectTo: '/admin/servicos/categorias' };
  });
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('service_categories').delete().eq('id', id);
    if (error) return dbError(error, 'Não foi possível excluir a categoria.');
    return { ok: true, message: 'Categoria excluída. Os serviços dela ficaram sem categoria.', redirectTo: '/admin/servicos/categorias' };
  });
}

export async function toggleCategory(id: string, value: boolean): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('service_categories').update({ is_active: value }).eq('id', id);
    if (error) return dbError(error);
    return { ok: true, message: value ? 'Categoria ativada.' : 'Categoria desativada.' };
  });
}
