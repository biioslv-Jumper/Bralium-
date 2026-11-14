'use server';

import { dbError, withAdmin } from '@/lib/admin';
import { removeImages } from '@/lib/storage';
import { homeSectionSchema, parseForm, quoteUpdateSchema, settingsSchema, socialLinkSchema, testimonialSchema } from '@/lib/validations';
import type { ActionResult } from '@/types';

// ----------------------------- Depoimentos -----------------------------
export async function saveTestimonial(id: string | null, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(testimonialSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Verifique os campos destacados.' };
  return withAdmin(async (supabase) => {
    if (id) {
      const { data: old } = await supabase.from('testimonials').select('photo_url').eq('id', id).maybeSingle();
      const { error } = await supabase.from('testimonials').update(parsed.data).eq('id', id);
      if (error) return dbError(error);
      if (old?.photo_url && old.photo_url !== parsed.data.photo_url) await removeImages(supabase, [old.photo_url]);
    } else {
      const { error } = await supabase.from('testimonials').insert(parsed.data);
      if (error) return dbError(error);
    }
    return { ok: true, message: id ? 'Depoimento atualizado!' : 'Depoimento criado!', redirectTo: '/admin/depoimentos' };
  });
}

export async function deleteTestimonial(id: string): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { data: old } = await supabase.from('testimonials').select('photo_url').eq('id', id).maybeSingle();
    const { error } = await supabase.from('testimonials').delete().eq('id', id);
    if (error) return dbError(error, 'Não foi possível excluir.');
    await removeImages(supabase, [old?.photo_url]);
    return { ok: true, message: 'Depoimento excluído.', redirectTo: '/admin/depoimentos' };
  });
}

export async function toggleTestimonial(id: string, value: boolean): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('testimonials').update({ is_active: value }).eq('id', id);
    if (error) return dbError(error);
    return { ok: true, message: value ? 'Depoimento ativado.' : 'Depoimento desativado.' };
  });
}

// ----------------------------- Orçamentos -----------------------------
export async function updateQuote(id: string, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(quoteUpdateSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Dados inválidos.' };
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('quotes').update(parsed.data).eq('id', id);
    if (error) return dbError(error);
    return { ok: true, message: 'Solicitação atualizada.' };
  });
}

export async function deleteQuote(id: string): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('quotes').delete().eq('id', id);
    if (error) return dbError(error, 'Não foi possível excluir.');
    return { ok: true, message: 'Solicitação excluída.', redirectTo: '/admin/orcamentos' };
  });
}

// ----------------------------- Mensagens -----------------------------
export async function setMessageRead(id: string, isRead: boolean): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('contact_messages').update({ is_read: isRead }).eq('id', id);
    if (error) return dbError(error);
    return { ok: true, message: isRead ? 'Marcada como lida.' : 'Marcada como não lida.' };
  });
}

export async function deleteMessage(id: string): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('contact_messages').delete().eq('id', id);
    if (error) return dbError(error, 'Não foi possível excluir.');
    return { ok: true, message: 'Mensagem excluída.', redirectTo: '/admin/mensagens' };
  });
}

// ----------------------------- Configurações -----------------------------
export async function saveSettings(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(settingsSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Verifique os campos destacados.' };
  return withAdmin(async (supabase) => {
    const { data: old } = await supabase.from('site_settings').select('logo_url, logo_mark_url, favicon_url, og_image_url').eq('id', 1).maybeSingle();
    const { error } = await supabase.from('site_settings').upsert({ id: 1, ...parsed.data });
    if (error) return dbError(error);
    if (old) {
      const keys = ['logo_url', 'logo_mark_url', 'favicon_url', 'og_image_url'] as const;
      await removeImages(supabase, keys.filter((k) => old[k] && old[k] !== parsed.data[k]).map((k) => old[k]));
    }
    return { ok: true, message: 'Configurações salvas!' };
  });
}

export async function saveSocialLink(id: string | null, _prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(socialLinkSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Verifique os campos.' };
  return withAdmin(async (supabase) => {
    const { error } = id
      ? await supabase.from('social_links').update(parsed.data).eq('id', id)
      : await supabase.from('social_links').insert(parsed.data);
    if (error) return dbError(error);
    return { ok: true, message: id ? 'Rede social atualizada.' : 'Rede social adicionada.' };
  });
}

export async function deleteSocialLink(id: string): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('social_links').delete().eq('id', id);
    if (error) return dbError(error);
    return { ok: true, message: 'Rede social removida.' };
  });
}

// ----------------------------- Home -----------------------------
export async function saveHomeSection(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(homeSectionSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Verifique os campos.' };
  return withAdmin(async (supabase) => {
    const { key, title, subtitle, is_active, sort_order, ...rest } = parsed.data;
    const { data: old } = await supabase.from('homepage_sections').select('content').eq('key', key).maybeSingle();
    const oldContent = (old?.content ?? {}) as Record<string, unknown>;
    // Mantém chaves existentes e sobrescreve só as enviadas.
    const content: Record<string, unknown> = { ...oldContent };
    for (const [k, v] of Object.entries(rest)) if (v !== undefined) content[k] = v ?? '';

    const { error } = await supabase.from('homepage_sections').update({ title, subtitle, is_active, sort_order, content }).eq('key', key);
    if (error) return dbError(error);
    if (typeof oldContent.image_url === 'string' && oldContent.image_url && oldContent.image_url !== content.image_url) {
      await removeImages(supabase, [oldContent.image_url]);
    }
    return { ok: true, message: 'Seção salva!' };
  });
}

export async function toggleHomeSection(key: string, value: boolean): Promise<ActionResult> {
  return withAdmin(async (supabase) => {
    const { error } = await supabase.from('homepage_sections').update({ is_active: value }).eq('key', key);
    if (error) return dbError(error);
    return { ok: true, message: value ? 'Seção ativada na Home.' : 'Seção ocultada da Home.' };
  });
}
