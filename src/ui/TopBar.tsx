import React, { useEffect, useState } from 'react';
import { FORMAT_PRESETS } from '../model/defaults';
import { doRedo, doUndo, openProjectDialog, save, saveAs, setProjectSettings, stop } from '../store/actions';
import { setState, useStore } from '../store/store';
import { IconButton, Select } from './controls';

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

export function TopBar() {
  const name = useStore((s) => s.project.name);
  const presetId = useStore((s) => s.project.settings.presetId);
  const canUndo = useStore((s) => s.canUndo);
  const canRedo = useStore((s) => s.canRedo);
  return (
    <header className="topbar">
      <div className="brand"><span className="logo">R</span><b>RAFA STUDIO</b><em>AI</em></div>
      <div className="tbgroup">
        <IconButton icon="newFile" tip="Novo projeto" onClick={() => setState({ modal: { kind: 'new' } })} testId="btn-new" />
        <IconButton icon="open" tip="Abrir projeto" onClick={openProjectDialog} testId="btn-open" />
        <IconButton icon="save" tip="Salvar (Ctrl+S)" onClick={save} testId="btn-save" />
        <button className="textbtn" onClick={saveAs} data-tip="Salvar como…">Salvar como</button>
        <span className="sep" />
        <IconButton icon="undo" tip="Desfazer (Ctrl+Z)" onClick={doUndo} disabled={!canUndo} testId="btn-undo" />
        <IconButton icon="redo" tip="Refazer (Ctrl+Shift+Z)" onClick={doRedo} disabled={!canRedo} testId="btn-redo" />
      </div>
      <div className="projname" data-testid="project-name">{name}<SaveStatus /></div>
      <div className="tbgroup right">
        <Select value={presetId} options={FORMAT_PRESETS.map((f) => ({ value: f.id, label: `${f.label} · ${f.ratio}` }))} onChange={(v) => setProjectSettings(v)} testId="format-select" />
        <button className="btn primary" onClick={() => { stop(); setState({ modal: { kind: 'export' } }); }} data-testid="btn-export" data-tip="Exportar (Ctrl+E)">EXPORTAR</button>
      </div>
    </header>
  );
}
