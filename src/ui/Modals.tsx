import React, { useEffect, useRef, useState } from 'react';
import { host } from '../host/host';
import { cancelJob, clearFinished, enqueue, loadHistory, useQueue } from '../export/queue';
import { APP_VERSION, FORMAT_PRESETS, FPS_OPTIONS } from '../model/defaults';
import { exportFormats } from '../plugins/registry';
import { totalDuration, totalFrames } from '../model/project';
import { newProject, openPath, restoreRecovery, saveTo, setProjectSettings, stop } from '../store/actions';
import { getState, setState, toast, useStore } from '../store/store';
import { formatBytes, Select } from './controls';
import { Icon } from './icons';
import { SettingsDialog } from './Settings';

function Shell({ title, children, onClose, wide, testId }: { title: string; children: React.ReactNode; onClose?: () => void; wide?: boolean; testId?: string }) {
  return (
    <div className="modal-back" onPointerDown={(e) => { if (e.target === e.currentTarget && onClose) onClose(); }}>
      <div className={`modal ${wide ? 'wide' : ''}`} data-testid={testId} role="dialog" aria-label={title}>
        <header><h3>{title}</h3>{onClose && <button className="mini" onClick={onClose} aria-label="Fechar"><Icon name="close" size={14} /></button>}</header>
        {children}
      </div>
    </div>
  );
}

const close = () => setState({ modal: null });

export function Modals() {
  const modal = useStore((s) => s.modal);
  if (!modal) return null;
  switch (modal.kind) {
    case 'export': return <ExportDialog />;
    case 'queue': return <QueueDialog />;
    case 'settings': return <SettingsDialog tab={modal.tab} />;
    case 'about': return (
      <Shell title="Sobre o Rafa Studio AI" onClose={close} testId="about-dialog">
        <p><b>Rafa Studio AI</b> {APP_VERSION} — estúdio local de vídeo e animação para TikTok, Shorts, Reels e YouTube.</p>
        <p className="muted small">Editor, motor de renderização e exportação rodam no seu computador (Electron + React + Canvas + FFmpeg). Recursos de IA usam o interpretador local ou os providers que você configurar.</p>
        <footer><button className="btn primary" onClick={close}>Fechar</button></footer>
      </Shell>
    );
    case 'open': return <OpenDialog />;
    case 'saveAs': return <SaveAsDialog />;
    case 'new': return <NewDialog />;
    case 'recovery': return (
      <Shell title="Recuperar projeto" testId="recovery-dialog">
        <p>O Rafa Studio foi fechado com alterações não salvas{modal.data.writtenAt ? ` (${new Date(modal.data.writtenAt).toLocaleString()})` : ''}.</p>
        <p className="muted">Projeto: <b>{modal.data.json.name}</b></p>
        <footer>
          <button className="btn" onClick={async () => { await host.clearRecovery(); close(); }}>Descartar</button>
          <button className="btn primary" onClick={() => restoreRecovery(modal.data)}>Recuperar</button>
        </footer>
      </Shell>
    );
    case 'confirm': return (
      <Shell title={modal.title} onClose={close}>
        <p>{modal.message}</p>
        <footer>
          <button className="btn" onClick={close}>Cancelar</button>
          <button className="btn danger" onClick={() => { close(); modal.onConfirm(); }}>{modal.confirmLabel}</button>
        </footer>
      </Shell>
    );
  }
}

function NewDialog() {
  const defaults = useStore((s) => s.settings?.project) || {};
  const [preset, setPreset] = useState<string>(defaults.defaultPreset || 'tiktok');
  const [fps, setFps] = useState<number>(defaults.defaultFps || 30);
  const [name, setName] = useState('Meu vídeo');
  const dirty = useStore((s) => s.dirty);
  return (
    <Shell title="Novo projeto" onClose={close} testId="new-dialog">
      <div className="form">
        <label>Nome<input className="text" value={name} onChange={(e) => setName(e.target.value)} data-testid="new-name" /></label>
        <label>Formato</label>
        <div className="presetgrid">
          {FORMAT_PRESETS.map((f) => (
            <button key={f.id} className={`presetcard ${preset === f.id ? 'on' : ''}`} onClick={() => setPreset(f.id)} data-testid={'preset-' + f.id}>
              <span className="ratio" style={{ aspectRatio: `${f.width}/${f.height}` }} />
              <b>{f.label}</b><em>{f.width}×{f.height} · {f.ratio}</em>
            </button>
          ))}
        </div>
        <label>FPS<Select value={fps} options={FPS_OPTIONS.map((f) => ({ value: f, label: `${f} fps` }))} onChange={setFps} /></label>
        {dirty && <p className="warn">O projeto atual tem alterações não salvas.</p>}
      </div>
      <footer>
        <button className="btn" onClick={close}>Cancelar</button>
        <button className="btn primary" data-testid="create-project" onClick={() => newProject(preset, fps, name || 'Projeto sem título')}>Criar projeto</button>
      </footer>
    </Shell>
  );
}

function OpenDialog() {
  const [items, setItems] = useState<{ name: string; path: string; mtime: number }[] | null>(null);
  const [manual, setManual] = useState('');
  useEffect(() => { host.listProjects().then(setItems).catch((e) => toast(e.message, 'error')); }, []);
  return (
    <Shell title="Abrir projeto" onClose={close} testId="open-dialog">
      <div className="openlist">
        {items === null && <p className="muted">Carregando…</p>}
        {items?.length === 0 && <p className="muted">Nenhum projeto salvo ainda na pasta de projetos.</p>}
        {items?.map((it) => (
          <button key={it.path} className="openitem" onClick={() => openPath(it.path)} data-testid="open-item">
            <Icon name="scenes" size={16} /><b>{it.name}</b><span className="muted small">{new Date(it.mtime).toLocaleString()}</span>
          </button>
        ))}
      </div>
      <div className="form">
        <label>Ou informe o caminho de um arquivo .rafa
          <input className="text" value={manual} placeholder="/caminho/Projeto.rafa" onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && manual && openPath(manual)} />
        </label>
      </div>
      <footer><button className="btn" onClick={close}>Cancelar</button><button className="btn primary" disabled={!manual} onClick={() => openPath(manual)}>Abrir</button></footer>
    </Shell>
  );
}

function SaveAsDialog() {
  const project = useStore((s) => s.project);
  const [name, setName] = useState(project.name);
  const [dir, setDir] = useState('');
  useEffect(() => { host.defaultPaths().then((p) => setDir(p.projects)); }, []);
  const clean = name.replace(/[\\/:*?"<>|]+/g, '').trim();
  const doSave = () => clean && dir && saveTo(`${dir}/${clean}.rafa`);
  return (
    <Shell title="Salvar projeto como" onClose={close} testId="saveas-dialog">
      <div className="form">
        <label>Nome do arquivo<input className="text" autoFocus value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && doSave()} data-testid="saveas-name" /></label>
        <p className="muted small">Será salvo em: <code>{dir}/{clean || '…'}.rafa</code> (assets em <code>{clean}_assets</code>)</p>
      </div>
      <footer><button className="btn" onClick={close}>Cancelar</button><button className="btn primary" disabled={!clean} onClick={doSave} data-testid="saveas-confirm">Salvar</button></footer>
    </Shell>
  );
}

function ExportDialog() {
  const project = useStore((s) => s.project);
  const assetsDir = useStore((s) => s.assetsDir);
  const exportDefaults = useStore((s) => s.settings?.export) || {};
  const [quality, setQuality] = useState<'alta' | 'media' | 'rapida'>(exportDefaults.quality || 'alta');
  const [formatId, setFormatId] = useState('');
  const fmt = exportFormats.find((f) => f.id === formatId) || exportFormats[0];
  const [resolution, setResolution] = useState(1);
  const [name, setName] = useState(project.name);
  const [outPath, setOutPath] = useState<string | undefined>();
  const [jobId, setJobId] = useState<string | null>(null);
  const [ffmpeg, setFfmpeg] = useState<{ found: boolean; help?: string } | null>(null);
  const { jobs } = useQueue();
  const job = jobs.find((j) => j.id === jobId);
  const st = project.settings;
  const preset = FORMAT_PRESETS.find((f) => f.id === st.presetId);
  useEffect(() => { host.systemInfo().then((i) => setFfmpeg(i.ffmpeg)).catch(() => setFfmpeg(null)); }, []);
  const phase = !job ? 'setup' : job.status === 'queued' || job.status === 'running' ? 'running' : job.status === 'done' ? 'done' : job.status === 'error' ? 'error' : 'setup';
  const prog = job?.progress;
  const result = job?.result;
  const revealed = useRef(false);
  useEffect(() => {
    if (result && exportDefaults.openFolderWhenDone && !revealed.current) { revealed.current = true; host.revealFile(result.outPath).catch(() => {}); }
  }, [result, exportDefaults.openFolderWhenDone]);
  const big = st.width * st.height * resolution * resolution > 3840 * 2160 * 0.99;

  function start(background: boolean) {
    stop();
    const j = enqueue(project, assetsDir, { name: name || 'video', outPath, quality, resolution, presetId: formatId || undefined });
    if (background) { toast('Adicionado à fila de exportação.'); close(); return; }
    setJobId(j.id);
  }

  return (
    <Shell title="Exportar vídeo" onClose={phase === 'running' ? undefined : close} wide testId="export-dialog">
      {phase === 'setup' && (
        <>
          <div className="form">
            {ffmpeg && !ffmpeg.found && <div className="errbox">{host.kind === 'browser' ? 'Exportação indisponível neste navegador.' : 'FFmpeg não encontrado — a exportação não vai funcionar.'} {ffmpeg.help}</div>}
            <label>Formato do projeto</label>
            <div className="presetgrid six">
              {FORMAT_PRESETS.map((f) => (
                <button key={f.id} className={`presetcard ${st.presetId === f.id ? 'on' : ''}`} onClick={() => setProjectSettings(f.id)} data-testid={'export-preset-' + f.id}>
                  <span className="ratio" style={{ aspectRatio: `${f.width}/${f.height}` }} />
                  <b>{f.label}</b><em>{f.width}×{f.height}</em>
                </button>
              ))}
            </div>
            <div className="formrow">
              <label>Nome do arquivo<input className="text" value={name} onChange={(e) => setName(e.target.value)} data-testid="export-name" /></label>
              <label>FPS<Select value={st.fps} options={FPS_OPTIONS.map((f) => ({ value: f, label: `${f} fps` }))} onChange={(v) => setProjectSettings(st.presetId, v)} /></label>
            </div>
            <div className="formrow">
              <label>Formato<Select value={formatId} options={exportFormats.map((f) => ({ value: f.id, label: f.label }))} onChange={setFormatId} testId="export-format" /></label>
            </div>
            <div className="formrow">
              <label>Qualidade<Select value={quality} options={[{ value: 'alta', label: 'Alta (CRF 18)' }, { value: 'media', label: 'Média (CRF 21)' }, { value: 'rapida', label: 'Rápida (CRF 24)' }]} onChange={setQuality} /></label>
              <label>Resolução<Select value={resolution} options={[{ value: 1, label: `${st.width}×${st.height} (completa)` }, { value: 0.5, label: `${st.width / 2}×${st.height / 2} (rascunho)` }]} onChange={setResolution} testId="export-resolution" /></label>
            </div>
            {big && <p className="muted small">4K usa bastante memória e leva mais tempo; o editor continua utilizável enquanto exporta.</p>}
            <p className="muted small">
              {fmt.ext === 'mp4' ? 'MP4 · H.264 · yuv420p · AAC 48 kHz · faststart' : `${fmt.label} (formato de plugin)`} — {preset?.label || 'redes sociais'}. Duração: {totalDuration(project).toFixed(2)}s · {totalFrames(project)} quadros.
            </p>
            {host.nativeDialogs
              ? <div className="formrow"><button className="btn small" onClick={async () => { const p = await host.pickExportPath(name); if (p) setOutPath(p); }}><Icon name="folder" size={13} /> Escolher local…</button><code className="small">{outPath || 'Pasta padrão: RafaStudio/Exportacoes'}</code></div>
              : host.kind === 'browser' ? <p className="muted small">O vídeo é gerado no próprio aparelho; no fim você baixa ou compartilha (salvar na galeria, WhatsApp, TikTok…).</p>
              : <p className="muted small">Destino: pasta <code>RafaStudio/Exportacoes</code> na sua pasta pessoal.</p>}
          </div>
          <footer>
            <button className="btn" onClick={close}>Cancelar</button>
            <button className="btn" onClick={() => start(true)} data-testid="export-enqueue"><Icon name="queue" size={14} /> Adicionar à fila</button>
            <button className="btn primary" onClick={() => start(false)} data-testid="export-start"><Icon name="export" size={14} /> Exportar MP4</button>
          </footer>
        </>
      )}
      {phase === 'running' && (
        <div className="exporting">
          <div className="bigpct" data-testid="export-percent">{prog?.percent ?? 0}%</div>
          <div className="bar"><div style={{ width: (prog?.percent ?? 0) + '%' }} /></div>
          <div className="muted small">{job?.status === 'queued' ? 'Aguardando na fila…' : prog ? `${prog.stage || ''} · quadro ${prog.frame} de ${prog.total} · ${prog.elapsed.toFixed(1)}s decorridos · ~${Math.ceil(prog.eta)}s restantes` : 'Preparando…'}</div>
          <div className="milestones">{[0, 25, 50, 75, 100].map((m) => <span key={m} className={(prog?.percent ?? 0) >= m ? 'on' : ''}>{m}%</span>)}</div>
          <footer><button className="btn" onClick={() => job && cancelJob(job.id)}>Cancelar exportação</button><button className="btn" onClick={close}>Continuar editando</button></footer>
        </div>
      )}
      {phase === 'done' && result && (
        <div className="exportdone" data-testid="export-done">
          <div className="ok"><Icon name="check" size={18} /> Exportação concluída</div>
          <video className="resultvideo" src={host.assetUrl(result.outPath.replace(/[\\/][^\\/]+$/, ''), result.outPath.split(/[\\/]/).pop()!)} controls />
          <p>Arquivo salvo em:</p>
          <code className="outpath" data-testid="export-path">{result.outPath}</code>
          <p className="muted small">{result.width}×{result.height} · {formatBytes(result.size)} · {result.frames} quadros · {result.encoder} · áudio {result.audio ? 'mixado' : 'silencioso'} · {result.seconds.toFixed(1)}s</p>
          <footer>
            <button className="btn" onClick={async () => { const ok = await host.revealFile(result.outPath); if (!ok) toast('Abra manualmente: ' + result.outPath); }}><Icon name="reveal" size={13} /> {host.kind === 'browser' ? 'Baixar / compartilhar' : 'Mostrar na pasta'}</button>
            <button className="btn primary" onClick={close}>Fechar</button>
          </footer>
        </div>
      )}
      {phase === 'error' && (
        <div>
          <p className="warn">Falha na exportação:</p>
          <pre className="errbox">{job?.error}</pre>
          <footer><button className="btn" onClick={close}>Fechar</button><button className="btn primary" onClick={() => setJobId(null)}>Tentar de novo</button></footer>
        </div>
      )}
    </Shell>
  );
}

function QueueDialog() {
  const { jobs, history } = useQueue();
  useEffect(() => { loadHistory(); }, []);
  const statusLabel = { queued: 'Na fila', running: 'Exportando', done: 'Concluído', error: 'Erro', cancelled: 'Cancelado' } as const;
  return (
    <Shell title="Fila de exportação" onClose={close} wide testId="queue-dialog">
      {!jobs.length && <p className="muted">Nenhuma exportação nesta sessão.</p>}
      <div className="queuelist">
        {jobs.map((j) => (
          <div className={`qitem ${j.status}`} key={j.id} data-testid="queue-item">
            <div className="qhead"><b>{j.name}</b><span className={`qstatus ${j.status}`}>{statusLabel[j.status]}</span></div>
            {j.status === 'running' && j.progress && <>
              <div className="bar"><div style={{ width: j.progress.percent + '%' }} /></div>
              <span className="muted small">{j.progress.percent}% · quadro {j.progress.frame}/{j.progress.total} · ~{Math.ceil(j.progress.eta)}s restantes</span>
            </>}
            {j.status === 'error' && <span className="warn">{j.error}</span>}
            {j.result && <code className="small">{j.result.outPath}</code>}
            <div className="btnrow">
              {(j.status === 'queued' || j.status === 'running') && <button className="btn small" onClick={() => cancelJob(j.id)} data-testid="queue-cancel">Cancelar</button>}
              {j.result && <button className="btn small" onClick={() => host.revealFile(j.result!.outPath)}><Icon name="reveal" size={12} /> Abrir pasta</button>}
            </div>
          </div>
        ))}
      </div>
      <h5 className="subhead">Histórico</h5>
      <div className="queuelist history" data-testid="export-history">
        {!history.length && <p className="muted small">Vazio.</p>}
        {history.slice(0, 30).map((h) => (
          <div className="hitem" key={h.id + h.finishedAt}>
            <span className={`qstatus ${h.status}`}>{statusLabel[h.status]}</span>
            <b>{h.name}</b>
            <span className="muted small">{h.width}×{h.height} · {h.duration.toFixed(1)}s{h.size ? ' · ' + formatBytes(h.size) : ''} · {new Date(h.finishedAt).toLocaleString()}</span>
            {h.outPath && h.status === 'done' && <button className="mini" data-tip="Mostrar na pasta" onClick={() => host.revealFile(h.outPath!).catch(() => toast('Arquivo não encontrado.'))}><Icon name="reveal" size={12} /></button>}
          </div>
        ))}
      </div>
      <footer>
        <button className="btn" onClick={() => { clearFinished(); }}>Limpar concluídos</button>
        <button className="btn" onClick={async () => { await host.clearExportHistory(); loadHistory(); }}>Limpar histórico</button>
        <button className="btn primary" onClick={close}>Fechar</button>
      </footer>
    </Shell>
  );
}

export function useGetState() { return getState; }
