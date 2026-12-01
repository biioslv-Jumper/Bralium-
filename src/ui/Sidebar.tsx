import React, { useEffect, useRef, useState } from 'react';
import { host, SystemInfo } from '../host/host';
import { makeGetter } from '../engine/assets';
import { renderFrame } from '../engine/render';
import { ACCEPTED_EXTENSIONS, TEXT_STYLE_PRESETS } from '../model/defaults';
import { moveScene, sceneStarts } from '../model/project';
import type { Asset, Project, Scene } from '../model/types';
import {
  addImageToTimeline, addSceneAfterSelected, addText, duplicateSelection, importFiles, requestDeleteAsset, requestDeleteScene, seek, select, stop,
} from '../store/actions';
import { commit, PanelId, setState, useStore } from '../store/store';
import { CAMERA_PRESETS } from '../camera/camera';
import { EFFECTS } from '../effects/registry';
import { PARTICLE_PRESETS } from '../particles/particles';
import { TRANSITIONS } from '../engine/transitions';
import { addEffect, addParticles, cameraPreset, setTransition } from '../store/motion';
import { findClip, sceneAt } from '../model/project';
import { AudioPanel, CaptionsPanel } from './MediaPanels';
import { ChatPanel, DirectorPanel } from './AiPanels';
import { AutoEditPanel, CharactersPanel, REF_KINDS, ShortsPanel, TemplatesPanel } from './StudioPanels';
import { setReference } from '../store/studio';
import { addMediaToTimeline } from '../store/media';
import { formatBytes, IconButton, Select } from './controls';
import { Icon } from './icons';

const NAV: { id: PanelId; icon: string; label: string }[] = [
  { id: 'ai', icon: 'sparkle', label: 'Director' },
  { id: 'chat', icon: 'chat', label: 'Chat IA' },
  { id: 'scenes', icon: 'scenes', label: 'Cenas' },
  { id: 'assets', icon: 'image', label: 'Assets' },
  { id: 'text', icon: 'text', label: 'Texto' },
  { id: 'camera', icon: 'camera', label: 'Câmera' },
  { id: 'effects', icon: 'effects', label: 'Efeitos' },
  { id: 'particles', icon: 'particles', label: 'Partículas' },
  { id: 'audio', icon: 'audio', label: 'Áudio' },
  { id: 'captions', icon: 'captions', label: 'Legendas' },
  { id: 'characters', icon: 'user', label: 'Personagens' },
  { id: 'shorts', icon: 'bolt', label: 'Shorts' },
  { id: 'autoedit', icon: 'scissors', label: 'Auto edição' },
  { id: 'templates', icon: 'layers', label: 'Templates' },
  { id: 'system', icon: 'cpu', label: 'Sistema' },
];

const STUDIO_NAV: PanelId[] = ['scenes', 'assets', 'characters', 'ai', 'text', 'audio', 'captions'];

export function Sidebar() {
  const panel = useStore((s) => s.panel);
  const studio = useStore((s) => s.layout === 'studio');
  return (
    <div className="sidebar">
      <nav className="rail">
        {(studio ? NAV.filter((n) => STUDIO_NAV.includes(n.id)) : NAV).map((n) => (
          <button key={n.id} className={`railbtn ${panel === n.id ? 'on' : ''}`} onClick={() => setState({ panel: n.id })} data-tip={n.label} data-testid={'nav-' + n.id}>
            <Icon name={n.icon} size={18} />
            <span>{n.label}</span>
          </button>
        ))}
      </nav>
      <div className="panel"><PanelContent panel={panel} studio={studio} /></div>
    </div>
  );
}

/** Conteúdo de um painel (reutilizado no desktop e nas gavetas do celular). */
export function PanelContent({ panel, studio = false }: { panel: PanelId; studio?: boolean }) {
  return (
    <>
        {panel === 'scenes' && <ScenesPanel />}
        {panel === 'assets' && <AssetsPanel />}
        {panel === 'text' && <TextPanel />}
        {panel === 'camera' && <CameraPanel />}
        {panel === 'effects' && <EffectsPanel />}
        {panel === 'particles' && <ParticlesPanel />}
        {panel === 'audio' && <AudioPanel />}
        {panel === 'captions' && <CaptionsPanel />}
        {panel === 'ai' && <DirectorPanel />}
        {panel === 'chat' && (studio ? <p className="hint">No Modo Estúdio IA o chat fica embaixo da timeline.</p> : <ChatPanel />)}
        {panel === 'characters' && <CharactersPanel />}
        {panel === 'shorts' && <ShortsPanel />}
        {panel === 'autoedit' && <AutoEditPanel />}
        {panel === 'templates' && <TemplatesPanel />}
        {panel === 'system' && <SystemPanel />}
    </>
  );
}

// ---------------- Cenas ----------------

function SceneThumb({ project, scene, start }: { project: Project; scene: Scene; start: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const assetsDir = useStore((s) => s.assetsDir);
  useEffect(() => {
    const cv = ref.current!;
    const k = 64 / project.settings.height;
    cv.width = Math.round(project.settings.width * k);
    cv.height = 64;
    const t = start + Math.min(scene.duration * 0.5, 1.5);
    const id = requestAnimationFrame(() => renderFrame(cv.getContext('2d')!, project, t, { pixelScale: k, getImage: makeGetter(project.assets, assetsDir), placeholders: true }));
    return () => cancelAnimationFrame(id);
  }, [project, scene, start, assetsDir]);
  return <canvas ref={ref} className="scenethumb" />;
}

function ScenesPanel() {
  const project = useStore((s) => s.project);
  const sel = useStore((s) => s.selection.sceneId);
  const starts = sceneStarts(project);
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  return (
    <>
      <div className="panelhead">
        <span>Cenas</span>
        <div className="headbtns">
          <IconButton icon="plus" tip="Nova cena" onClick={addSceneAfterSelected} testId="btn-add-scene" />
          <IconButton icon="copy" tip="Duplicar cena" onClick={() => { select({ clipId: null }); duplicateSelection(); }} disabled={!sel} />
          <IconButton icon="trash" tip="Excluir cena" onClick={() => sel && requestDeleteScene(sel)} disabled={!sel || project.scenes.length < 2} />
        </div>
      </div>
      <div className="list" data-testid="scene-list">
        {project.scenes.map((s, i) => (
          <div
            key={s.id}
            className={`sceneitem ${sel === s.id ? 'sel' : ''} ${dragIdx === i ? 'dragging' : ''}`}
            draggable
            onDragStart={() => setDragIdx(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (dragIdx !== null && dragIdx !== i) commit('Reordenar cenas', (p) => moveScene(p, dragIdx, i)); setDragIdx(null); }}
            onDragEnd={() => setDragIdx(null)}
            onClick={() => { stop(); select({ sceneId: s.id, clipId: null }); seek(starts[i]); }}
          >
            <SceneThumb project={project} scene={s} start={starts[i]} />
            <div className="sceneinfo">
              <b>{i + 1}. {s.name}</b>
              <span className="muted small">{starts[i].toFixed(1)}s – {(starts[i] + s.duration).toFixed(1)}s · {s.clips.length} elem.</span>
            </div>
            <div className="scenebtns">
              <button className="mini" data-tip="Mover para cima" disabled={i === 0} onClick={(e) => { e.stopPropagation(); commit('Reordenar cenas', (p) => moveScene(p, i, i - 1)); }}><Icon name="up" size={12} /></button>
              <button className="mini" data-tip="Mover para baixo" disabled={i === project.scenes.length - 1} onClick={(e) => { e.stopPropagation(); commit('Reordenar cenas', (p) => moveScene(p, i, i + 1)); }}><Icon name="down" size={12} /></button>
            </div>
          </div>
        ))}
      </div>
      <p className="hint">Arraste para reordenar. A duração pode ser ajustada no Inspector ou arrastando a borda da cena na timeline.</p>
    </>
  );
}

// ---------------- Assets ----------------

function AssetThumb({ asset }: { asset: Asset }) {
  const assetsDir = useStore((s) => s.assetsDir);
  if (asset.kind === 'image') return <img className="athumb" src={host.assetUrl(assetsDir, asset.file)} alt="" draggable={false} />;
  if (asset.kind === 'video') return <div className="athumb vthumb"><video src={host.assetUrl(assetsDir, asset.file) + '#t=0.3'} muted preload="metadata" />{asset.duration ? <em>{asset.duration.toFixed(1)}s</em> : null}</div>;
  return <div className="athumb icon"><Icon name={asset.kind} size={22} />{asset.duration ? <em>{asset.duration.toFixed(1)}s</em> : null}</div>;
}

function AssetsPanel() {
  const project = useStore((s) => s.project);
  const selId = useStore((s) => s.selection.assetId);
  const assetsDir = useStore((s) => s.assetsDir);
  const [folder, setFolder] = useState<string>('*');
  const [newFolder, setNewFolder] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const list = project.assets.filter((a) => folder === '*' || a.folder === folder);
  const sel = project.assets.find((a) => a.id === selId);
  const updAsset = (label: string, fn: (a: Asset) => void, merge?: string) => commit(label, (p) => fn(p.assets.find((a) => a.id === selId)!), { merge });

  return (
    <>
      <div className="panelhead">
        <span>Assets</span>
        <div className="headbtns">
          <IconButton icon="upload" tip="Importar arquivos" onClick={() => inputRef.current?.click()} testId="btn-import" />
          <IconButton icon="folder" tip="Nova pasta" onClick={() => setNewFolder('')} />
        </div>
        <input ref={inputRef} type="file" multiple accept={ACCEPTED_EXTENSIONS} hidden data-testid="file-input"
          onChange={(e) => { const fs = Array.from(e.target.files || []); e.target.value = ''; importFiles(fs, folder === '*' ? '' : folder); }} />
      </div>
      <div className="folders">
        <button className={`chip ${folder === '*' ? 'on' : ''}`} onClick={() => setFolder('*')}>Todos ({project.assets.length})</button>
        <button className={`chip ${folder === '' ? 'on' : ''}`} onClick={() => setFolder('')}>Sem pasta</button>
        {project.assetFolders.map((f) => <button key={f} className={`chip ${folder === f ? 'on' : ''}`} onClick={() => setFolder(f)}><Icon name="folder" size={11} /> {f}</button>)}
        {newFolder !== null && (
          <input className="text small" autoFocus placeholder="Nome da pasta" value={newFolder} onChange={(e) => setNewFolder(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newFolder.trim()) {
                const n = newFolder.trim();
                if (!project.assetFolders.includes(n)) commit('Nova pasta', (p) => { p.assetFolders.push(n); });
                setFolder(n); setNewFolder(null);
              }
              if (e.key === 'Escape') setNewFolder(null);
            }} onBlur={() => setNewFolder(null)} />
        )}
      </div>
      {list.length === 0 ? (
        <div className="dropzone" onClick={() => inputRef.current?.click()}>
          <Icon name="upload" size={26} />
          <b>Arraste arquivos para cá</b>
          <span>ou clique para importar</span>
          <span className="muted small">PNG JPG WEBP SVG GIF · MP4 MOV WEBM AVI MKV · MP3 WAV OGG AAC M4A · SRT</span>
        </div>
      ) : (
        <div className="assetgrid" data-testid="asset-grid">
          {list.map((a) => (
            <div key={a.id} className={`asset ${selId === a.id ? 'sel' : ''}`} onClick={() => select({ assetId: a.id })} draggable
              onDragStart={(e) => { e.dataTransfer.setData('application/x-rafa-asset', a.id); e.dataTransfer.effectAllowed = 'copy'; }}
              onDoubleClick={() => (a.kind === 'image' ? addImageToTimeline(a.id) : addMediaToTimeline(a.id))} data-testid="asset" title="Clique duplo para colocar na timeline">
              <AssetThumb asset={a} />
              <span className="aname">{a.name}</span>
            </div>
          ))}
        </div>
      )}
      {sel && (
        <div className="assetdetail" data-testid="asset-detail">
          {sel.kind === 'video' && <video src={host.assetUrl(assetsDir, sel.file)} controls muted className="mediaprev" />}
          {sel.kind === 'audio' && <audio src={host.assetUrl(assetsDir, sel.file)} controls className="mediaprev" />}
          <input className="text" value={sel.name} onChange={(e) => updAsset('Renomear asset', (a) => { a.name = e.target.value; }, 'aname' + sel.id)} aria-label="Nome do asset" />
          <div className="muted small">
            {sel.kind.toUpperCase()} · {formatBytes(sel.size)}{sel.width ? ` · ${sel.width}×${sel.height}` : ''}{sel.duration ? ` · ${sel.duration.toFixed(1)}s` : ''}
          </div>
          <Select value={sel.folder} options={[{ value: '', label: 'Sem pasta' }, ...project.assetFolders.map((f) => ({ value: f, label: f }))]} onChange={(v) => updAsset('Mover para pasta', (a) => { a.folder = v; })} />
          {sel.kind === 'image' && (
            <div className="refbox">
              <label className="check"><input type="checkbox" checked={!!sel.reference} onChange={(e) => setReference(sel.id, e.target.checked ? { kind: 'character', note: '', sceneId: null, characterId: null } : null)} data-testid="ref-toggle" /> usar como imagem de referência</label>
              {sel.reference && <>
                <Select value={sel.reference.kind} options={REF_KINDS} onChange={(v) => setReference(sel.id, { ...sel.reference!, kind: v })} testId="ref-kind" />
                <input className="text" placeholder='Ex.: "Use como referência visual para o personagem"' value={sel.reference.note} onChange={(e) => setReference(sel.id, { ...sel.reference!, note: e.target.value })} data-testid="ref-note" />
                <Select value={sel.reference.sceneId || ''} options={[{ value: '', label: 'Todas as cenas' }, ...project.scenes.map((s, i) => ({ value: s.id, label: `Cena ${i + 1}: ${s.name}` }))]} onChange={(v) => setReference(sel.id, { ...sel.reference!, sceneId: v || null })} />
                <Select value={sel.reference.characterId || ''} options={[{ value: '', label: 'Sem personagem' }, ...project.characters.map((c) => ({ value: c.id, label: c.name }))]} onChange={(v) => setReference(sel.id, { ...sel.reference!, characterId: v || null })} />
                <button className="btn small" onClick={() => setState({ refOverlay: { assetId: sel.id, opacity: 35 } })} data-testid="ref-overlay">Mostrar sobre a prévia</button>
              </>}
            </div>
          )}
          <div className="btnrow">
            {sel.kind === 'image' && <button className="btn primary small" onClick={() => addImageToTimeline(sel.id)} data-testid="btn-add-to-timeline"><Icon name="plus" size={13} /> Colocar na timeline</button>}
            {sel.kind === 'video' && <button className="btn primary small" onClick={() => addMediaToTimeline(sel.id)} data-testid="btn-add-to-timeline"><Icon name="plus" size={13} /> Colocar na timeline</button>}
            {sel.kind === 'audio' && <>
              <button className="btn primary small" onClick={() => addMediaToTimeline(sel.id, 'music')} data-testid="btn-add-music"><Icon name="audio" size={13} /> Como música</button>
              <button className="btn small" onClick={() => addMediaToTimeline(sel.id, 'voice')} data-testid="btn-add-voice">Voz</button>
              <button className="btn small" onClick={() => addMediaToTimeline(sel.id, 'sfx')} data-testid="btn-add-sfx">Efeito</button>
              <button className="btn small" onClick={() => addMediaToTimeline(sel.id, 'ambient')}>Ambiente</button>
            </>}
            <button className="btn small danger" onClick={() => requestDeleteAsset(sel.id)}><Icon name="trash" size={13} /> Excluir</button>
          </div>
        </div>
      )}
    </>
  );
}

// ---------------- Texto ----------------

function TextPanel() {
  const [text, setText] = useState('Seu texto aqui');
  return (
    <>
      <div className="panelhead"><span>Texto</span></div>
      <div className="pad">
        <textarea className="textarea" rows={3} value={text} onChange={(e) => setText(e.target.value)} data-testid="new-text" />
        <p className="hint">Escolha um estilo para adicionar o texto no cursor da timeline:</p>
        <div className="textpresets">
          {TEXT_STYLE_PRESETS.map((p) => (
            <button key={p.id} className="textpreset" onClick={() => addText(p.id, text || 'Texto')} data-testid={'add-text-' + p.id}>
              <span style={{
                fontFamily: p.style.font, fontWeight: p.style.bold ? 700 : 400, fontStyle: p.style.italic ? 'italic' : 'normal',
                color: p.style.color, background: p.style.boxColor || 'transparent', padding: p.style.boxColor ? '2px 8px' : 0, borderRadius: 4,
                WebkitTextStroke: p.style.strokeWidth ? `1px ${p.style.strokeColor}` : undefined,
              }}>Aa</span>
              <em>{p.label}</em>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

// ---------------- Sistema ----------------

function webglGpu(): string | null {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    if (!gl) return null;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
  } catch { return null; }
}

function SystemPanel() {
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [paths, setPaths] = useState<Record<string, string> | null>(null);
  const [err, setErr] = useState('');
  useEffect(() => {
    host.systemInfo().then(setInfo).catch((e) => setErr(e.message));
    host.defaultPaths().then(setPaths).catch(() => {});
  }, []);
  const gpu = info?.gpu || info?.electronGpu || webglGpu();
  const rows: [string, string, boolean][] = info ? [
    ['CPU', `${info.cpu} · ${info.cores} núcleos`, true],
    ['RAM', `${(info.ramTotalMB / 1024).toFixed(1)} GB (livre ${(info.ramFreeMB / 1024).toFixed(1)} GB)`, true],
    ['GPU', gpu || 'não detectada', !!gpu],
    ['VRAM', info.vramMB ? `${(info.vramMB / 1024).toFixed(1)} GB` : 'não detectada', !!info.vramMB],
    ['FFmpeg', info.ffmpeg.found ? `${info.ffmpeg.version} · ${info.ffmpeg.hasX264 ? 'H.264' : 'sem H.264 (usa MPEG-4)'}` : 'não encontrado — exportação indisponível', info.ffmpeg.found],
    ['Sistema', info.platform, true],
  ] : [];
  return (
    <>
      <div className="panelhead"><span>Recursos do sistema</span></div>
      <div className="pad">
        {err && <p className="warn">{err}</p>}
        {!info && !err && <p className="muted">Detectando…</p>}
        <div className="sysgrid" data-testid="system-info">
          {rows.map(([k, v, ok]) => (
            <div className="sysrow" key={k}><span className={`dot ${ok ? 'ok' : 'no'}`} /><b>{k}</b><span>{v}</span></div>
          ))}
        </div>
        {paths && (
          <>
            <h5 className="subhead">Pastas</h5>
            <div className="paths">
              <div><b>Projetos</b><code>{paths.projects}</code></div>
              <div><b>Exportações</b><code>{paths.exports}</code></div>
              <div><b>Plugins</b><code>{paths.plugins}</code></div>
            </div>
          </>
        )}
        <p className="hint">A detecção de GPU/VRAM será usada para escolher modelos de IA locais (Fase 5).</p>
      </div>
    </>
  );
}

// ---------------- Câmera ----------------

function CameraPanel() {
  const project = useStore((s) => s.project);
  const time = useStore((s) => s.time);
  const { scene, index } = sceneAt(project, time);
  const starts = sceneStarts(project);
  return (
    <>
      <div className="panelhead"><span>Câmera virtual</span></div>
      <div className="pad">
        <p className="hint" style={{ margin: '0 0 10px' }}>Cada cena tem a sua câmera (posição, zoom, rotação e tremor, todos com keyframes). Aplicando à cena {index + 1}: <b>{scene.name}</b></p>
        <div className="presetgrid2">
          {CAMERA_PRESETS.map((p) => (
            <button key={p.id} className="textpreset" onClick={() => cameraPreset(scene.id, p.id)} data-testid={'panel-cam-' + p.id}>
              <Icon name="camera" size={20} /><em><b>{p.label}</b><br />{p.hint}</em>
            </button>
          ))}
        </div>
        <h5 className="subhead">Cenas</h5>
        {project.scenes.map((s, i) => (
          <button key={s.id} className="openitem" style={{ width: '100%', marginBottom: 4 }} onClick={() => { stop(); seek(starts[i]); select({ cameraSceneId: s.id }); }}>
            <Icon name="camera" size={14} /><b>{i + 1}. {s.name}</b><span className="muted small">{Object.keys(s.camera.keyframes).length ? 'animada' : 'fixa'}</span>
          </button>
        ))}
      </div>
    </>
  );
}

// ---------------- Efeitos e transições ----------------

function EffectsPanel() {
  const project = useStore((s) => s.project);
  const time = useStore((s) => s.time);
  const clipId = useStore((s) => s.selection.clipId);
  const clip = findClip(project, clipId)?.clip;
  const { scene, index } = sceneAt(project, time);
  const target = clip && clip.type !== 'audio' ? { clipId: clip.id } : { sceneId: scene.id };
  return (
    <>
      <div className="panelhead"><span>Efeitos</span></div>
      <div className="pad">
        <p className="hint" style={{ margin: '0 0 10px' }}>Clique para aplicar {clip ? <>ao clipe <b>{clip.name}</b></> : <>à cena <b>{scene.name}</b> inteira</>}. Ajuste os parâmetros no Inspector.</p>
        <div className="presetgrid2">
          {EFFECTS.map((d) => (
            <button key={d.type} className="fxbtn" onClick={() => { addEffect(target, d.type); if ('sceneId' in target) select({ sceneId: scene.id, clipId: null }); }} data-testid={'panel-fx-' + d.type}>
              <Icon name="effects" size={14} /> {d.label}
            </button>
          ))}
        </div>
        <h5 className="subhead">Transição de entrada da cena {index + 1}</h5>
        {index === 0 ? <p className="muted small">A primeira cena não tem transição. Posicione o cursor em outra cena.</p> : (
          <div className="presetgrid2">
            {TRANSITIONS.map((t) => (
              <button key={t.id} className={`fxbtn ${scene.transition.type === t.id ? 'on' : ''}`} onClick={() => setTransition(scene.id, t.id)} data-testid={'panel-tr-' + t.id}>{t.label}</button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

// ---------------- Partículas ----------------

function ParticlesPanel() {
  return (
    <>
      <div className="panelhead"><span>Partículas</span></div>
      <div className="pad">
        <p className="hint" style={{ margin: '0 0 10px' }}>Adiciona um emissor na cena do cursor. Quantidade, velocidade, tamanho, duração, direção, gravidade e dispersão ficam no Inspector.</p>
        <div className="presetgrid2">
          {PARTICLE_PRESETS.map((p) => (
            <button key={p.id} className="textpreset" onClick={() => addParticles(p.id)} data-testid={'add-particles-' + p.id}>
              <Icon name="particles" size={22} /><em>{p.label}</em>
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

