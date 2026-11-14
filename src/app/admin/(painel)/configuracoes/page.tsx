import type { Metadata } from 'next';
import { SettingsForm } from '@/components/admin/forms/SettingsForm';
import { SocialLinksManager } from '@/components/admin/forms/SocialLinksManager';
import { PageHeader, Panel } from '@/components/admin/PageHeader';
import { PartnersToggle } from '@/components/admin/PartnersToggle';
import { createClient } from '@/lib/supabase/server';
import type { SiteSettings, SocialLink } from '@/types';

export const metadata: Metadata = { title: 'Configurações' };

export default async function SettingsPage() {
  const supabase = await createClient();
  const [{ data: settings }, { data: links }] = await Promise.all([
    supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('social_links').select('*').order('sort_order'),
  ]);

  if (!settings) {
    return <p className="text-rose-400">Configurações não encontradas. Execute as migrations do banco (veja o README).</p>;
  }

  return (
    <>
      <PageHeader title="Configurações do site" description="Informações da empresa, contato, textos e SEO — sem alterar código." />
      <div className="space-y-6">
        <PartnersToggle enabled={(settings as SiteSettings).partners_page_enabled} />
        <SettingsForm settings={settings as SiteSettings} />
        <Panel title="Redes sociais" description="Exibidas no rodapé. Desative para ocultar sem apagar.">
          <SocialLinksManager links={(links ?? []) as SocialLink[]} />
        </Panel>
      </div>
    </>
  );
}
