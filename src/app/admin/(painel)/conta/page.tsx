import type { Metadata } from 'next';
import { ShieldAlert } from 'lucide-react';
import { PasswordForm, ProfileForm } from '@/components/admin/forms/AuthForms';
import { PageHeader, Panel } from '@/components/admin/PageHeader';
import { requireAdmin } from '@/lib/auth';

export const metadata: Metadata = { title: 'Minha conta' };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ 'primeiro-acesso'?: string; redefinir?: string }> }) {
  const sp = await searchParams;
  const { user, profile } = await requireAdmin();
  const mustChange = profile.must_change_password || sp['primeiro-acesso'] || sp.redefinir;

  return (
    <>
      <PageHeader title="Minha conta" description={user.email ?? undefined} />
      {mustChange && (
        <div className="mb-6 flex gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-100">
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-300" />
          <p>
            {sp.redefinir ? 'Defina sua nova senha abaixo.' : 'Você está usando a senha inicial. Por segurança, defina uma nova senha agora.'}
          </p>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Alterar senha">
          <PasswordForm />
        </Panel>
        <Panel title="Perfil">
          <ProfileForm fullName={profile.full_name} username={profile.username} />
          <p className="mt-6 text-xs text-zinc-500">
            Papel: <strong className="text-zinc-300">{profile.role}</strong>. Para adicionar outros administradores, veja o README.
          </p>
        </Panel>
      </div>
    </>
  );
}
