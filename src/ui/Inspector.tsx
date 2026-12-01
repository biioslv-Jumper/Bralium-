import React from 'react';
import { CAMERA_PROPS, CLIP_PROPS, isAnimated, keyAt, PropDef, propLabel, removeKeyframe, setPropAt, sortedKeys, TEXT_PROPS, toggleKeyframe, valueAt } from '../animation/props';
import { CAMERA_PRESETS } from '../camera/camera';
import { EFFECTS, effectDef } from '../effects/registry';
import { getDrawn } from '../engine/drawnCache';
import { TRANSITIONS } from '../engine/transitions';
import { EASINGS } from '../model/easing';
import { FONTS, FORMAT_PRESETS, FPS_OPTIONS, TEXT_STYLE_PRESETS } from '../model/defaults';
import { findClip, round3, sceneStarts, setSceneDuration } from '../model/project';
import type { AnimPreset, BlendMode, Clip, EffectType, Easing, ParticleClip, ParticleShape, TextStyle } from '../model/types';
import { PARTICLE_PRESETS, presetParams } from '../particles/particles';
import { seek, select, setProjectSettings, stop } from '../store/actions';
import { addEffect, alignSelected, cameraPreset, duplicateTrack, FxTarget, moveEffect, removeEffect, resetCamera, resolveOwner, selectKey, setEffectParam, setTransition, updateEffect } from '../store/motion';
import { commit, useStore } from '../store/store';
import { ColorField, IconButton, NumberField, Row, Section, Select } from './controls';
import { AudioSection, SubtitleSection, VideoSection } from './MediaInspector';
import { CharacterSection } from './CharacterInspector';
import { Icon } from './icons';

const ANIMS: { value: AnimPreset; label: string }[] = [
  { value: 'none', label: 'Nenhuma' }, { value: 'fade', label: 'Fade' }, { value: 'slideUp', label: 'Slide ↑' },
  { value: 'slideDown', label: 'Slide ↓' }, { value: 'slideLeft', label: 'Slide ←' }, { value: 'slideRight', label: 'Slide →' },
  { value: 'zoom', label: 'Zoom' }, { value: 'pop', label: 'Pop' }, { value: 'bounce', label: 'Bounce' },
  { value: 'typewriter', label: 'Typewriter (texto)' }, { value: 'glitch', label: 'Glitch' }, { value: 'shake', label: 'Shake' },
];
const WEIGHTS = [100, 200, 300, 400, 500, 600, 700, 800, 900].map((w) => ({ value: w, label: `${w}${w === 400 ? ' (normal)' : w === 700 ? ' (negrito)' : ''}` }));
const BLENDS: { value: BlendMode; label: string }[] = [
  { value: 'normal', label: 'Normal' }, { value: 'screen', label: 'Tela (screen)' }, { value: 'multiply', label: 'Multiplicar' },
  { value: 'overlay', label: 'Sobrepor' }, { value: 'lighter', label: 'Adicionar (luz)' }, { value: 'soft-light', label: 'Luz suave' },
];

export function Inspector() {
  const project = useStore((s) => s.project);
  const sel = useStore((s) => s.selection);
  const f = findClip(project, sel.clipId);
  let body: React.ReactNode;
  if (f) body = <ClipInspector clipId={f.clip.id} />;
  else if (sel.cameraSceneId && project.scenes.find((s) => s.id === sel.cameraSceneId)) body = <CameraInspector sceneId={sel.cameraSceneId} />;
  else if (sel.trackId && project.tracks.find((t) => t.id === sel.trackId)) body = <LayerInspector trackId={sel.trackId} />;
  else if (sel.sceneId && project.scenes.find((s) => s.id === sel.sceneId)) body = <SceneInspector sceneId={sel.sceneId} />;
  else body = <ProjectInspector />;
  return (
    <aside className="inspector" data-testid="inspector">
      <div className="panelhead"><Icon name="sparkle" size={14} /> Inspector</div>
      <div className="inspector-body">{body}</div>
    </aside>
  );
}

// ---------------- Linhas genéricas de propriedade animável ----------------

function useOwnerTime(owner: string) {
  const project = useStore((s) => s.project);
  const time = useStore((s) => s.time);
  const o = resolveOwner(project, owner);
  if (!o) return null;
  const raw = time - o.start;
  return { o, lt: Math.min(o.duration, Math.max(0, raw)), inside: raw >= -1e-6 && raw <= o.duration + 1e-6, fps: project.settings.fps };
}

function PropRow({ owner, def, testPrefix = 'prop-' }: { owner: string; def: PropDef; testPrefix?: string }) {
  const ot = useOwnerTime(owner);
  if (!ot) return null;
  const { o, lt, inside, fps } = ot;
  const animated = isAnimated(o.obj, def.id);
  const onKey = !!keyAt(o.obj, def.id, lt, fps);
  const mutate = (label: string, fn: (obj: ReturnType<typeof resolveOwner>) => void, merge?: string) => commit(label, (p) => fn(resolveOwner(p, owner)), { merge });
  const jump = (dir: 1 | -1) => {
    const keys = sortedKeys(o.obj, def.id);
    const k = dir > 0 ? keys.find((x) => x.t > lt + 1e-4) : [...keys].reverse().find((x) => x.t < lt - 1e-4);
    if (k) { stop(); selectKey(owner, k.t); }
  };
  const tid = def.id.replace('text.', 'text-');
  return (
    <div className="proprow">
      <button
        className={`kfbtn ${animated ? 'animated' : ''} ${onKey ? 'onkey' : ''}`}
        data-tip={onKey ? 'Remover keyframe neste tempo' : 'Adicionar keyframe neste tempo'}
        data-testid={'kf-' + tid}
        disabled={!inside}
        onClick={() => mutate(onKey ? 'Remover keyframe' : 'Adicionar keyframe', (x) => { if (x) toggleKeyframe(x.obj, def.id, lt, fps); })}
      >
        <Icon name={onKey ? 'diamondFill' : 'diamond'} size={12} />
      </button>
      <span className="proplabel">{def.label}</span>
      {animated && <button className="mini" data-tip="Keyframe anterior" onClick={() => jump(-1)}><Icon name="left" size={11} /></button>}
      <NumberField
        value={valueAt(o.obj, def.id, lt)}
        step={def.step} min={def.min} max={def.max} unit={def.unit} precision={def.precision || 0}
        testId={testPrefix + tid}
        onChange={(v, k) => mutate(def.label, (x) => { if (x) setPropAt(x.obj, def.id, lt, v, fps); }, k)}
      />
      {animated && <button className="mini" data-tip="Próximo keyframe" onClick={() => jump(1)}><Icon name="right" size={11} /></button>}
    </div>
  );
}

function KeyframeList({ owner }: { owner: string }) {
  const ot = useOwnerTime(owner);
  const selKey = useStore((s) => s.selection.key);
  if (!ot) return null;
  const { o, fps } = ot;
  const paths = Object.keys(o.obj.keyframes).filter((p) => o.obj.keyframes[p]?.length);
  if (!paths.length) return null;
  const mutate = (label: string, fn: (obj: NonNullable<ReturnType<typeof resolveOwner>>) => void, merge?: string) => commit(label, (p) => { const x = resolveOwner(p, owner); if (x) fn(x); }, { merge });
  return (
    <Section title="Keyframes" right={<span className="muted small">Ctrl+C / Ctrl+V copia e cola</span>}>
      <div className="kflist" data-testid="kf-list">
        {paths.map((path) => sortedKeys(o.obj, path).map((k, i, arr) => {
          const sel = selKey && selKey.owner === owner && Math.abs(selKey.t - k.t) < 0.5 / fps;
          return (
            <div className={`kfitem2 ${sel ? 'sel' : ''}`} key={k.id}>
              <button className="kfjump" onClick={() => { stop(); selectKey(owner, k.t); }} data-tip="Selecionar e ir até o keyframe"><Icon name="diamondFill" size={10} /> {propLabel(path, o.obj.effects)}</button>
              <NumberField value={k.t} step={1 / fps} precision={2} min={0} max={o.duration} unit="s" onChange={(v, m) => mutate('Tempo do keyframe', (x) => {
                const kk = x.obj.keyframes[path]?.find((z) => z.id === k.id); if (kk) { kk.t = round3(Math.round(v * fps) / fps); x.obj.keyframes[path].sort((a, b) => a.t - b.t); }
              }, m)} />
              <NumberField value={k.value} step={1} precision={path === 'rotation' || path.startsWith('fx.') ? 1 : 0} onChange={(v, m) => mutate('Valor do keyframe', (x) => { const kk = x.obj.keyframes[path]?.find((z) => z.id === k.id); if (kk) kk.value = v; }, m)} />
              {i < arr.length - 1
                ? <Select value={k.easing} options={EASINGS.map((e) => ({ value: e.id, label: e.label }))} onChange={(v: Easing) => mutate('Easing', (x) => { const kk = x.obj.keyframes[path]?.find((z) => z.id === k.id); if (kk) kk.easing = v; })} testId="kf-easing" />
                : <span className="muted small center">fim</span>}
              <button className="mini" data-tip="Excluir keyframe" onClick={() => mutate('Excluir keyframe', (x) => removeKeyframe(x.obj, path, k.id))}><Icon name="close" size={11} /></button>
            </div>
          );
        }))}
      </div>
    </Section>
  );
}

// ---------------- Efeitos (clipe ou cena) ----------------

function EffectsSection({ target, owner }: { target: FxTarget; owner: string }) {
  const ot = useOwnerTime(owner);
  if (!ot) return null;
  const { o, lt, inside, fps } = ot;
  const effects = o.obj.effects || [];
  return (
    <Section title={'clipId' in target ? 'Efeitos' : 'Efeitos da cena (ajuste)'} right={
      <select className="select tiny" value="" data-testid="add-effect" onChange={(e) => { if (e.target.value) addEffect(target, e.target.value as EffectType); }}>
        <option value="">+ Efeito</option>
        {EFFECTS.map((d) => <option key={d.type} value={d.type}>{d.label}</option>)}
      </select>
    }>
      {!effects.length && <p className="muted small">Nenhum efeito. Os parâmetros numéricos aceitam keyframes (◆).</p>}
      {effects.map((fx, i) => {
        const def = effectDef(fx.type)!;
        return (
          <div className={`fxcard ${fx.enabled ? '' : 'off'}`} key={fx.id} data-testid={'fx-' + fx.type}>
            <div className="fxhead">
              <label className="check"><input type="checkbox" checked={fx.enabled} onChange={(e) => updateEffect(target, fx.id, (x) => { x.enabled = e.target.checked; })} /> <b>{def.label}</b></label>
              <span className="grow" />
              <button className="mini" disabled={i === 0} data-tip="Subir" onClick={() => moveEffect(target, fx.id, -1)}><Icon name="up" size={11} /></button>
              <button className="mini" disabled={i === effects.length - 1} data-tip="Descer" onClick={() => moveEffect(target, fx.id, 1)}><Icon name="down" size={11} /></button>
              <button className="mini" data-tip="Remover efeito" onClick={() => removeEffect(target, fx.id)}><Icon name="trash" size={11} /></button>
            </div>
            {def.params.map((pd) => {
              if (pd.kind === 'color') return <Row key={pd.key} label={pd.label}><ColorField value={String(fx.params[pd.key])} onChange={(v, k) => updateEffect(target, fx.id, (x) => { x.params[pd.key] = v; }, k)} /></Row>;
              const path = `fx.${fx.id}.${pd.key}`;
              const animated = isAnimated(o.obj, path);
              const onKey = !!keyAt(o.obj, path, lt, fps);
              return (
                <div className="proprow" key={pd.key}>
                  <button className={`kfbtn ${animated ? 'animated' : ''} ${onKey ? 'onkey' : ''}`} disabled={!inside} data-tip="Keyframe deste parâmetro"
                    onClick={() => commit('Keyframe de efeito', (p) => { const x = resolveOwner(p, owner); if (x) toggleKeyframe(x.obj, path, lt, fps); })}>
                    <Icon name={onKey ? 'diamondFill' : 'diamond'} size={12} />
                  </button>
                  <span className="proplabel">{pd.label}</span>
                  <NumberField value={valueAt(o.obj, path, lt)} min={pd.min} max={pd.max} step={pd.step || 1} unit={pd.unit} testId={`fxp-${fx.type}-${pd.key}`}
                    onChange={(v, k) => setEffectParam(target, fx.id, pd.key, v, lt, k)} />
                </div>
              );
            })}
          </div>
        );
      })}
    </Section>
  );
}

// ---------------- Projeto / cena / camada / câmera ----------------

function ProjectInspector() {
  const project = useStore((s) => s.project);
  const st = project.settings;
  return (
    <>
      <Section title="Projeto">
        <Row label="Nome"><input className="text" value={project.name} onChange={(e) => commit('Nome do projeto', (p) => { p.name = e.target.value; }, { merge: 'pname' })} /></Row>
        <Row label="Formato">
          <Select value={st.presetId} options={FORMAT_PRESETS.map((f) => ({ value: f.id, label: `${f.label} · ${f.ratio}` }))} onChange={(v) => setProjectSettings(v)} />
        </Row>
        <Row label="FPS"><Select value={st.fps} options={FPS_OPTIONS.map((f) => ({ value: f, label: `${f} fps` }))} onChange={(v) => setProjectSettings(st.presetId, v)} /></Row>
        <Row label="Resolução"><span className="muted">{st.width} × {st.height}</span></Row>
      </Section>
      <p className="hint">Selecione um clipe, a câmera de uma cena ou uma camada para editar. Clique na prévia para selecionar e use as alças para mover, redimensionar e girar.</p>
    </>
  );
}

function SceneInspector({ sceneId }: { sceneId: string }) {
  const project = useStore((s) => s.project);
  const scene = project.scenes.find((s) => s.id === sceneId)!;
  const idx = project.scenes.indexOf(scene);
  const upd = (label: string, fn: (s: typeof scene) => void, merge?: string) => commit(label, (p) => fn(p.scenes.find((s) => s.id === sceneId)!), { merge });
  return (
    <>
      <Section title={`Cena ${idx + 1}`}>
        <Row label="Nome"><input className="text" value={scene.name} onChange={(e) => upd('Nome da cena', (s) => { s.name = e.target.value; }, 'sname' + sceneId)} /></Row>
        <Row label="Duração"><NumberField value={scene.duration} step={0.1} precision={2} min={0.5} unit="s" onChange={(v, k) => upd('Duração da cena', (s) => setSceneDuration(s, v), k)} testId="scene-duration" /></Row>
        <Row label="Fundo"><ColorField value={scene.background} onChange={(v, k) => upd('Fundo da cena', (s) => { s.background = v; }, k)} /></Row>
        <Row label="Início"><span className="muted">{sceneStarts(project)[idx].toFixed(2)}s</span></Row>
        <Row label="Elementos"><span className="muted">{scene.clips.length} clipe(s)</span></Row>
      </Section>
      <Section title="Transição de entrada">
        {idx === 0 ? <p className="muted small">A primeira cena não tem transição de entrada.</p> : (
          <>
            <Row label="Tipo"><Select value={scene.transition.type} options={TRANSITIONS.map((t) => ({ value: t.id, label: t.label }))} onChange={(v) => setTransition(sceneId, v)} testId="transition-type" /></Row>
            <Row label="Duração"><NumberField value={scene.transition.duration} step={0.05} precision={2} min={0.1} max={scene.duration} unit="s" onChange={(v, k) => setTransition(sceneId, scene.transition.type, v, k)} /></Row>
            <p className="hint">A cena anterior fica congelada no último quadro enquanto a transição acontece.</p>
          </>
        )}
      </Section>
      <Section title="Câmera">
        <button className="btn small" data-testid="edit-camera" onClick={() => { stop(); seek(sceneStarts(project)[idx]); select({ cameraSceneId: sceneId }); }}><Icon name="video" size={13} /> Editar câmera desta cena</button>
      </Section>
      <EffectsSection target={{ sceneId }} owner={'cam:' + sceneId} />
    </>
  );
}

function CameraInspector({ sceneId }: { sceneId: string }) {
  const project = useStore((s) => s.project);
  const scene = project.scenes.find((s) => s.id === sceneId)!;
  const owner = 'cam:' + sceneId;
  const [focus, setFocus] = React.useState('');
  const [intensity, setIntensity] = React.useState(100);
  const focusable = scene.clips.filter((c) => c.type !== 'audio');
  const applyPreset = (id: (typeof CAMERA_PRESETS)[number]['id']) => {
    const c = scene.clips.find((x) => x.id === focus);
    cameraPreset(sceneId, id, c ? { x: c.transform.x, y: c.transform.y } : undefined, intensity / 100);
  };
  return (
    <>
      <Section title={`Câmera · ${scene.name}`}>
        {CAMERA_PROPS.map((d) => <PropRow key={d.id} owner={owner} def={d} testPrefix="cam-" />)}
        <Row label="Freq. tremor"><NumberField value={scene.camera.shakeSpeed} min={0.5} max={60} step={0.5} precision={1} unit="Hz" onChange={(v, k) => commit('Frequência do tremor', (p) => { p.scenes.find((s) => s.id === sceneId)!.camera.shakeSpeed = v; }, { merge: k })} /></Row>
        <div className="btnrow"><button className="btn small" onClick={() => resetCamera(sceneId)}>Redefinir câmera</button></div>
      </Section>
      <Section title="Movimentos prontos">
        <Row label="Focar em"><Select value={focus} options={[{ value: '', label: 'Centro do quadro' }, ...focusable.map((c) => ({ value: c.id, label: c.name }))]} onChange={setFocus} /></Row>
        <Row label="Intensidade"><NumberField value={intensity} min={10} max={300} unit="%" onChange={(v) => setIntensity(v)} /></Row>
        <div className="presetbtns">
          {CAMERA_PRESETS.map((p) => <button key={p.id} className="chip" data-tip={p.hint} onClick={() => applyPreset(p.id)} data-testid={'campreset-' + p.id}>{p.label}</button>)}
        </div>
        <p className="hint">Os movimentos viram keyframes de câmera que você pode ajustar. "Revelar" começa bem perto do foco e se afasta mostrando tudo.</p>
      </Section>
      <KeyframeList owner={owner} />
    </>
  );
}

function LayerInspector({ trackId }: { trackId: string }) {
  const project = useStore((s) => s.project);
  const tr = project.tracks.find((t) => t.id === trackId)!;
  const idx = project.tracks.indexOf(tr);
  const count = project.scenes.reduce((n, s) => n + s.clips.filter((c) => c.trackId === trackId).length, 0);
  const upd = (label: string, fn: (t: typeof tr) => void, merge?: string) => commit(label, (p) => fn(p.tracks.find((t) => t.id === trackId)!), { merge });
  return (
    <Section title="Camada">
      <Row label="Nome"><input className="text" value={tr.name} onChange={(e) => upd('Renomear camada', (t) => { t.name = e.target.value; }, 'tname' + trackId)} data-testid="layer-name" /></Row>
      <Row label="Tipo"><span className="muted">{tr.kind} · {count} clipe(s) · posição {idx + 1} de {project.tracks.length}</span></Row>
      {tr.kind !== 'audio' && <>
        <Row label="Opacidade"><NumberField value={tr.opacity} min={0} max={100} unit="%" onChange={(v, k) => upd('Opacidade da camada', (t) => { t.opacity = v; }, k)} testId="layer-opacity" /></Row>
        <Row label="Mesclagem"><Select value={tr.blend} options={BLENDS} onChange={(v) => upd('Mesclagem', (t) => { t.blend = v; })} /></Row>
      </>}
      <Row label="Estado">
        <label className="check"><input type="checkbox" checked={tr.hidden} onChange={(e) => upd('Ocultar camada', (t) => { t.hidden = e.target.checked; })} /> oculta</label>
        <label className="check"><input type="checkbox" checked={tr.locked} onChange={(e) => upd('Bloquear camada', (t) => { t.locked = e.target.checked; })} /> bloqueada</label>
      </Row>
      <div className="btnrow">
        <button className="btn small" disabled={idx === 0} onClick={() => commit('Ordem das camadas', (p) => { const [t] = p.tracks.splice(idx, 1); p.tracks.splice(idx - 1, 0, t); })}><Icon name="up" size={12} /> Para frente</button>
        <button className="btn small" disabled={idx === project.tracks.length - 1} onClick={() => commit('Ordem das camadas', (p) => { const [t] = p.tracks.splice(idx, 1); p.tracks.splice(idx + 1, 0, t); })}><Icon name="down" size={12} /> Para trás</button>
        <button className="btn small" onClick={() => duplicateTrack(trackId)} data-testid="layer-duplicate"><Icon name="copy" size={12} /> Duplicar</button>
        <button className="btn small danger" onClick={() => commit('Excluir camada', (p) => { p.tracks = p.tracks.filter((t) => t.id !== trackId); for (const s of p.scenes) s.clips = s.clips.filter((c) => c.trackId !== trackId); })}><Icon name="trash" size={12} /> Excluir{count ? ` (+${count} clipes)` : ''}</button>
      </div>
    </Section>
  );
}

// ---------------- Clipe ----------------

function SizeRows({ clip, lt }: { clip: Clip; lt: number }) {
  const it = getDrawn(clip.id);
  const fps = useStore((s) => s.project.settings.fps);
  if (!it) return null;
  const s = valueAt(clip, 'scale', lt) / 100;
  const sx = valueAt(clip, 'scaleX', lt) / 100, sy = valueAt(clip, 'scaleY', lt) / 100;
  const W = Math.abs(it.w * s * sx), H = Math.abs(it.h * s * sy);
  const set = (axis: 'scaleX' | 'scaleY', px: number, k: string) => {
    const base = axis === 'scaleX' ? it.w * s : it.h * s;
    if (!base) return;
    commit(axis === 'scaleX' ? 'Largura' : 'Altura', (p) => { const c = findClip(p, clip.id)!.clip; setPropAt(c, axis, lt, Math.round((px / base) * 1000) / 10, fps); }, { merge: k });
  };
  return (
    <div className="proprow sizerow">
      <span className="kfspacer" />
      <span className="proplabel">Tamanho</span>
      <NumberField label="L" value={W} min={1} onChange={(v, k) => set('scaleX', v, k)} testId="prop-width" />
      <NumberField label="A" value={H} min={1} onChange={(v, k) => set('scaleY', v, k)} testId="prop-height" />
    </div>
  );
}

function ClipInspector({ clipId }: { clipId: string }) {
  const project = useStore((s) => s.project);
  const time = useStore((s) => s.time);
  const f = findClip(project, clipId)!;
  const clip = f.clip;
  const owner = 'clip:' + clipId;
  const rawLt = time - f.sceneStart - clip.start;
  const inside = rawLt >= -1e-6 && rawLt <= clip.duration + 1e-6;
  const lt = Math.min(clip.duration, Math.max(0, rawLt));
  const upd = (label: string, fn: (c: Clip) => void, merge?: string) => commit(label, (p) => fn(findClip(p, clipId)!.clip), { merge });
  const visual = clip.type !== 'audio';
  const typeLabel = { image: 'Imagem', text: 'Texto', particles: 'Partículas', video: 'Vídeo', audio: 'Áudio', subtitle: 'Legenda' }[clip.type];

  return (
    <>
      <Section title={typeLabel}>
        <Row label="Nome"><input className="text" value={clip.name} onChange={(e) => upd('Renomear', (c) => { c.name = e.target.value; }, 'cname' + clipId)} /></Row>
        <Row label="Início">
          <NumberField value={clip.start} step={0.05} precision={2} min={0} max={f.scene.duration - clip.duration} unit="s" onChange={(v, k) => upd('Início', (c) => { c.start = round3(v); }, k)} />
        </Row>
        <Row label="Duração">
          <NumberField value={clip.duration} step={0.05} precision={2} min={0.1} max={f.scene.duration - clip.start} unit="s" onChange={(v, k) => upd('Duração', (c) => { c.duration = round3(v); }, k)} testId="clip-duration" />
        </Row>
      </Section>

      {visual && (
        <Section title="Transformação" right={!inside ? <span className="warn">Cursor fora do clipe</span> : <span className="muted small">t = {lt.toFixed(2)}s</span>}>
          {CLIP_PROPS.map((d) => <PropRow key={d.id} owner={owner} def={d} />)}
          <SizeRows clip={clip} lt={lt} />
          <div className="alignrow" data-testid="align">
            <IconButton icon="alignL" tip="Alinhar à esquerda" onClick={() => alignSelected('left')} />
            <IconButton icon="alignCH" tip="Centralizar na horizontal" onClick={() => alignSelected('hcenter')} testId="align-hcenter" />
            <IconButton icon="alignR" tip="Alinhar à direita" onClick={() => alignSelected('right')} />
            <IconButton icon="alignT" tip="Alinhar ao topo" onClick={() => alignSelected('top')} testId="align-top" />
            <IconButton icon="alignCV" tip="Centralizar na vertical" onClick={() => alignSelected('vcenter')} />
            <IconButton icon="alignB" tip="Alinhar à base" onClick={() => alignSelected('bottom')} />
            <span className="grow" />
            <button className="btn small" onClick={() => upd('Redefinir', (c) => { c.keyframes = Object.fromEntries(Object.entries(c.keyframes).filter(([k]) => !CLIP_PROPS.some((d) => d.id === k))); c.transform = { x: 0, y: 0, scale: 100, scaleX: 100, scaleY: 100, rotation: 0, opacity: 100, blur: 0 }; })}>Redefinir</button>
          </div>
          <p className="hint">◆ cria um keyframe. Depois mova o cursor e altere o valor: outro keyframe é criado automaticamente.</p>
        </Section>
      )}

      <KeyframeList owner={owner} />

      {(clip.type === 'image' || clip.type === 'video') && (
        <Section title={clip.type === 'image' ? 'Imagem' : 'Enquadramento'}>
          <Row label="Ajuste"><Select value={clip.fit} options={[{ value: 'contain', label: 'Caber no quadro' }, { value: 'cover', label: 'Preencher o quadro' }]} onChange={(v) => upd('Ajuste', (c) => { (c as typeof clip).fit = v; })} /></Row>
          <Row label="Corte (crop)">
            <div className="cropgrid">
              {(['left', 'right', 'top', 'bottom'] as const).map((side) => (
                <NumberField key={side} label={{ left: 'E', right: 'D', top: 'T', bottom: 'B' }[side]} value={clip.crop[side]} min={0} max={95} unit="%" onChange={(v, k) => upd('Crop', (c) => { (c as typeof clip).crop[side] = v; }, k)} />
              ))}
            </div>
          </Row>
        </Section>
      )}

      {clip.type === 'image' && clip.characterId && <CharacterSection clip={clip} />}
      {clip.type === 'text' && <TextSection clipId={clipId} owner={owner} />}
      {clip.type === 'video' && <VideoSection clip={clip} upd={upd} lt={lt} inside={inside} />}
      {clip.type === 'audio' && <AudioSection clip={clip} upd={upd} lt={lt} inside={inside} />}
      {clip.type === 'subtitle' && <SubtitleSection clip={clip} upd={upd} />}
      {clip.type === 'particles' && <ParticleSection clip={clip} upd={upd} />}

      {visual && <EffectsSection target={{ clipId }} owner={owner} />}

      {visual && clip.type !== 'subtitle' && (
        <Section title="Animação de entrada / saída">
          <Row label="Entrada">
            <Select value={clip.anim.in} options={ANIMS} onChange={(v) => upd('Animação de entrada', (c) => { c.anim.in = v; })} testId="anim-in" />
            <NumberField value={clip.anim.inDuration} step={0.05} precision={2} min={0.05} max={clip.duration} unit="s" width={84} onChange={(v, k) => upd('Duração da entrada', (c) => { c.anim.inDuration = v; }, k)} />
          </Row>
          <Row label="Saída">
            <Select value={clip.anim.out} options={ANIMS} onChange={(v) => upd('Animação de saída', (c) => { c.anim.out = v; })} testId="anim-out" />
            <NumberField value={clip.anim.outDuration} step={0.05} precision={2} min={0.05} max={clip.duration} unit="s" width={84} onChange={(v, k) => upd('Duração da saída', (c) => { c.anim.outDuration = v; }, k)} />
          </Row>
        </Section>
      )}
    </>
  );
}

function TextSection({ clipId, owner }: { clipId: string; owner: string }) {
  const project = useStore((s) => s.project);
  const clip = findClip(project, clipId)!.clip as Extract<Clip, { type: 'text' }>;
  const s = clip.style;
  const upd = (label: string, fn: (c: typeof clip) => void, merge?: string) => commit(label, (p) => fn(findClip(p, clipId)!.clip as typeof clip), { merge });
  const st = (label: string, fn: (s: TextStyle) => void, m?: string) => upd(label, (c) => fn(c.style), m);
  return (
    <Section title="Texto">
      <textarea className="textarea" data-testid="text-content" value={clip.text} rows={3}
        onChange={(e) => upd('Editar texto', (c) => { c.text = e.target.value; c.name = e.target.value.split('\n')[0].slice(0, 24) || 'Texto'; }, 'text' + clip.id)} />
      <div className="chips">
        {TEXT_STYLE_PRESETS.map((p) => <button key={p.id} className="chip" onClick={() => st('Estilo ' + p.label, (x) => Object.assign(x, p.style, { gradient: { ...x.gradient, ...(p.style.gradient || { enabled: false }) } }))}>{p.label}</button>)}
      </div>
      <Row label="Fonte"><Select value={s.font} options={FONTS.map((f) => ({ value: f, label: f }))} onChange={(v) => st('Fonte', (x) => { x.font = v; })} testId="text-font" /></Row>
      {TEXT_PROPS.map((d) => <PropRow key={d.id} owner={owner} def={d} />)}
      <Row label="Peso"><Select value={s.weight} options={WEIGHTS} onChange={(v) => st('Peso', (x) => { x.weight = v; x.bold = v >= 600; })} testId="text-weight" /></Row>
      <Row label="Estilo">
        <div className="seg">
          <button className={s.italic ? 'on' : ''} onClick={() => st('Itálico', (x) => { x.italic = !x.italic; })}><i>I</i></button>
          {(['left', 'center', 'right'] as const).map((a) => <button key={a} className={s.align === a ? 'on' : ''} onClick={() => st('Alinhamento', (x) => { x.align = a; })}>{a === 'left' ? 'Esq' : a === 'center' ? 'Centro' : 'Dir'}</button>)}
        </div>
      </Row>
      <Row label="Cor"><ColorField value={s.color} onChange={(v, k) => st('Cor', (x) => { x.color = v; }, k)} /></Row>
      <Row label="Gradiente">
        <label className="check"><input type="checkbox" checked={s.gradient.enabled} onChange={(e) => st('Gradiente', (x) => { x.gradient.enabled = e.target.checked; })} data-testid="text-gradient" /> ativo</label>
        {s.gradient.enabled && <>
          <ColorField value={s.gradient.color2} onChange={(v, k) => st('Cor do gradiente', (x) => { x.gradient.color2 = v; }, k)} />
          <NumberField value={s.gradient.angle} min={-180} max={180} unit="°" width={74} onChange={(v, k) => st('Ângulo do gradiente', (x) => { x.gradient.angle = v; }, k)} />
        </>}
      </Row>
      <Row label="Contorno">
        <ColorField value={s.strokeColor} onChange={(v, k) => st('Cor do contorno', (x) => { x.strokeColor = v; }, k)} />
        <NumberField value={s.strokeWidth} min={0} max={60} unit="px" width={80} onChange={(v, k) => st('Contorno', (x) => { x.strokeWidth = v; }, k)} />
      </Row>
      <Row label="Sombra">
        <label className="check"><input type="checkbox" checked={s.shadow} onChange={(e) => st('Sombra', (x) => { x.shadow = e.target.checked; })} /> ativa</label>
        {s.shadow && <NumberField value={s.shadowBlur} min={0} max={100} unit="blur" width={90} onChange={(v, k) => st('Sombra', (x) => { x.shadowBlur = v; }, k)} />}
      </Row>
      <Row label="Caixa">
        <label className="check"><input type="checkbox" checked={!!s.boxColor} onChange={(e) => st('Caixa', (x) => { x.boxColor = e.target.checked ? '#ffffff' : null; })} /> fundo</label>
        {s.boxColor && <ColorField value={s.boxColor} onChange={(v, k) => st('Cor da caixa', (x) => { x.boxColor = v; }, k)} />}
      </Row>
      <Row label="Largura máx."><NumberField value={s.maxWidth} min={10} max={100} unit="%" onChange={(v, k) => st('Largura', (x) => { x.maxWidth = v; }, k)} testId="text-maxwidth" /></Row>
      <Row label="Entrelinha"><NumberField value={s.lineHeight} min={0.6} max={3} step={0.05} precision={2} onChange={(v, k) => st('Entrelinha', (x) => { x.lineHeight = v; }, k)} /></Row>
    </Section>
  );
}

function ParticleSection({ clip, upd }: { clip: ParticleClip; upd: (l: string, fn: (c: Clip) => void, m?: string) => void }) {
  const p = clip.params;
  const W = useStore((s) => s.project.settings.width), H = useStore((s) => s.project.settings.height);
  const par = (label: string, fn: (x: ParticleClip['params']) => void, m?: string) => upd(label, (c) => fn((c as ParticleClip).params), m);
  const num = (key: keyof ParticleClip['params'], label: string, min: number, max: number, unit = '', step = 1) => (
    <Row label={label} key={key}><NumberField value={p[key] as number} min={min} max={max} step={step} precision={step < 1 ? 2 : 0} unit={unit} testId={'pp-' + key} onChange={(v, k) => par(label, (x) => { (x as unknown as Record<string, number>)[key] = v; }, k)} /></Row>
  );
  return (
    <Section title="Partículas">
      <Row label="Preset"><Select value={clip.preset} options={PARTICLE_PRESETS.map((x) => ({ value: x.id, label: x.label }))} onChange={(v) => upd('Preset de partículas', (c) => { const pc = c as ParticleClip; pc.preset = v; pc.params = { ...presetParams(v, W, H), seed: pc.params.seed }; })} testId="particle-preset" /></Row>
      {num('count', 'Quantidade', 0, 5000)}
      {num('speed', 'Velocidade', 0, 5000, 'px/s')}
      {num('size', 'Tamanho', 0.5, 600, 'px', 0.5)}
      {num('life', 'Duração', 0.1, 30, 's', 0.1)}
      {num('direction', 'Direção', -360, 360, '°')}
      {num('spread', 'Dispersão', 0, 360, '°')}
      {num('gravity', 'Gravidade', -3000, 3000, 'px/s²')}
      {num('wind', 'Vento', -2000, 2000, 'px/s')}
      {num('turbulence', 'Turbulência', 0, 500, 'px')}
      {num('grow', 'Crescimento', -1, 5, '', 0.05)}
      {num('emitterW', 'Emissor L', 0, 8000, 'px')}
      {num('emitterH', 'Emissor A', 0, 8000, 'px')}
      <Row label="Cores">
        <ColorField value={p.color1} onChange={(v, k) => par('Cor inicial', (x) => { x.color1 = v; }, k)} />
        <ColorField value={p.color2} onChange={(v, k) => par('Cor final', (x) => { x.color2 = v; }, k)} />
      </Row>
      <Row label="Forma">
        <Select value={p.shape} options={(['soft', 'circle', 'line', 'square', 'star'] as ParticleShape[]).map((s) => ({ value: s, label: { soft: 'Suave', circle: 'Círculo', line: 'Risco', square: 'Quadrado', star: 'Estrela' }[s] }))} onChange={(v) => par('Forma', (x) => { x.shape = v; })} />
        <label className="check"><input type="checkbox" checked={p.additive} onChange={(e) => par('Brilho aditivo', (x) => { x.additive = e.target.checked; })} /> brilho</label>
      </Row>
      <div className="btnrow"><button className="btn small" onClick={() => par('Variar partículas', (x) => { x.seed = Math.floor(Math.random() * 100000); })}>Variar (nova semente)</button></div>
    </Section>
  );
}
