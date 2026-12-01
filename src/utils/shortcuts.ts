// Atalhos configuráveis (Configurações → Atalhos).
export const SHORTCUT_ACTIONS: { id: string; label: string; default: string }[] = [
  { id: 'playPause', label: 'Play / Pause', default: 'Space' },
  { id: 'save', label: 'Salvar', default: 'Ctrl+S' },
  { id: 'undo', label: 'Desfazer', default: 'Ctrl+Z' },
  { id: 'redo', label: 'Refazer', default: 'Ctrl+Shift+Z' },
  { id: 'export', label: 'Exportar', default: 'Ctrl+E' },
  { id: 'delete', label: 'Excluir', default: 'Delete' },
  { id: 'duplicate', label: 'Duplicar', default: 'Ctrl+D' },
  { id: 'split', label: 'Cortar no cursor', default: 'Ctrl+B' },
  { id: 'copy', label: 'Copiar', default: 'Ctrl+C' },
  { id: 'paste', label: 'Colar', default: 'Ctrl+V' },
  { id: 'marker', label: 'Adicionar marcador', default: 'M' },
  { id: 'studio', label: 'Alternar Modo Estúdio IA', default: 'Ctrl+Shift+I' },
  { id: 'chat', label: 'Focar o chat de IA', default: 'Ctrl+K' },
  { id: 'prevFrame', label: 'Quadro anterior', default: 'ArrowLeft' },
  { id: 'nextFrame', label: 'Próximo quadro', default: 'ArrowRight' },
  { id: 'start', label: 'Ir para o início', default: 'Home' },
  { id: 'end', label: 'Ir para o fim', default: 'End' },
];

/** Representação de uma tecla pressionada: "Ctrl+Shift+Z", "Space", "M". */
export function comboOf(e: KeyboardEvent): string {
  const k = e.key === ' ' ? 'Space' : e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(k)) return '';
  return [(e.ctrlKey || e.metaKey) && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', k].filter(Boolean).join('+');
}

export function keymap(overrides: Record<string, string> | undefined): Map<string, string> {
  const m = new Map<string, string>();
  for (const a of SHORTCUT_ACTIONS) m.set((overrides?.[a.id] || a.default).toUpperCase(), a.id);
  return m;
}

export function shortcutFor(id: string, overrides?: Record<string, string>) {
  return overrides?.[id] || SHORTCUT_ACTIONS.find((a) => a.id === id)?.default || '';
}
