import React, { useEffect, useRef, useState } from 'react';
import { useQueue } from '../export/queue';
import { FORMAT_PRESETS } from '../model/defaults';
import { addSceneAfterSelected, doRedo, doUndo, openProjectDialog, save, saveAs, setProjectSettings, stop } from '../store/actions';
import { clearNotifications, markNotificationsRead } from '../store/polish';
import { getState, setState, useStore } from '../store/store';
import { shortcutFor } from '../utils/shortcuts';
import { runAction } from './App';
import { IconButton, Select } from './controls';
import { Icon } from './icons';

function useNow(ms: number) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

function SaveStatus() {
  const dirty = useStore((s) => s.dirty);
  const savedAt = useStore((s) => s.savedAt);
  const path = useStore((s) => s.projectPath);
  const now = useNow(1000);
  let text: string;
  if (!path) text = dirty ? 'Não salvo · recuperação automática ativa' : 'Projeto novo';
  else if (dirty) text = 'Alterações pendentes…';
  else if (savedAt) {
    const s = Math.max(0, Math.round((now - savedAt) / 1000));
    text = s < 60 ? `Salvo há ${s} segundo${s === 1 ? '' : 's'}` : `Salvo há ${Math.round(s / 60)} min`;
  } else text = 'Salvo';
  return <span className={`savestatus ${dirty ? 'dirty' : ''}`} data-testid="save-status" title={path || ''}>{text}</span>;
}

function QueueButton() {
  const { jobs } = useQueue();
  const active = jobs.filter((j) => j.status === 'queued' || j.status === 'running');
  const running = jobs.find((j) => j.status === 'running');
  return (
    <button className="queuebtn" onClick={() => setState({ modal: { kind: 'queue' } })} data-tip="Fila e histórico de exportação" data-testid="btn-queue">
      <Icon name="queue" size={16} />
      {active.length > 0 && <span className="qbadge">{running?.progress ? running.progress.percent + '%' : active.length}</span>}
    </button>
  );
}

function Notifications() {
  const list = useStore((s) => s.notifications);
  const [open, setOpen] = useState(false);
  const unread = list.filter((n) => !n.read).length;
  return (
    <div className="menuwrap">
      <button className="queuebtn" onClick={() => { setOpen(!open); if (!open) setTimeout(markNotificationsRead, 1500); }} data-tip="Notificações" data-testid="btn-notifications">
        <Icon name="bell" size={16} />{unread > 0 && <span className="qbadge">{unread}</span>}
      </button>
      {open && (
        <div className="dropdown notif" onMouseLeave={() => setOpen(false)} data-testid="notifications">
          <div className="ddhead"><b>Notificações</b><button className="linkbtn" onClick={clearNotifications}>limpar</button></div>
          {!list.length && <p className="muted small" style={{ padding: 10 }}>Nada por aqui.</p>}
          {list.slice(0, 40).map((n) => <div key={n.id} className={`nitem ${n.kind} ${n.read ? '' : 'unread'}`}><span>{n.text}</span><em>{new Date(n.at).toLocaleTimeString()}</em></div>)}
        </div>
      )}
    </div>
  );
}

type Item = { label: string; action: () => void; shortcut?: string; disabled?: boolean; testId?: string } | 'sep';

function Menu({ label, items }: { label: string; items: Item[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, [open]);
  return (
    <div className="menuwrap" ref={ref}>
      <button className={`menubtn ${open ? 'on' : ''}`} onClick={() => setOpen(!open)} data-testid={'menu-' + label}>{label}</button>
      {open && (
        <div className="dropdown">
          {items.map((it, i) => it === 'sep' ? <div key={i} className="ddsep" /> : (
            <button key={i} className="dditem" disabled={it.disabled} onClick={() => { setOpen(false); it.action(); }} data-testid={it.testId}>
              <span>{it.label}</span>{it.shortcut && <em>{it.shortcut}</em>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  const name = useStore((s) => s.project.name);
  const presetId = useStore((s) => s.project.settings.presetId);
  const canUndo = useStore((s) => s.canUndo);
  const canRedo = useStore((s) => s.canRedo);
  const layout = useStore((s) => s.layout);
  const sc = useStore((s) => s.settings?.shortcuts);
  const k = (id: string) => shortcutFor(id, sc);
  const panel = (p: Parameters<typeof setState>[0]['panel']) => () => { if (getState().layout === 'studio') setState({ layout: 'classic' }); setState({ panel: p }); };
  return (
    <header className="topbar">
      <div className="brand"><span className="logo">R</span><b>RAFA STUDIO</b><em>AI</em></div>
      <nav className="menubar">
        <Menu label="Arquivo" items={[
          { label: 'Novo projeto…', action: () => setState({ modal: { kind: 'new' } }), testId: 'mi-new' },
          { label: 'Abrir…', action: openProjectDialog },
          { label: 'Salvar', action: save, shortcut: k('save') },
          { label: 'Salvar como…', action: saveAs },
          'sep',
          { label: 'Importar arquivos…', action: () => { setState({ panel: 'assets', layout: 'classic' }); setTimeout(() => (document.querySelector('[data-testid=file-input]') as HTMLInputElement | null)?.click(), 50); } },
          { label: 'Exportar…', action: () => { stop(); setState({ modal: { kind: 'export' } }); }, shortcut: k('export') },
          { label: 'Fila de exportação', action: () => setState({ modal: { kind: 'queue' } }) },
          'sep',
          { label: 'Configurações', action: () => setState({ modal: { kind: 'settings' } }), testId: 'mi-settings' },
        ]} />
        <Menu label="Editar" items={[
          { label: 'Desfazer', action: doUndo, shortcut: k('undo'), disabled: !canUndo },
          { label: 'Refazer', action: doRedo, shortcut: k('redo'), disabled: !canRedo },
          'sep',
          { label: 'Copiar', action: () => runAction('copy'), shortcut: k('copy') },
          { label: 'Colar', action: () => runAction('paste'), shortcut: k('paste') },
          { label: 'Duplicar', action: () => runAction('duplicate'), shortcut: k('duplicate') },
          { label: 'Cortar no cursor', action: () => runAction('split'), shortcut: k('split') },
          { label: 'Excluir', action: () => runAction('delete'), shortcut: k('delete') },
          'sep',
          { label: 'Adicionar marcador', action: () => runAction('marker'), shortcut: k('marker'), testId: 'mi-marker' },
        ]} />
        <Menu label="Inserir" items={[
          { label: 'Cena', action: addSceneAfterSelected },
          { label: 'Texto', action: panel('text') },
          { label: 'Partículas', action: panel('particles') },
          { label: 'Efeitos e transições', action: panel('effects') },
          { label: 'Áudio e narração', action: panel('audio') },
          { label: 'Legendas', action: panel('captions') },
          { label: 'Personagem', action: panel('characters') },
        ]} />
        <Menu label="IA" items={[
          { label: 'AI Director', action: panel('ai') },
          { label: 'Chat de edição', action: () => runAction('chat'), shortcut: k('chat') },
          { label: 'Gerar Short', action: panel('shorts') },
          { label: 'Edição automática', action: panel('autoedit') },
          { label: 'Templates e lote', action: panel('templates') },
          'sep',
          { label: 'Providers de IA…', action: () => setState({ modal: { kind: 'settings', tab: 'ai' } }) },
        ]} />
        <Menu label="Exibir" items={[
          { label: layout === 'studio' ? 'Modo clássico' : 'Modo Estúdio IA', action: () => runAction('studio'), shortcut: k('studio'), testId: 'mi-studio' },
          { label: 'Prévia: qualidade alta', action: () => setState({ previewQuality: 'high' }) },
          { label: 'Prévia: qualidade automática', action: () => setState({ previewQuality: 'auto' }) },
          { label: 'Recursos do sistema', action: panel('system') },
          { label: 'Diagnóstico', action: () => setState({ modal: { kind: 'settings', tab: 'diagnostics' } }) },
        ]} />
        <Menu label="Ajuda" items={[
          { label: 'Atalhos de teclado', action: () => setState({ modal: { kind: 'settings', tab: 'shortcuts' } }) },
          { label: 'Sobre o Rafa Studio AI', action: () => setState({ modal: { kind: 'about' } }) },
        ]} />
      </nav>
      <div className="tbgroup">
        <IconButton icon="undo" tip={`Desfazer (${k('undo')})`} onClick={doUndo} disabled={!canUndo} testId="btn-undo" />
        <IconButton icon="redo" tip={`Refazer (${k('redo')})`} onClick={doRedo} disabled={!canRedo} testId="btn-redo" />
        <IconButton icon="newFile" tip="Novo projeto" onClick={() => setState({ modal: { kind: 'new' } })} testId="btn-new" />
        <IconButton icon="open" tip="Abrir projeto" onClick={openProjectDialog} testId="btn-open" />
        <IconButton icon="save" tip={`Salvar (${k('save')})`} onClick={save} testId="btn-save" />
        <button className="textbtn" onClick={saveAs} data-tip="Salvar como…">Salvar como</button>
      </div>
      <div className="projname" data-testid="project-name">{name}<SaveStatus /></div>
      <div className="tbgroup right">
        <button className={`studiotoggle ${layout === 'studio' ? 'on' : ''}`} onClick={() => runAction('studio')} data-testid="btn-studio" data-tip={`Modo Estúdio IA (${k('studio')})`}><Icon name="sparkle" size={13} /> Estúdio IA</button>
        <Select value={presetId} options={FORMAT_PRESETS.map((f) => ({ value: f.id, label: `${f.label} · ${f.ratio}` }))} onChange={(v) => setProjectSettings(v)} testId="format-select" />
        <Notifications />
        <IconButton icon="settings" tip="Configurações" onClick={() => setState({ modal: { kind: 'settings' } })} testId="btn-settings" />
        <QueueButton />
        <button className="btn primary" onClick={() => { stop(); setState({ modal: { kind: 'export' } }); }} data-testid="btn-export" data-tip={`Exportar (${k('export')})`}>EXPORTAR</button>
      </div>
    </header>
  );
}
