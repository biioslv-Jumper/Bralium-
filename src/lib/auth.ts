import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Profile } from '@/types';

/** Usuário autenticado + perfil (memorizado por requisição). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, profile: null as Profile | null };
  const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  return { user, profile: (profile as Profile | null) ?? null };
});

/**
 * Garante que o usuário é administrador. Use no layout do /admin
 * E em TODA server action administrativa (defesa em profundidade;
 * a RLS no banco também bloqueia).
 */
export async function requireAdmin() {
  const { user, profile } = await getSession();
  if (!user) redirect('/admin/login');
  if (!profile || profile.role !== 'admin') redirect('/auth/signout?erro=sem-permissao');
  return { user, profile };
}

/** Versão para server actions: devolve erro em vez de redirecionar. */
export async function assertAdmin() {
  const { user, profile } = await getSession();
  if (!user || !profile || profile.role !== 'admin') {
    throw new Error('Acesso não autorizado.');
  }
  return { user, profile };
}
