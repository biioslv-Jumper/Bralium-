import React, { useEffect, useState } from 'react';
import { host } from '../host/host';
import {
  autosaveTick, deleteSelection, doRedo, doUndo, duplicateSelection, importFiles, newProject, save, seek, splitAtPlayhead, stepFrames, stop, togglePlay,
} from '../store/actions';
import { getState, setState, toast, useStore } from '../store/store';
import { totalDuration } from '../model/project';
import { copySelection, paste } from '../store/motion';
import { loadSettings } from '../store/ai';
import { Inspector } from './Inspector';
import { Modals } from './Modals';
import { Preview } from './Preview';
import { Sidebar } from './Sidebar';
import { Timeline } from './Timeline';
import { TopBar } from './TopBar';

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const k = e.key.toLowerCase();
      if (mod && k === 's') { e.preventDefault(); save(); return; }
      if (mod && k === 'e') { e.preventDefault(); stop(); setState({ modal: { kind: 'export' } }); return; }
      if (getState().modal) { if (e.key === 'Escape' && getState().modal?.kind !== 'recovery') setState({ modal: null }); return; }
      if (isTyping(e)) return;
      if (mod && k === 'z' && e.shiftKey) { e.preventDefault(); doRedo(); return; }
      if (mod && k === 'y') { e.preventDefault(); doRedo(); return; }
      if (mod && k === 'z') { e.preventDefault(); doUndo(); return; }
      if (mod && k === 'd') { e.preventDefault(); duplicateSelection(); return; }
      if (mod && k === 'b') { e.preventDefault(); splitAtPlayhead(); return; }
      if (mod && k === 'c') { e.preventDefault(); copySelection(); return; }
      if (mod && k === 'v') { e.preventDefault(); paste(); return; }
      if (e.key === ' ') { e.preventDefault(); togglePlay(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteSelection(); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepFrames(e.shiftKey ? -10 : -1); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepFrames(e.shiftKey ? 10 : 1); return; }
      if (e.key === 'Home') { stop(); seek(0); return; }
      if (e.key === 'End') { stop(); seek(totalDuration(getState().project)); return; }
      if (e.key === 'Escape') setState({ selection: { ...getState().selection, clipId: null, cameraSceneId: null, trackId: null, key: null } });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

export function App() {
  const ready = useStore((s) => s.ready);
  const toasts = useStore((s) => s.toasts);
  const [dragOver, setDragOver] = useState(false);
  const [timelineH, setTimelineH] = useState(() => { try { return Number(localStorage.getItem('rafa.timelineH')) || 300; } catch { return 300; } });
  useEffect(() => { try { localStorage.setItem('rafa.timelineH', String(timelineH)); } catch { /* sem armazenamento */ } }, [timelineH]);
  useShortcuts();

  useEffect(() => {
    (async () => {
      try {
        loadSettings();
        const rec = await host.readRecovery();
        await newProject();
        if (rec && rec.json) setState({ modal: { kind: 'recovery', data: rec } });
      } catch (e: any) {
        toast('Falha ao iniciar o serviço local: ' + e.message, 'error', 10000);
      }
      setState({ ready: true });
    })();
    const id = setInterval(autosaveTick, 2000);
    const onErr = (ev: ErrorEvent) => toast('Erro: ' + ev.message, 'error', 6000);
    window.addEventListener('error', onErr);
    return () => { clearInterval(id); window.removeEventListener('error', onErr); };
  }, []);

  return (
    <div
      className="app"
      style={{ gridTemplateRows: `48px minmax(0, 1fr) 5px ${timelineH}px` }}
      onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setDragOver(true); } }}
      onDragLeave={(e) => { if (e.currentTarget === e.target || !e.relatedTarget) setDragOver(false); }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setDragOver(false);
        importFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <TopBar />
      <main className="workspace">
        <Sidebar />
        <Preview />
        <Inspector />
      </main>
      <div className="splitter" data-tip="Arraste para redimensionar a timeline" onPointerDown={(e) => {
        const y0 = e.clientY;
        const h0 = timelineH;
        const move = (ev: PointerEvent) => setTimelineH(Math.max(150, Math.min(window.innerHeight - 260, h0 - (ev.clientY - y0))));
        const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      }} />
      <Timeline />
      <Modals />
      {!ready && <div className="loading">Iniciando Rafa Studio AI…</div>}
      {dragOver && <div className="dropoverlay"><div>Solte para importar para os Assets</div></div>}
      <div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}</div>
    </div>
  );
}
