// Categorias da tela de configurações (as demais categorias entram na Fase 10).
import React from 'react';

export const SETTINGS_TABS: { id: string; label: string }[] = [
  { id: 'ai', label: 'IA' },
];

export function GeneralTabs({ tab }: { tab: string }) {
  return <p className="muted">Categoria "{tab}" indisponível.</p>;
}
