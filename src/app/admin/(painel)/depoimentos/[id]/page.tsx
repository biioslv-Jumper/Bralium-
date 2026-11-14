import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TestimonialForm } from '@/components/admin/forms/TestimonialForm';
import { PageHeader } from '@/components/admin/PageHeader';
import { createClient } from '@/lib/supabase/server';
import type { Testimonial } from '@/types';

export const metadata: Metadata = { title: 'Editar depoimento' };

export default async function EditTestimonialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase.from('testimonials').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  return (
    <>
      <PageHeader title="Editar depoimento" back={{ href: '/admin/depoimentos', label: 'Depoimentos' }} />
      <TestimonialForm testimonial={data as Testimonial} />
    </>
  );
}
