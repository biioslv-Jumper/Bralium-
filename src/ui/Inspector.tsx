import React from 'react';
import { EASINGS } from '../model/easing';
import { FONTS, FORMAT_PRESETS, FPS_OPTIONS, TEXT_STYLE_PRESETS } from '../model/defaults';
import { ANIM_PROPS, findClip, keyAt, round3, sceneStarts, setPropAt, setSceneDuration, sortedKeys, toggleKeyframe, valueAt } from '../model/project';
import type { AnimPreset, AnimProp, Clip, Easing, TextClip, TextStyle } from '../model/types';
import { seek, setProjectSettings, stop } from '../store/actions';
import { commit, useStore } from '../store/store';
import { ColorField, NumberField, Row, Section, Select } from './controls';
import { Icon } from './icons';

const ANIMS: { value: AnimPreset; label: string }[] = [
  { value: 'none', label: 'Nenhuma' }, { value: 'fade', label: 'Fade' }, { value: 'slideUp', label: 'Slide ↑' },
  { value: 'slideDown', label: 'Slide ↓' }, { value: 'slideLeft', label: 'Slide ←' }, { value: 'slideRight', label: 'Slide →' },
  { value: 'zoom', label: 'Zoom' }, { value: 'pop', label: 'Pop' }, { value: 'bounce', label: 'Bounce' }, { value: 'typewriter', label: 'Typewriter (texto)' },
];

export function Inspector() {
  const project = useStore((s) => s.project);
  const selection = useStore((s) => s.selection);
  const f = findClip(project, selection.clipId);
  return (
    <aside className="inspector" data-testid="inspector">
      <div className="panelhead"><Icon name="sparkle" size={14} /> Inspector</div>
      <div className="inspector-body">
        {f ? <ClipInspector clipId={f.clip.id} /> : selection.sceneId && project.scenes.find((s) => s.id === selection.sceneId) ? <SceneInspector sceneId={selection.sceneId} /> : <ProjectInspector />}
      </div>
    </aside>
  );
}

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
      <p className="hint">Selecione um clipe na timeline ou na prévia para editar posição, escala, keyframes e texto.</p>
    </>
  );
}

function SceneInspector({ sceneId }: { sceneId: string }) {
  const project = useStore((s) => s.project);
  const scene = project.scenes.find((s) => s.id === sceneId)!;
  const idx = project.scenes.indexOf(scene);
  const upd = (label: string, fn: (s: typeof scene) => void, merge?: string) => commit(label, (p) => fn(p.scenes.find((s) => s.id === sceneId)!), { merge });
  return (
    <Section title={`Cena ${idx + 1}`}>
      <Row label="Nome"><input className="text" value={scene.name} onChange={(e) => upd('Nome da cena', (s) => { s.name = e.target.value; }, 'sname' + sceneId)} /></Row>
      <Row label="Duração"><NumberField value={scene.duration} step={0.1} precision={2} min={0.5} unit="s" onChange={(v, k) => upd('Duração da cena', (s) => setSceneDuration(s, v), k)} testId="scene-duration" /></Row>
      <Row label="Fundo"><ColorField value={scene.background} onChange={(v, k) => upd('Fundo da cena', (s) => { s.background = v; }, k)} /></Row>
      <Row label="Início"><span className="muted">{sceneStarts(project)[idx].toFixed(2)}s</span></Row>
      <Row label="Elementos"><span className="muted">{scene.clips.length} clipe(s)</span></Row>
    </Section>
  );
}

function ClipInspector({ clipId }: { clipId: string }) {
  const project = useStore((s) => s.project);
  const time = useStore((s) => s.time);
  const f = findClip(project, clipId)!;
  const clip = f.clip;
  const fps = project.settings.fps;
  const rawLt = time - f.sceneStart - clip.start;
  const inside = rawLt >= -1e-6 && rawLt <= clip.duration + 1e-6;
  const lt = Math.min(clip.duration, Math.max(0, rawLt));
  const upd = (label: string, fn: (c: Clip) => void, merge?: string) => commit(label, (p) => fn(findClip(p, clipId)!.clip), { merge });

  function jumpKey(prop: AnimProp, dir: 1 | -1) {
    const keys = sortedKeys(clip, prop);
    const k = dir > 0 ? keys.find((x) => x.t > lt + 1e-4) : [...keys].reverse().find((x) => x.t < lt - 1e-4);
    if (k) { stop(); seek(f.sceneStart + clip.start + k.t); }
  }

  return (
    <>
      <Section title={clip.type === 'text' ? 'Texto' : 'Imagem'}>
        <Row label="Nome"><input className="text" value={clip.name} onChange={(e) => upd('Renomear', (c) => { c.name = e.target.value; }, 'cname' + clipId)} /></Row>
        <Row label="Início">
          <NumberField value={clip.start} step={0.05} precision={2} min={0} max={f.scene.duration - clip.duration} unit="s" onChange={(v, k) => upd('Início', (c) => { c.start = round3(v); }, k)} />
        </Row>
        <Row label="Duração">
          <NumberField value={clip.duration} step={0.05} precision={2} min={0.1} max={f.scene.duration - clip.start} unit="s" onChange={(v, k) => upd('Duração', (c) => { c.duration = round3(v); }, k)} testId="clip-duration" />
        </Row>
      </Section>

      <Section title="Transformação" right={!inside ? <span className="warn">Cursor fora do clipe</span> : <span className="muted small">t = {lt.toFixed(2)}s</span>}>
        {ANIM_PROPS.map((ap) => {
          const animated = !!clip.keyframes[ap.id]?.length;
          const onKey = !!keyAt(clip, ap.id, lt, fps);
          return (
            <div className="proprow" key={ap.id}>
              <button
                className={`kfbtn ${animated ? 'animated' : ''} ${onKey ? 'onkey' : ''}`}
                data-tip={onKey ? 'Remover keyframe neste tempo' : 'Adicionar keyframe neste tempo'}
                data-testid={'kf-' + ap.id}
                disabled={!inside}
                onClick={() => upd(onKey ? 'Remover keyframe' : 'Adicionar keyframe', (c) => { toggleKeyframe(c, ap.id, lt, fps); })}
              >
                <Icon name={onKey ? 'diamondFill' : 'diamond'} size={12} />
              </button>
              <span className="proplabel">{ap.label}</span>
              {animated && <button className="mini" data-tip="Keyframe anterior" onClick={() => jumpKey(ap.id, -1)}><Icon name="left" size={11} /></button>}
              <NumberField
                value={valueAt(clip, ap.id, lt)}
                step={ap.step}
                min={ap.min}
                max={ap.max}
                unit={ap.unit}
                testId={'prop-' + ap.id}
                onChange={(v, k) => upd(ap.label, (c) => setPropAt(c, ap.id, lt, v, fps), k)}
              />
              {animated && <button className="mini" data-tip="Próximo keyframe" onClick={() => jumpKey(ap.id, 1)}><Icon name="right" size={11} /></button>}
            </div>
          );
        })}
        <div className="btnrow">
          <button className="btn small" onClick={() => upd('Centralizar', (c) => { setPropAt(c, 'x', lt, 0, fps); setPropAt(c, 'y', lt, 0, fps); })}>Centralizar</button>
          <button className="btn small" onClick={() => upd('Redefinir', (c) => { c.keyframes = {}; c.transform = { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }; })}>Redefinir</button>
        </div>
        <p className="hint">Clique em ◆ para criar um keyframe. Depois, mova o cursor e altere o valor: um novo keyframe é criado automaticamente.</p>
      </Section>

      <KeyframeList clip={clip} onSeek={(t) => { stop(); seek(f.sceneStart + clip.start + t); }} upd={upd} />

      {clip.type === 'image' && (
        <Section title="Imagem">
          <Row label="Ajuste"><Select value={clip.fit} options={[{ value: 'contain', label: 'Caber no quadro' }, { value: 'cover', label: 'Preencher o quadro' }]} onChange={(v) => upd('Ajuste', (c) => { (c as any).fit = v; })} /></Row>
        </Section>
      )}

      {clip.type === 'text' && <TextSection clip={clip} upd={upd} />}

      <Section title="Animação de entrada / saída">
        <Row label="Entrada">
          <Select value={clip.anim.in} options={ANIMS} onChange={(v) => upd('Animação de entrada', (c) => { c.anim.in = v; })} testId="anim-in" />
          <NumberField value={clip.anim.inDuration} step={0.05} precision={2} min={0.05} max={clip.duration} unit="s" width={84} onChange={(v, k) => upd('Duração da entrada', (c) => { c.anim.inDuration = v; }, k)} />
        </Row>
        <Row label="Saída">
          <Select value={clip.anim.out} options={ANIMS} onChange={(v) => upd('Animação de saída', (c) => { c.anim.out = v; })} />
          <NumberField value={clip.anim.outDuration} step={0.05} precision={2} min={0.05} max={clip.duration} unit="s" width={84} onChange={(v, k) => upd('Duração da saída', (c) => { c.anim.outDuration = v; }, k)} />
        </Row>
      </Section>
    </>
  );
}

function KeyframeList({ clip, onSeek, upd }: { clip: Clip; onSeek: (t: number) => void; upd: (l: string, fn: (c: Clip) => void, m?: string) => void }) {
  const props = ANIM_PROPS.filter((p) => clip.keyframes[p.id]?.length);
  if (!props.length) return null;
  return (
    <Section title="Keyframes">
      <div className="kflist" data-testid="kf-list">
        {props.map((ap) => sortedKeys(clip, ap.id).map((k, i, arr) => (
          <div className="kfitem" key={k.id}>
            <button className="kfjump" onClick={() => onSeek(k.t)} data-tip="Ir para este keyframe"><Icon name="diamondFill" size={10} /> {ap.label}</button>
            <span className="muted small">{k.t.toFixed(2)}s</span>
            <span className="small">{Math.round(k.value)}{ap.unit}</span>
            {i < arr.length - 1
              ? <Select value={k.easing} options={EASINGS.map((e) => ({ value: e.id, label: e.label }))} onChange={(v: Easing) => upd('Easing', (c) => { const kk = c.keyframes[ap.id]!.find((x) => x.id === k.id); if (kk) kk.easing = v; })} testId="kf-easing" />
              : <span className="muted small">fim</span>}
            <button className="mini" data-tip="Excluir keyframe" onClick={() => upd('Excluir keyframe', (c) => {
              const left = c.keyframes[ap.id]!.filter((x) => x.id !== k.id);
              if (left.length) c.keyframes[ap.id] = left; else { delete c.keyframes[ap.id]; c.transform[ap.id] = k.value; }
            })}><Icon name="close" size={11} /></button>
          </div>
        )))}
      </div>
    </Section>
  );
}

function TextSection({ clip, upd }: { clip: TextClip; upd: (l: string, fn: (c: Clip) => void, m?: string) => void }) {
  const s = clip.style;
  const st = (label: string, fn: (s: TextStyle) => void, m?: string) => upd(label, (c) => fn((c as TextClip).style), m);
  return (
    <Section title="Estilo do texto">
      <textarea
        className="textarea"
        data-testid="text-content"
        value={clip.text}
        rows={3}
        onChange={(e) => upd('Editar texto', (c) => { (c as TextClip).text = e.target.value; c.name = e.target.value.split('\n')[0].slice(0, 24) || 'Texto'; }, 'text' + clip.id)}
      />
      <div className="chips">
        {TEXT_STYLE_PRESETS.map((p) => <button key={p.id} className="chip" onClick={() => st('Estilo ' + p.label, (x) => Object.assign(x, p.style))}>{p.label}</button>)}
      </div>
      <Row label="Fonte"><Select value={s.font} options={FONTS.map((f) => ({ value: f, label: f }))} onChange={(v) => st('Fonte', (x) => { x.font = v; })} /></Row>
      <Row label="Tamanho"><NumberField value={s.size} min={8} max={600} unit="px" onChange={(v, k) => st('Tamanho', (x) => { x.size = v; }, k)} testId="text-size" /></Row>
      <Row label="Cor"><ColorField value={s.color} onChange={(v, k) => st('Cor', (x) => { x.color = v; }, k)} /></Row>
      <Row label="Estilo">
        <div className="seg">
          <button className={s.bold ? 'on' : ''} onClick={() => st('Negrito', (x) => { x.bold = !x.bold; })}><b>B</b></button>
          <button className={s.italic ? 'on' : ''} onClick={() => st('Itálico', (x) => { x.italic = !x.italic; })}><i>I</i></button>
          {(['left', 'center', 'right'] as const).map((a) => <button key={a} className={s.align === a ? 'on' : ''} onClick={() => st('Alinhamento', (x) => { x.align = a; })}>{a === 'left' ? 'Esq' : a === 'center' ? 'Centro' : 'Dir'}</button>)}
        </div>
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
      <Row label="Largura máx."><NumberField value={s.maxWidth} min={10} max={100} unit="%" onChange={(v, k) => st('Largura', (x) => { x.maxWidth = v; }, k)} /></Row>
      <Row label="Entrelinha"><NumberField value={s.lineHeight} min={0.6} max={3} step={0.05} precision={2} onChange={(v, k) => st('Entrelinha', (x) => { x.lineHeight = v; }, k)} /></Row>
    </Section>
  );
}

