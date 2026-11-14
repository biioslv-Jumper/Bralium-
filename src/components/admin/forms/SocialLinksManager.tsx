'use client';

import { Trash2 } from 'lucide-react';
import { deleteSocialLink, saveSocialLink } from '@/app/admin/actions/content';
import { ActionForm } from '@/components/ui/ActionForm';
import { ConfirmButton } from '@/components/ui/ConfirmButton';
import { Input, Select } from '@/components/ui/Field';
import { SubmitButton } from '@/components/ui/SubmitButton';
import { SOCIAL_PLATFORMS } from '@/lib/constants';
import { SocialIcon } from '@/lib/icons';
import type { SocialLink } from '@/types';

function LinkRow({ link }: { link?: SocialLink }) {
  return (
    <ActionForm
      key={link?.id ?? 'new'}
      action={saveSocialLink.bind(null, link?.id ?? null)}
      resetOnSuccess={!link}
      className="grid items-end gap-3 rounded-xl border border-white/[0.07] bg-ink-900/60 p-4 md:grid-cols-[150px_1fr_1.5fr_80px_auto]"
    >
      <Select name="platform" label="Rede" defaultValue={link?.platform ?? 'instagram'}>
        {SOCIAL_PLATFORMS.map((p) => (
          <option key={p} value={p}>
            {p}
          </option>
        ))}
      </Select>
      <Input name="label" label="Nome" defaultValue={link?.label ?? ''} placeholder="Instagram" />
      <Input name="url" type="url" label="URL" required defaultValue={link?.url ?? ''} placeholder="https://..." />
      <Input name="sort_order" type="number" min={0} label="Ordem" defaultValue={link?.sort_order ?? 0} />
      <div className="flex items-center gap-2 pb-1">
        <label className="flex items-center gap-1.5 text-xs text-zinc-400">
          <input type="checkbox" name="is_active" defaultChecked={link?.is_active ?? true} className="h-4 w-4 accent-brand-500" /> Ativo
        </label>
        <SubmitButton size="sm" pendingText="...">
          {link ? 'Salvar' : 'Adicionar'}
        </SubmitButton>
        {link && (
          <ConfirmButton action={deleteSocialLink.bind(null, link.id)} confirm="Remover esta rede social?" confirmLabel="Remover" ariaLabel="Remover rede social">
            <Trash2 className="h-4 w-4 text-rose-400" />
          </ConfirmButton>
        )}
      </div>
    </ActionForm>
  );
}

export function SocialLinksManager({ links }: { links: SocialLink[] }) {
  return (
    <div className="space-y-3">
      {links.map((l) => (
        <div key={l.id} className="flex items-start gap-3">
          <span className="mt-9 hidden h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-zinc-300 md:grid">
            <SocialIcon platform={l.platform} className="h-4 w-4" />
          </span>
          <div className="flex-1">
            <LinkRow link={l} />
          </div>
        </div>
      ))}
      <p className="pt-2 text-sm font-medium text-zinc-300">Adicionar nova rede</p>
      <LinkRow />
    </div>
  );
}
