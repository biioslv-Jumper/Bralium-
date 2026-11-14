import 'server-only';
import { revalidatePath } from 'next/cache';
import type { SupabaseClient } from '@supabase/supabase-js';
import { assertAdmin } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { slugify } from '@/lib/utils';
import type { ActionResult } from '@/types';

/**
 * Envolve uma ação administrativa: valida o admin (servidor), entrega um
 * cliente Supabase com a sessão (RLS ativa), trata erros e revalida o site.
 */
export async function withAdmin(fn: (supabase: SupabaseClient) => Promise<ActionResult>): Promise<ActionResult> {
  try {
    await assertAdmin();
    const supabase = await createClient();
    const result = await fn(supabase);
    if (result.ok) revalidatePath('/', 'layout');
    return result;
  } catch (e) {
    console.error('[admin action]', e);
    const message = e instanceof Error && e.message === 'Acesso não autorizado.' ? e.message : 'Erro inesperado. Tente novamente.';
    return { ok: false, message };
  }
}

/** Mensagem amigável para erros do PostgREST/Postgres. */
export function dbError(error: { code?: string; message: string }, fallback = 'Não foi possível salvar.'): ActionResult {
  console.error('[db]', error.code, error.message);
  if (error.code === '23505') return { ok: false, message: 'Já existe um registro com esse identificador (slug).', errors: { slug: 'Slug já utilizado.' } };
  if (error.code === '42501') return { ok: false, message: 'Você não tem permissão para esta ação.' };
  if (error.code === '23514') return { ok: false, message: 'Algum campo tem um valor inválido.' };
  return { ok: false, message: fallback };
}

/** Gera um slug único na tabela (adiciona -2, -3... se necessário). */
export async function uniqueSlug(supabase: SupabaseClient, table: string, source: string, excludeId?: string | null) {
  const base = slugify(source) || 'item';
  let candidate = base;
  for (let i = 2; i < 100; i++) {
    let query = supabase.from(table).select('id').eq('slug', candidate).limit(1);
    if (excludeId) query = query.neq('id', excludeId);
    const { data } = await query;
    if (!data?.length) return candidate;
    candidate = `${base}-${i}`;
  }
  return `${base}-${Date.now()}`;
}
