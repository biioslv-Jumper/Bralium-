import React, { useEffect, useState } from 'react';
import { setMasterVolume } from '../audio/engine';
import { host } from '../host/host';
import { totalDuration } from '../model/project';
import { loadPlugins } from '../plugins/registry';
import {
  autosaveTick, deleteSelection, doRedo, doUndo, duplicateSelection, importFiles, newProject, save, seek, splitAtPlayhead, stepFrames, stop, togglePlay,
} from '../store/actions';
import { loadSettings } from '../store/ai';
import { addMarker } from '../store/polish';
import { copySelection, paste } from '../store/motion';
import { getState, pruneToasts, setState, subscribe, toast, useStore } from '../store/store';
import { applyAppearance } from '../utils/appearance';
import { friendly, log } from '../utils/log';
import { setPerfMode } from '../utils/perf';
import { comboOf, keymap } from '../utils/shortcuts';
import { ChatView } from './AiPanels';
import { ErrorBoundary } from './ErrorBoundary';
import { Inspector } from './Inspector';
import { Modals } from './Modals';
import { Preview } from './Preview';
import { Sidebar } from './Sidebar';
import { Timeline } from './Timeline';
import { TopBar } from './TopBar';
import { MobileShell } from './MobileShell';
import { useCompact } from './Timeline';

function isTyping(e: KeyboardEvent) {
  const t = e.target as HTMLElement;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
}

export function runAction(id: string, e?: KeyboardEvent) {
  switch (id) {
    case 'playPause': togglePlay(); break;
    case 'save': save(); break;
    case 'undo': doUndo(); break;
    case 'redo': doRedo(); break;
    case 'export': stop(); setState({ modal: { kind: 'export' } }); break;
    case 'delete': deleteSelection(); break;
    case 'duplicate': duplicateSelection(); break;
    case 'split': splitAtPlayhead(); break;
    case 'copy': copySelection(); break;
    case 'paste': paste(); break;
    case 'marker': addMarker(); break;
    case 'studio': setState({ layout: getState().layout === 'studio' ? 'classic' : 'studio' }); break;
    case 'chat': {
      if (getState().layout !== 'studio') setState({ panel: 'chat' });
      setTimeout(() => (document.querySelector('[data-testid=chat-input]') as HTMLInputElement | null)?.focus(), 30);
      break;
    }
    case 'prevFrame': stepFrames(e?.shiftKey ? -10 : -1); break;
    case 'nextFrame': stepFrames(e?.shiftKey ? 10 : 1); break;
    case 'start': stop(); seek(0); break;
    case 'end': stop(); seek(totalDuration(getState().project)); break;
  }
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const map = keymap(getState().settings?.shortcuts);
      let combo = comboOf(e);
      if (!combo) return;
      // Setas com Shift continuam sendo "10 quadros".
      if (/^Shift\+Arrow(Left|Right)$/.test(combo)) combo = combo.replace('Shift+', '');
      const action = map.get(combo.toUpperCase()) || (combo === 'Ctrl+Y' ? 'redo' : combo === 'Backspace' ? 'delete' : null);
      const global = action === 'save' || action === 'export' || action === 'studio' || action === 'chat';
      if (getState().modal) { if (e.key === 'Escape' && getState().modal?.kind !== 'recovery') setState({ modal: null }); if (!global) return; }
      if (!global && isTyping(e)) return;
      if (action) { e.preventDefault(); runAction(action, e); return; }
      if (e.key === 'Escape') setState({ selection: { ...getState().selection, clipId: null, cameraSceneId: null, trackId: null, key: null } });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

/** Aplica configurações (aparência, desempenho, áudio, prévia) sempre que mudam. */
function useSettingsEffects() {
  useEffect(() => {
    let last: unknown = null;
    let sys: Awaited<ReturnType<typeof host.systemInfo>> | null = null;
    host.systemInfo().then((i) => { sys = i; apply(true); }).catch(() => {});
    const apply = (force = false) => {
      const s = getState().settings;
      if (!s || (s === last && !force)) return;
      last = s;
      applyAppearance(s.appearance);
      setPerfMode(s.performance?.mode || 'auto', sys);
      setMasterVolume((s.audio?.masterVolume ?? 100) / 100);
    };
    return subscribe(() => apply());
  }, []);
}

export function App() {
  const ready = useStore((s) => s.ready);
  const toasts = useStore((s) => s.toasts);
  const layout = useStore((s) => s.layout);
  const [dragOver, setDragOver] = useState(false);
  const [timelineH, setTimelineH] = useState(() => { try { return Number(localStorage.getItem('rafa.timelineH')) || 300; } catch { return 300; } });
  const [chatH, setChatH] = useState(220);
  useEffect(() => { try { localStorage.setItem('rafa.timelineH', String(timelineH)); } catch { /* sem armazenamento */ } }, [timelineH]);
  useShortcuts();
  useSettingsEffects();

  useEffect(() => {
    (async () => {
      try {
        await loadSettings();
        // nuvem: volta do link mágico + sincronização periódica (se conectado)
        import('../store/cloudSync').then((m) => {
          if (m.captureLoginFromUrl()) toast('Conectado à nuvem!');
          setTimeout(() => m.syncNow().catch(() => {}), 4000);
          setInterval(() => m.syncNow().catch(() => {}), 5 * 60 * 1000);
        }).catch(() => {});
        const st = getState().settings;
        if (st?.preview?.quality) setState({ previewQuality: st.preview.quality });
        await loadPlugins();
        const rec = await host.readRecovery();
        await newProject(st?.project?.defaultPreset || 'tiktok', st?.project?.defaultFps || 30);
        if (rec && rec.json) setState({ modal: { kind: 'recovery', data: rec } });
        // pedido vindo do chat do Rafa AI: /?director=...
        const dir = new URLSearchParams(location.search).get('director');
        if (dir) {
          history.replaceState(null, '', location.pathname);
          setState({ panel: 'ai' as never });
          toast('Montando o vídeo pedido no chat…');
          import('../store/ai').then((m) => m.runDirector(dir.slice(0, 4000), { replace: true, generateImages: false })).catch((e) => toast('Não consegui montar: ' + (e as Error).message, 'error'));
        }
        log('info', 'app', 'Rafa Studio iniciado');
      } catch (e) {
        log('error', 'app', 'Falha ao iniciar', e);
        toast('Falha ao iniciar o serviço local: ' + friendly(e), 'error', 10000);
      }
      setState({ ready: true });
    })();
    let timer = 0;
    const schedule = () => { const sec = getState().settings?.general?.autosaveSeconds || 2; timer = window.setTimeout(async () => { await autosaveTick(); schedule(); }, sec * 1000); };
    schedule();
    const prune = window.setInterval(pruneToasts, 1000);
    // Recuperação de erros: captura, registra, mostra mensagem amigável e mantém o programa aberto.
    const onErr = (ev: ErrorEvent) => { log('error', 'window', ev.message, { file: ev.filename, line: ev.lineno }); toast('Erro: ' + friendly(ev.error || ev.message), 'error', 6000); };
    const onRej = (ev: PromiseRejectionEvent) => { log('error', 'promise', String(ev.reason?.message || ev.reason), ev.reason); toast('Erro: ' + friendly(ev.reason), 'error', 6000); };
    window.addEventListener('error', onErr);
    window.addEventListener('unhandledrejection', onRej);
    return () => { clearTimeout(timer); clearInterval(prune); window.removeEventListener('error', onErr); window.removeEventListener('unhandledrejection', onRej); };
  }, []);

  const splitter = (get: number, set: (n: number) => void, min: number, max: () => number) => (e: React.PointerEvent) => {
    const y0 = e.clientY;
    const move = (ev: PointerEvent) => set(Math.max(min, Math.min(max(), get - (ev.clientY - y0))));
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const mobile = useCompact();
  if (mobile) return <MobileShell />;
  const studio = layout === 'studio';
  const rows = studio ? `48px minmax(0, 1fr) 5px ${timelineH}px 5px ${chatH}px` : `48px minmax(0, 1fr) 5px ${timelineH}px`;

  return (
    <div
      className={`app ${studio ? 'studio' : ''}`}
      style={{ gridTemplateRows: rows }}
      data-testid="app"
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
        <ErrorBoundary name="Painel lateral"><Sidebar /></ErrorBoundary>
        <ErrorBoundary name="Prévia"><Preview /></ErrorBoundary>
        {!studio && <ErrorBoundary name="Inspector"><Inspector /></ErrorBoundary>}
      </main>
      <div className="splitter" onPointerDown={splitter(timelineH, setTimelineH, 150, () => window.innerHeight - 260)} />
      <ErrorBoundary name="Timeline"><Timeline /></ErrorBoundary>
      {studio && <>
        <div className="splitter" onPointerDown={splitter(chatH, setChatH, 120, () => window.innerHeight - 400)} />
        <section className="studiochat" data-testid="studio-chat">
          <div className="studiochat-head"><b>CHAT IA</b><span className="muted small">Converse enquanto edita: “cria uma abertura de 5 segundos”, “deixa mais cinematográfica”, “faz uma versão para Shorts”…</span></div>
          <ErrorBoundary name="Chat"><ChatView compact /></ErrorBoundary>
        </section>
      </>}
      <ErrorBoundary name="Janela"><Modals /></ErrorBoundary>
      {!ready && <div className="loading">Iniciando Rafa Studio AI…</div>}
      {dragOver && <div className="dropoverlay"><div>Solte para importar para os Assets</div></div>}
      <div className="toasts">{toasts.map((t) => <div key={t.id} className={`toast ${t.kind}`}>{t.text}</div>)}</div>
    </div>
  );
}
