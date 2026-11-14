'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { saveHomeSection } from '@/app/admin/actions/content';
import { ActionForm } from '@/components/ui/ActionForm';
import { Input, Switch, Textarea } from '@/components/ui/Field';
import { IconPicker } from '@/components/ui/IconPicker';
import { ImageUpload } from '@/components/ui/ImageUpload';
import { SubmitButton } from '@/components/ui/SubmitButton';
import type { DifferentialItem, HomeSection } from '@/types';

export function HomeSectionForm({ section }: { section: HomeSection }) {
  const c = section.content ?? {};
  return (
    <ActionForm action={saveHomeSection} className="space-y-4">
      <input type="hidden" name="key" value={section.key} />
      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <Switch name="is_active" label="Exibir esta seção na Home" defaultChecked={section.is_active} />
        <Input name="sort_order" type="number" min={0} label="Ordem" defaultValue={section.sort_order} />
      </div>
      <Input name="title" label="Título" defaultValue={section.title ?? ''} maxLength={200} />
      <Textarea name="subtitle" label="Subtítulo" rows={2} defaultValue={section.subtitle ?? ''} maxLength={600} />

      {section.key === 'hero' && (
        <>
          <Input name="badge" label="Selo acima do título" defaultValue={c.badge ?? ''} maxLength={80} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input name="primary_label" label="Botão principal — texto" defaultValue={c.primary_label ?? ''} />
            <Input name="primary_href" label="Botão principal — link" defaultValue={c.primary_href ?? ''} placeholder="/orcamento" />
            <Input name="secondary_label" label="Botão secundário — texto" defaultValue={c.secondary_label ?? ''} />
            <Input name="secondary_href" label="Botão secundário — link" defaultValue={c.secondary_href ?? ''} placeholder="/servicos" />
          </div>
          <StatsEditor initial={c.stats ?? []} />
          <ImageUpload name="image_url" folder="home" label="Imagem/banner do topo (opcional)" defaultValue={c.image_url} hint="Sem imagem, é exibida a ilustração padrão." />
        </>
      )}

      {section.key === 'cta' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input name="button_label" label="Texto do botão" defaultValue={c.button_label ?? ''} />
          <Input name="button_href" label="Link do botão" defaultValue={c.button_href ?? ''} placeholder="/orcamento" />
        </div>
      )}

      {(section.key === 'services' || section.key === 'featured_projects' || section.key === 'partners') && (
        <Input name="limit" type="number" min={1} max={24} label="Quantidade de itens exibidos" defaultValue={c.limit ?? 6} wrapperClassName="max-w-xs" />
      )}

      {section.key === 'differentials' && <DifferentialsEditor initial={c.items ?? []} />}

      <SubmitButton>Salvar seção</SubmitButton>
    </ActionForm>
  );
}

function StatsEditor({ initial }: { initial: { value: string; label: string }[] }) {
  const [stats, setStats] = useState(initial);
  return (
    <div className="space-y-2">
      <input type="hidden" name="stats" value={JSON.stringify(stats.filter((s) => s.value || s.label))} />
      <p className="text-sm font-medium text-zinc-200">Números em destaque</p>
      {stats.map((s, i) => (
        <div key={i} className="flex gap-2">
          <input className="input-base w-28" value={s.value} maxLength={20} placeholder="100%" onChange={(e) => setStats(stats.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} aria-label="Valor" />
          <input className="input-base flex-1" value={s.label} maxLength={60} placeholder="Descrição" onChange={(e) => setStats(stats.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label="Descrição" />
          <button type="button" onClick={() => setStats(stats.filter((_, j) => j !== i))} className="rounded-lg px-2 text-rose-400 hover:bg-rose-500/10" aria-label="Remover">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      ))}
      {stats.length < 6 && (
        <button type="button" onClick={() => setStats([...stats, { value: '', label: '' }])} className="inline-flex items-center gap-1.5 text-sm text-brand-300 hover:text-brand-200">
          <Plus className="h-4 w-4" /> Adicionar número
        </button>
      )}
    </div>
  );
}

function DifferentialsEditor({ initial }: { initial: DifferentialItem[] }) {
  const [items, setItems] = useState(initial.map((it, i) => ({ ...it, _k: i })));
  const [nextKey, setNextKey] = useState(initial.length);
  const update = (k: number, patch: Partial<DifferentialItem>) => setItems((list) => list.map((it) => (it._k === k ? { ...it, ...patch } : it)));
  const move = (i: number, d: -1 | 1) =>
    setItems((list) => {
      const n = [...list];
      if (i + d < 0 || i + d >= n.length) return list;
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  return (
    <div className="space-y-3">
      <input type="hidden" name="items" value={JSON.stringify(items.filter((i) => i.title.trim()).map(({ icon, title, description }) => ({ icon, title, description })))} />
      <p className="text-sm font-medium text-zinc-200">Itens ({items.length})</p>
      {items.map((it, i) => (
        <div key={it._k} className="space-y-3 rounded-xl border border-white/[0.07] bg-ink-900/60 p-4">
          <div className="grid gap-3 sm:grid-cols-[200px_1fr]">
            <IconPicker defaultValue={it.icon} onChange={(icon) => update(it._k, { icon })} />
            <div className="space-y-1.5">
              <span className="block text-sm font-medium text-zinc-200">Título</span>
              <input className="input-base" value={it.title} maxLength={80} onChange={(e) => update(it._k, { title: e.target.value })} />
            </div>
          </div>
          <textarea className="input-base" rows={2} maxLength={300} value={it.description} onChange={(e) => update(it._k, { description: e.target.value })} aria-label="Descrição" />
          <div className="flex justify-between">
            <div className="flex gap-1">
              <button type="button" onClick={() => move(i, -1)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10" aria-label="Subir">
                <ArrowUp className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => move(i, 1)} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10" aria-label="Descer">
                <ArrowDown className="h-4 w-4" />
              </button>
            </div>
            <button type="button" onClick={() => setItems(items.filter((x) => x._k !== it._k))} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/10">
              <Trash2 className="h-4 w-4" /> Remover
            </button>
          </div>
        </div>
      ))}
      {items.length < 16 && (
        <button
          type="button"
          onClick={() => {
            setItems([...items, { icon: 'Sparkles', title: '', description: '', _k: nextKey }]);
            setNextKey(nextKey + 1);
          }}
          className="inline-flex items-center gap-1.5 text-sm text-brand-300 hover:text-brand-200"
        >
          <Plus className="h-4 w-4" /> Adicionar diferencial
        </button>
      )}
    </div>
  );
}
