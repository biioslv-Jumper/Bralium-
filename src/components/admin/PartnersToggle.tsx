'use client';

import { setPartnersEnabled } from '@/app/admin/actions/projects';
import { ToggleSwitch } from './ToggleSwitch';

/** "Exibir página de Parcerias": 🟢 Ativada / 🔴 Desativada */
export function PartnersToggle({ enabled }: { enabled: boolean }) {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-white/[0.07] bg-ink-900/70 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <p className="font-semibold text-white">Exibir página de Parcerias</p>
        <p className="mt-1 text-sm text-zinc-500">
          {enabled
            ? '🟢 Ativada — aparece no menu, na Home e os projetos ativos ficam públicos.'
            : '🔴 Desativada — some do menu e da Home; os projetos continuam salvos no banco.'}
        </p>
      </div>
      <ToggleSwitch checked={enabled} action={setPartnersEnabled} label="Exibir página de Parcerias" onLabel="🟢 Ativada" offLabel="🔴 Desativada" />
    </div>
  );
}
