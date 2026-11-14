'use server';

import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { SITE_URL } from '@/lib/env';
import { getSession } from '@/lib/auth';
import { loginSchema, parseForm, passwordSchema, profileSchema } from '@/lib/validations';
import type { ActionResult } from '@/types';

const GENERIC_LOGIN_ERROR = 'Usuário/e-mail ou senha inválidos.';

/** Resolve "usuário" -> e-mail no servidor (service role, nunca exposto). */
async function resolveEmail(login: string) {
  if (login.includes('@')) return login.toLowerCase();
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin.rpc('email_for_username', { p_username: login });
  return typeof data === 'string' ? data : null;
}

export async function login(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(loginSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Preencha usuário e senha.' };

  const email = await resolveEmail(parsed.data.login.trim());
  if (!email) {
    return {
      ok: false,
      message: createAdminClient() ? GENERIC_LOGIN_ERROR : 'Login por nome de usuário indisponível: use o e-mail (SUPABASE_SERVICE_ROLE_KEY não configurada).',
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: parsed.data.password });
  if (error || !data.user) return { ok: false, message: GENERIC_LOGIN_ERROR };

  const { data: profile } = await supabase.from('profiles').select('role, must_change_password').eq('id', data.user.id).maybeSingle();
  if (profile?.role !== 'admin') {
    await supabase.auth.signOut();
    return { ok: false, message: 'Este usuário não tem acesso ao painel administrativo.' };
  }

  const next = String(formData.get('next') ?? '');
  const safeNext = next.startsWith('/admin') && !next.startsWith('//') ? next : '/admin';
  return {
    ok: true,
    message: 'Bem-vindo!',
    redirectTo: profile.must_change_password ? '/admin/conta?primeiro-acesso=1' : safeNext,
  };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/admin/login');
}

export async function requestPasswordReset(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = z.object({ login: z.string().trim().min(3).max(200) }).safeParse({ login: formData.get('login') });
  if (!parsed.success) return { ok: false, errors: { login: 'Informe seu usuário ou e-mail.' } };

  const email = await resolveEmail(parsed.data.login);
  if (email) {
    const h = await headers();
    const origin = h.get('origin') || SITE_URL;
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/callback?next=/admin/conta`,
    });
    if (error) console.error('[resetPassword]', error.message);
  }
  // Mesma resposta sempre: não revela se o usuário existe.
  return { ok: true, message: 'Se o usuário existir, enviaremos um link de redefinição para o e-mail cadastrado.' };
}

export async function updatePassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(passwordSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Verifique a nova senha.' };
  const { user } = await getSession();
  if (!user) return { ok: false, message: 'Sessão expirada. Entre novamente.' };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    const msg = /different from the old/i.test(error.message) ? 'A nova senha deve ser diferente da atual.' : 'Não foi possível alterar a senha.';
    return { ok: false, message: msg };
  }
  await supabase.from('profiles').update({ must_change_password: false }).eq('id', user.id);
  return { ok: true, message: 'Senha alterada com sucesso!', redirectTo: '/admin/conta' };
}

export async function updateProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = parseForm(profileSchema, formData);
  if (!parsed.success) return { ok: false, errors: parsed.errors, message: 'Verifique os campos.' };
  const { user } = await getSession();
  if (!user) return { ok: false, message: 'Sessão expirada. Entre novamente.' };
  const supabase = await createClient();
  const { error } = await supabase.from('profiles').update(parsed.data).eq('id', user.id);
  if (error) {
    if (error.code === '23505') return { ok: false, errors: { username: 'Nome de usuário já em uso.' }, message: 'Nome de usuário já em uso.' };
    return { ok: false, message: 'Não foi possível salvar o perfil.' };
  }
  return { ok: true, message: 'Perfil atualizado.' };
}
