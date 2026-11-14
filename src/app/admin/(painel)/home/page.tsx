import type { Metadata } from 'next';
import { ExternalLink } from 'lucide-react';
import { toggleHomeSection } from '@/app/admin/actions/content';
import { HomeSectionForm } from '@/components/admin/forms/HomeSectionForm';
import { PageHeader } from '@/components/admin/PageHeader';
import { ToggleSwitch } from '@/components/admin/ToggleSwitch';
import { buttonClasses } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/server';
import type { HomeSection } from '@/types';

export const metadata: Metadata = { title: 'Página inicial' };

const NOTES: Partial<Record<HomeSection['key'], string>> = {
  services: 'Mostra os serviços marcados como destaque (ou os primeiros ativos).',
  partners: 'Mostra os clientes dos projetos ativos. Depende da página de Parcerias estar ativada.',
  featured_projects: 'Mostra projetos em destaque. Depende da página de Parcerias estar ativada.',
  testimonials: 'Aparece somente se houver depoimentos ativos.',
  contact: 'Usa os dados de contato das Configurações.',
};

export default async function HomeAdminPage() {
  const supabase = await createClient();
  const { data } = await supabase.from('homepage_sections').select('*').order('sort_order');
  const sections = (data ?? []) as HomeSection[];

  return (
    <>
      <PageHeader
        title="Página inicial"
        description="Ative, desative, reordene e edite os textos de cada seção da Home."
        actions={
          <a href="/" target="_blank" className={buttonClasses('secondary', 'sm')}>
            <ExternalLink className="h-4 w-4" /> Ver Home
          </a>
        }
      />
      <div className="space-y-4">
        {sections.map((s) => (
          <details key={s.key} className="group rounded-2xl border border-white/[0.07] bg-ink-900/70 open:border-brand-500/30">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5">
              <div className="min-w-0">
                <p className="font-semibold text-white">{s.label}</p>
                <p className="truncate text-sm text-zinc-500">{s.title || '—'}</p>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <ToggleSwitch checked={s.is_active} action={toggleHomeSection.bind(null, s.key)} label={`Exibir ${s.label}`} onLabel="Visível" offLabel="Oculta" />
                <span className="text-xs text-brand-300 group-open:hidden">Editar ▾</span>
                <span className="hidden text-xs text-zinc-500 group-open:inline">Fechar ▴</span>
              </div>
            </summary>
            <div className="border-t border-white/[0.06] p-5">
              {NOTES[s.key] && <p className="mb-4 rounded-xl bg-white/[0.03] p-3 text-xs text-zinc-400">{NOTES[s.key]}</p>}
              <HomeSectionForm section={s} />
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
