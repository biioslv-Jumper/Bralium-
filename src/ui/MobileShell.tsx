// INTERFACE MOBILE: prévia no topo, timeline compacta, barra de abas embaixo e painéis em gavetas.
// Reaproveita todos os painéis e o Inspector do desktop.
import React, { useEffect, useState } from 'react';
import { host } from '../host/host';
import { addSceneAfterSelected, doRedo, doUndo, openProjectDialog, save, saveAs, stop } from '../store/actions';
import { PanelId, setState, toast, useStore } from '../store/store';
import { ChatView, DirectorPanel } from './AiPanels';
import { ErrorBoundary } from './ErrorBoundary';
import { Icon } from './icons';
import { Inspector } from './Inspector';
import { Modals } from './Modals';
import { Preview } from './Preview';
import { PanelContent } from './Sidebar';
import { Timeline } from './Timeline';

type Sheet = { kind: 'panel'; panel: PanelId; title: string } | { kind: 'inspector' } | { kind: 'ai' } | { kind: 'more' } | null;

const MORE: { panel: PanelId; label: string; icon: string }[] = [
  { panel: 'camera', label: 'Câmera', icon: 'camera' }, { panel: 'particles', label: 'Partículas', icon: 'particles' },
  { panel: 'audio', label: 'Áudio', icon: 'audio' }, { panel: 'captions', label: 'Legendas', icon: 'captions' },
  { panel: 'characters', label: 'Personagens', icon: 'user' }, { panel: 'shorts', label: 'Gerar Short', icon: 'bolt' },
  { panel: 'autoedit', label: 'Auto edição', icon: 'scissors' }, { panel: 'templates', label: 'Templates', icon: 'layers' },
  { panel: 'system', label: 'Sistema', icon: 'cpu' },
];

export function MobileShell() {
  const [sheet, setSheet] = useState<Sheet>(null);
  const [aiTab, setAiTab] = useState<'chat' | 'director'>('chat');
  const name = useStore((s) => s.project.name);
  const dirty = useStore((s) => s.dirty);
  const canUndo = useStore((s) => s.canUndo);
  const canRedo = useStore((s) => s.canRedo);
  const selected = useStore((s) => !!(s.selection.clipId || s.selection.cameraSceneId || s.selection.trackId));
  const toasts = useStore((s) => s.toasts);
  const ready = useStore((s) => s.ready);
  useEffect(() => {
    const on = () => toast('Este navegador não deixou salvar no aparelho (aba privada?). Você pode editar e exportar, mas o projeto some ao fechar. Use o Safari normal ou "Adicionar à Tela de Início".', 'error', 9000);
    window.addEventListener('rafa-storage-fallback', on);
    return () => window.removeEventListener('rafa-storage-fallback', on);
  }, []);
  const open = (panel: PanelId, title: string) => { setState({ panel }); setSheet({ kind: 'panel', panel, title }); };
  const tab = (id: string) => (sheet && ((sheet.kind === 'panel' && sheet.panel === id) || sheet.kind === id) ? 'on' : '');

  return (
    <div className="mobile" data-testid="mobile">
      <header className="m-top">
        <button className="m-icon" onClick={() => setSheet({ kind: 'more' })} aria-label="Menu" data-testid="m-menu"><Icon name="menu" size={20} /></button>
        <div className="m-title"><b>{name}</b><span className={dirty ? 'dirty' : ''}>{dirty ? 'alterado' : 'salvo'}</span></div>
        <button className="m-icon" disabled={!canUndo} onClick={doUndo} aria-label="Desfazer" data-testid="m-undo"><Icon name="undo" size={19} /></button>
        <button className="m-icon" disabled={!canRedo} onClick={doRedo} aria-label="Refazer"><Icon name="redo" size={19} /></button>
        <button className="btn primary m-export" onClick={() => { stop(); setState({ modal: { kind: 'export' } }); }} data-testid="btn-export">Exportar</button>
      </header>
      <div className="m-preview"><ErrorBoundary name="Prévia"><Preview /></ErrorBoundary></div>
      <div className="m-timeline"><ErrorBoundary name="Timeline"><Timeline /></ErrorBoundary></div>
      {selected && !sheet && <button className="m-fab" onClick={() => setSheet({ kind: 'inspector' })} data-testid="m-edit"><Icon name="sparkle" size={16} /> Editar</button>}
      <nav className="m-tabs">
        <button className={tab('scenes')} onClick={() => open('scenes', 'Cenas')} data-testid="m-tab-scenes"><Icon name="scenes" size={20} /><span>Cenas</span></button>
        <button className={tab('assets')} onClick={() => open('assets', 'Mídia')} data-testid="m-tab-assets"><Icon name="image" size={20} /><span>Mídia</span></button>
        <button className={tab('text')} onClick={() => open('text', 'Texto')} data-testid="m-tab-text"><Icon name="text" size={20} /><span>Texto</span></button>
        <button className={tab('ai')} onClick={() => setSheet({ kind: 'ai' })} data-testid="m-tab-ai"><Icon name="chat" size={20} /><span>IA</span></button>
        <button className={tab('effects')} onClick={() => open('effects', 'Efeitos')} data-testid="m-tab-effects"><Icon name="effects" size={20} /><span>Efeitos</span></button>
        <button className={tab('more')} onClick={() => setSheet({ kind: 'more' })} data-testid="m-tab-more"><Icon name="menu" size={20} /><span>Mais</span></button>
      </nav>
      {sheet && (
        <div className="m-sheet-back" onPointerDown={(e) => { if (e.target === e.currentTarget) setSheet(null); }}>
          <div className={`m-sheet ${sheet.kind}`} data-testid="m-sheet">
            <div className="m-sheet-head">
              <span className="grip" />
              <b>{sheet.kind === 'panel' ? sheet.title : sheet.kind === 'inspector' ? 'Editar' : sheet.kind === 'ai' ? 'IA' : 'Menu'}</b>
              <button className="m-icon" onClick={() => setSheet(null)} aria-label="Fechar" data-testid="m-sheet-close"><Icon name="close" size={18} /></button>
            </div>
            <div className="m-sheet-body">
              <ErrorBoundary name="Painel">
                {sheet.kind === 'panel' && <div className="panel"><PanelContent panel={sheet.panel} /></div>}
                {sheet.kind === 'inspector' && <Inspector />}
                {sheet.kind === 'ai' && (
                  <div className="m-ai">
                    <div className="seg m-seg">
                      <button className={aiTab === 'chat' ? 'on' : ''} onClick={() => setAiTab('chat')}>Chat de edição</button>
                      <button className={aiTab === 'director' ? 'on' : ''} onClick={() => setAiTab('director')} data-testid="m-ai-director">AI Director</button>
                    </div>
                    {aiTab === 'chat' ? <ChatView compact /> : <div className="panel"><DirectorPanel /></div>}
                  </div>
                )}
                {sheet.kind === 'more' && (
                  <div className="m-more">
                    <div className="m-grid">
                      <button onClick={() => { setSheet(null); setState({ modal: { kind: 'new' } }); }} data-testid="m-new"><Icon name="newFile" size={22} /><span>Novo</span></button>
                      <button onClick={() => { setSheet(null); openProjectDialog(); }} data-testid="m-open"><Icon name="open" size={22} /><span>Abrir</span></button>
                      <button onClick={() => { setSheet(null); save(); }} data-testid="m-save"><Icon name="save" size={22} /><span>Salvar</span></button>
                      <button onClick={() => { setSheet(null); saveAs(); }}><Icon name="save" size={22} /><span>Salvar como</span></button>
                      <button onClick={() => { addSceneAfterSelected(); setSheet(null); }}><Icon name="plus" size={22} /><span>Nova cena</span></button>
                      <button onClick={() => { setSheet(null); setState({ modal: { kind: 'queue' } }); }}><Icon name="queue" size={22} /><span>Exportações</span></button>
                      {MORE.map((m) => <button key={m.panel} onClick={() => open(m.panel, m.label)} data-testid={'m-more-' + m.panel}><Icon name={m.icon} size={22} /><span>{m.label}</span></button>)}
                      <button onClick={() => { setSheet(null); setState({ modal: { kind: 'settings' } }); }} data-testid="m-settings"><Icon name="settings" size={22} /><span>Configurações</span></button>
                    </div>
                    <p className="hint">{host.kind === 'browser' ? 'Seus projetos ficam salvos neste aparelho (no navegador). Para não perder nada, use "Adicionar à tela inicial" e exporte os vídeos prontos.' : ''}</p>
                  </div>
                )}
              </ErrorBoundary>
            </div>
          </div>
        </div>
      )}
      <ErrorBoundary name="Janela"><Modals /></ErrorBoundary>
      {!ready && <div className="loading">Iniciando Rafa Studio AI…</div>}
      <div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}</div>
    </div>
  );
}
