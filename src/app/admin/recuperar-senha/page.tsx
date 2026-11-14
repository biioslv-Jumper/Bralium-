import type { Metadata } from 'next';
import { ResetRequestForm } from '@/components/admin/forms/AuthForms';
import { AuthCard } from '../AuthCard';

export const metadata: Metadata = { title: 'Recuperar senha' };

export default function ResetPage() {
  return (
    <AuthCard title="Recuperar senha" subtitle="Enviaremos um link para o e-mail cadastrado.">
      <ResetRequestForm />
    </AuthCard>
  );
}
