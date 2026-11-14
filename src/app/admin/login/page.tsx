import type { Metadata } from 'next';
import { LoginForm } from '@/components/admin/forms/AuthForms';
import { isSupabaseConfigured } from '@/lib/env';
import { AuthCard } from '../AuthCard';

export const metadata: Metadata = { title: 'Entrar' };

const ERRORS: Record<string, string> = {
  'sem-permissao': 'Sua conta não tem permissão de administrador.',
  'link-invalido': 'O link é inválido ou expirou. Solicite um novo.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const { next, erro } = await searchParams;
  return (
    <AuthCard title="Painel administrativo" subtitle="Entre com seu usuário ou e-mail">
      {!isSupabaseConfigured && (
        <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
          Supabase não configurado. Preencha o arquivo <code>.env.local</code> (veja o README).
        </p>
      )}
      {erro && ERRORS[erro] && <p className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-sm text-rose-200">{ERRORS[erro]}</p>}
      <LoginForm next={next} />
    </AuthCard>
  );
}
