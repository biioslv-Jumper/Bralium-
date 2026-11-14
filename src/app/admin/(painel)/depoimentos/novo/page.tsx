import type { Metadata } from 'next';
import { TestimonialForm } from '@/components/admin/forms/TestimonialForm';
import { PageHeader } from '@/components/admin/PageHeader';

export const metadata: Metadata = { title: 'Novo depoimento' };

export default function NewTestimonialPage() {
  return (
    <>
      <PageHeader title="Adicionar depoimento" back={{ href: '/admin/depoimentos', label: 'Depoimentos' }} />
      <TestimonialForm />
    </>
  );
}
