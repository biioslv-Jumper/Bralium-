'use client';

import { saveSettings } from '@/app/admin/actions/content';
import { ActionForm } from '@/components/ui/ActionForm';
import { Input, Textarea } from '@/components/ui/Field';
import { ImageUpload } from '@/components/ui/ImageUpload';
import type { SiteSettings } from '@/types';
import { Panel } from '../PageHeader';
import { FormActions } from './FormActions';

export function SettingsForm({ settings }: { settings: SiteSettings }) {
  const s = settings;
  return (
    <ActionForm action={saveSettings} className="space-y-6">
      <Panel title="Empresa e identidade visual">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input name="company_name" label="Nome da empresa" required defaultValue={s.company_name} maxLength={120} />
          <Input name="tagline" label="Slogan / subtítulo" defaultValue={s.tagline ?? ''} maxLength={160} />
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-3">
          <ImageUpload name="logo_url" folder="branding" label="Logo completo (opcional)" defaultValue={s.logo_url} aspect="aspect-[3/1]" hint="Substitui o símbolo + nome no topo. PNG transparente." />
          <ImageUpload name="logo_mark_url" folder="branding" label="Símbolo (ícone)" defaultValue={s.logo_mark_url} aspect="aspect-square" hint="Usado ao lado do nome quando não há logo completo." />
          <ImageUpload name="favicon_url" folder="branding" label="Favicon" defaultValue={s.favicon_url} aspect="aspect-square" hint="PNG ou ICO quadrado (ex.: 512×512)." />
        </div>
      </Panel>

      <Panel title="Informações de contato">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input name="whatsapp" type="tel" label="WhatsApp" defaultValue={s.whatsapp ?? ''} placeholder="(11) 99999-9999" hint="Ativa o botão flutuante do WhatsApp." />
          <Input name="phone" type="tel" label="Telefone" defaultValue={s.phone ?? ''} />
          <Input name="email" type="email" label="E-mail" defaultValue={s.email ?? ''} />
          <Input name="business_hours" label="Horário de atendimento" defaultValue={s.business_hours ?? ''} />
          <Input name="address" label="Endereço" defaultValue={s.address ?? ''} />
          <Input name="city" label="Cidade / UF" defaultValue={s.city ?? ''} />
        </div>
      </Panel>

      <Panel title="Textos institucionais" description="Usados nas páginas Sobre nós, Soluções e no rodapé.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input name="about_title" label="Título da página Sobre" defaultValue={s.about_title ?? ''} wrapperClassName="sm:col-span-2" />
          <Textarea name="about_text" label="Texto Sobre nós" rows={6} defaultValue={s.about_text ?? ''} hint="Separe parágrafos com uma linha em branco." wrapperClassName="sm:col-span-2" />
          <Textarea name="mission" label="Missão" rows={3} defaultValue={s.mission ?? ''} />
          <Textarea name="vision" label="Visão" rows={3} defaultValue={s.vision ?? ''} />
          <Textarea name="company_values" label="Valores" rows={3} defaultValue={s.company_values ?? ''} />
          <Textarea name="footer_text" label="Texto do rodapé" rows={3} defaultValue={s.footer_text ?? ''} />
          <Input name="solutions_title" label="Título da página Soluções" defaultValue={s.solutions_title ?? ''} />
          <Textarea name="solutions_text" label="Subtítulo da página Soluções" rows={2} defaultValue={s.solutions_text ?? ''} />
        </div>
      </Panel>

      <Panel title="Página de Parcerias" description="O liga/desliga fica em Projetos / Parcerias.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input name="partners_page_title" label="Título (também usado no menu)" required defaultValue={s.partners_page_title} placeholder="Parcerias ou Projetos realizados" />
          <Input name="partners_page_subtitle" label="Subtítulo" defaultValue={s.partners_page_subtitle ?? ''} />
        </div>
      </Panel>

      <Panel title="SEO" description="Como o site aparece no Google e ao ser compartilhado.">
        <div className="grid gap-4 sm:grid-cols-2">
          <Input name="seo_title" label="Título padrão (até 70)" defaultValue={s.seo_title ?? ''} maxLength={70} />
          <Input name="site_url" type="url" label="URL do site" defaultValue={s.site_url ?? ''} placeholder="https://www.seudominio.com.br" />
          <Textarea name="seo_description" label="Meta description (até 170)" rows={2} maxLength={170} defaultValue={s.seo_description ?? ''} wrapperClassName="sm:col-span-2" />
          <Input name="seo_keywords" label="Palavras-chave" defaultValue={s.seo_keywords ?? ''} hint="Separe por vírgula." wrapperClassName="sm:col-span-2" />
        </div>
        <div className="mt-5 max-w-md">
          <ImageUpload name="og_image_url" folder="seo" label="Imagem de compartilhamento (Open Graph)" defaultValue={s.og_image_url} hint="1200×630 px recomendado." />
        </div>
      </Panel>

      <FormActions label="Salvar configurações" />
    </ActionForm>
  );
}
