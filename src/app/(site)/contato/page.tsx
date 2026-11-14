import type { Metadata } from 'next';
import { ContactForm } from '@/components/site/ContactForm';
import { ContactInfo } from '@/components/site/ContactInfo';
import { PageHero } from '@/components/site/PageHero';
import { getSiteSettings } from '@/lib/data/public';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Contato',
  description: 'Fale com a nossa equipe. Envie sua mensagem e retornaremos o quanto antes.',
  alternates: { canonical: '/contato' },
};

export default async function ContactPage() {
  const settings = await getSiteSettings();
  return (
    <>
      <PageHero eyebrow="Contato" title="Vamos conversar?" subtitle="Tire dúvidas, envie sugestões ou conte sobre seu projeto. Respondemos rapidamente." />
      <section className="container grid gap-10 pb-24 lg:grid-cols-[0.8fr_1.2fr]">
        <ContactInfo settings={settings} />
        <ContactForm />
      </section>
    </>
  );
}
