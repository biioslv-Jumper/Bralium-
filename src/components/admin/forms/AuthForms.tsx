'use client';

import Link from 'next/link';
import { Eye, EyeOff, KeyRound, LogIn } from 'lucide-react';
import { useState } from 'react';
import { login, requestPasswordReset, updatePassword, updateProfile } from '@/app/admin/actions/auth';
import { ActionForm } from '@/components/ui/ActionForm';
import { Input } from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';

function PasswordInput({ name, label, autoComplete }: { name: string; label: string; autoComplete: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input name={name} type={show ? 'text' : 'password'} label={label} required autoComplete={autoComplete} maxLength={72} className="pr-11" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute right-3 top-[34px] text-zinc-500 hover:text-white"
        aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  return (
    <ActionForm action={login} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ''} />
      <Input name="login" label="Usuário ou e-mail" required autoComplete="username" autoFocus maxLength={200} />
      <PasswordInput name="password" label="Senha" autoComplete="current-password" />
      <SubmitButton className="w-full" pendingText="Entrando...">
        <LogIn className="h-4 w-4" /> Entrar
      </SubmitButton>
      <p className="text-center text-sm">
        <Link href="/admin/recuperar-senha" className="text-brand-300 hover:text-brand-200">
          Esqueci minha senha
        </Link>
      </p>
    </ActionForm>
  );
}

export function ResetRequestForm() {
  return (
    <ActionForm action={requestPasswordReset} resetOnSuccess className="space-y-4">
      <Input name="login" label="Usuário ou e-mail" required autoComplete="username" />
      <SubmitButton className="w-full" pendingText="Enviando...">
        Enviar link de redefinição
      </SubmitButton>
      <p className="text-center text-sm">
        <Link href="/admin/login" className="text-zinc-400 hover:text-white">
          Voltar ao login
        </Link>
      </p>
    </ActionForm>
  );
}

export function PasswordForm() {
  return (
    <ActionForm action={updatePassword} resetOnSuccess className="space-y-4">
      <PasswordInput name="password" label="Nova senha" autoComplete="new-password" />
      <PasswordInput name="confirm" label="Confirmar nova senha" autoComplete="new-password" />
      <p className="text-xs text-zinc-500">Mínimo de 10 caracteres, com letra maiúscula, minúscula e número.</p>
      <SubmitButton>
        <KeyRound className="h-4 w-4" /> Alterar senha
      </SubmitButton>
    </ActionForm>
  );
}

export function ProfileForm({ fullName, username }: { fullName: string | null; username: string | null }) {
  return (
    <ActionForm action={updateProfile} className="space-y-4">
      <Input name="full_name" label="Nome" defaultValue={fullName ?? ''} maxLength={120} />
      <Input name="username" label="Nome de usuário (para login)" defaultValue={username ?? ''} hint="Permite entrar sem digitar o e-mail." maxLength={40} />
      <SubmitButton>Salvar perfil</SubmitButton>
    </ActionForm>
  );
}
