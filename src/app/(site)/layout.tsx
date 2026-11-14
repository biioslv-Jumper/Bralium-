import { Footer } from '@/components/site/Footer';
import { Header, type NavItem } from '@/components/site/Header';
import { Logo } from '@/components/site/Logo';
import { WhatsAppFloat } from '@/components/site/WhatsAppFloat';
import { getSiteSettings, getSocialLinks } from '@/lib/data/public';

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, social] = await Promise.all([getSiteSettings(), getSocialLinks()]);

  // O item "Parcerias" só aparece quando a página está ativada no painel.
  const nav: NavItem[] = [
    { href: '/', label: 'Início' },
    { href: '/servicos', label: 'Serviços' },
    { href: '/solucoes', label: 'Soluções' },
    ...(settings.partners_page_enabled ? [{ href: '/parcerias', label: settings.partners_page_title || 'Parcerias' }] : []),
    { href: '/sobre', label: 'Sobre nós' },
    { href: '/contato', label: 'Contato' },
  ];

  const orgJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: settings.company_name,
    description: settings.seo_description ?? undefined,
    email: settings.email ?? undefined,
    telephone: settings.phone ?? settings.whatsapp ?? undefined,
    sameAs: social.map((s) => s.url),
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <Header logo={<Logo name={settings.company_name} logoUrl={settings.logo_url} markUrl={settings.logo_mark_url} />} nav={nav} />
      <main id="conteudo" className="flex-1">
        {children}
      </main>
      <Footer settings={settings} social={social} nav={nav} />
      <WhatsAppFloat number={settings.whatsapp} companyName={settings.company_name} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd).replace(/</g, '\\u003c') }} />
    </div>
  );
}
