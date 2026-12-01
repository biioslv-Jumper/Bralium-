// Seções do Inspector para vídeo, áudio e legendas (Fase 3).
import React from 'react';
import { isAnimated, keyAt, setPropAt, toggleKeyframe, valueAt } from '../animation/props';
import { CAPTION_ANIMS, CAPTION_STYLES, distributeWords } from '../engine/captions';
import { AUDIO_ROLE_LABEL, FONTS } from '../model/defaults';
import { findClip, round3 } from '../model/project';
import type { AudioClip, AudioRole, Clip, SubtitleClip, TextStyle, VideoClip } from '../model/types';
import { applyCaptionStyle, audioTrack } from '../store/media';
import { commit, setState, useStore } from '../store/store';
import { ColorField, NumberField, Row, Section, Select } from './controls';
import { Icon } from './icons';

type Upd = (label: string, fn: (c: Clip) => void, merge?: string) => void;

function VolumeRow({ clip, lt, inside }: { clip: VideoClip | AudioClip; lt: number; inside: boolean }) {
  const fps = useStore((s) => s.project.settings.fps);
  const animated = isAnimated(clip, 'volume');
  const onKey = !!keyAt(clip, 'volume', lt, fps);
  const mut = (label: string, fn: (c: Clip) => void, merge?: string) => commit(label, (p) => fn(findClip(p, clip.id)!.clip), { merge });
  return (
    <div className="proprow">
      <button className={`kfbtn ${animated ? 'animated' : ''} ${onKey ? 'onkey' : ''}`} disabled={!inside} data-tip="Keyframe de volume" data-testid="kf-volume"
        onClick={() => mut('Keyframe de volume', (c) => { toggleKeyframe(c, 'volume', lt, fps); })}>
        <Icon name={onKey ? 'diamondFill' : 'diamond'} size={12} />
      </button>
      <span className="proplabel">Volume</span>
      <NumberField value={valueAt(clip, 'volume', lt)} min={0} max={200} unit="%" testId="prop-volume" onChange={(v, k) => mut('Volume', (c) => setPropAt(c, 'volume', lt, v, fps), k)} />
    </div>
  );
}

export function VideoSection({ clip, upd, lt, inside }: { clip: VideoClip; upd: Upd; lt: number; inside: boolean }) {
  const asset = useStore((s) => s.project.assets.find((a) => a.id === clip.assetId));
  const v = (fn: (c: VideoClip) => void) => (c: Clip) => fn(c as VideoClip);
  return (
    <Section title="Vídeo">
      <Row label="Arquivo"><span className="muted small">{asset?.name} · {asset?.duration?.toFixed(2)}s{asset?.width ? ` · ${asset.width}×${asset.height}` : ''}</span></Row>
      <Row label="Início no arquivo"><NumberField value={clip.trimIn} min={0} max={Math.max(0, (asset?.duration || 0) - 0.1)} step={0.05} precision={2} unit="s" testId="video-trimin" onChange={(x, k) => upd('Início no arquivo', v((c) => { c.trimIn = round3(x); }), k)} /></Row>
      <Row label="Velocidade"><NumberField value={clip.speed} min={0.1} max={8} step={0.05} precision={2} unit="×" testId="video-speed" onChange={(x, k) => upd('Velocidade', v((c) => { c.speed = x; }), k)} /></Row>
      <Row label="Opções">
        <label className="check"><input type="checkbox" checked={clip.reverse} onChange={(e) => upd('Reverso', v((c) => { c.reverse = e.target.checked; }))} data-testid="video-reverse" /> reverso</label>
        <label className="check"><input type="checkbox" checked={clip.muted} onChange={(e) => upd('Mudo', v((c) => { c.muted = e.target.checked; }))} /> sem som</label>
      </Row>
      {!clip.muted && !clip.reverse && <VolumeRow clip={clip} lt={lt} inside={inside} />}
      <p className="hint">Velocidade muda o andamento e o tom do som. No modo reverso o som do vídeo não é usado.</p>
    </Section>
  );
}

export function AudioSection({ clip, upd, lt, inside }: { clip: AudioClip; upd: Upd; lt: number; inside: boolean }) {
  const project = useStore((s) => s.project);
  const asset = project.assets.find((a) => a.id === clip.assetId);
  const track = project.tracks.find((t) => t.id === clip.trackId);
  const a = (fn: (c: AudioClip) => void) => (c: Clip) => fn(c as AudioClip);
  return (
    <Section title="Áudio">
      <Row label="Arquivo"><span className="muted small">{asset?.name} · {asset?.duration?.toFixed(2)}s</span></Row>
      <VolumeRow clip={clip} lt={lt} inside={inside} />
      <Row label="Início no arquivo"><NumberField value={clip.trimIn} min={0} max={Math.max(0, (asset?.duration || 0) - 0.1)} step={0.05} precision={2} unit="s" testId="audio-trimin" onChange={(x, k) => upd('Início no arquivo', a((c) => { c.trimIn = round3(x); }), k)} /></Row>
      <Row label="Fade in"><NumberField value={clip.fadeIn} min={0} max={clip.duration} step={0.05} precision={2} unit="s" testId="audio-fadein" onChange={(x, k) => upd('Fade in', a((c) => { c.fadeIn = x; }), k)} /></Row>
      <Row label="Fade out"><NumberField value={clip.fadeOut} min={0} max={clip.duration} step={0.05} precision={2} unit="s" testId="audio-fadeout" onChange={(x, k) => upd('Fade out', a((c) => { c.fadeOut = x; }), k)} /></Row>
      <Row label="Faixa">
        <Select value={(track?.role || 'music') as AudioRole} options={(Object.keys(AUDIO_ROLE_LABEL) as AudioRole[]).map((r) => ({ value: r, label: AUDIO_ROLE_LABEL[r] }))}
          onChange={(r) => commit('Mover para faixa', (p) => { const c = findClip(p, clip.id)!.clip; c.trackId = audioTrack(p, r); })} />
        <label className="check"><input type="checkbox" checked={clip.muted} onChange={(e) => upd('Mudo', a((c) => { c.muted = e.target.checked; }))} data-testid="audio-mute" /> mudo</label>
      </Row>
      <div className="btnrow"><button className="btn small" onClick={() => setState({ panel: 'captions' })}><Icon name="captions" size={12} /> Gerar legendas sincronizadas</button></div>
    </Section>
  );
}

export function SubtitleSection({ clip, upd }: { clip: SubtitleClip; upd: Upd }) {
  const s = clip.style;
  const sc = (fn: (c: SubtitleClip) => void) => (c: Clip) => fn(c as SubtitleClip);
  const st = (label: string, fn: (s: TextStyle) => void, m?: string) => upd(label, sc((c) => fn(c.style)), m);
  const words = clip.words.length ? clip.words : distributeWords(clip.text, clip.duration);
  return (
    <>
      <Section title="Legenda">
        <textarea className="textarea" rows={2} value={clip.text} data-testid="caption-text"
          onChange={(e) => upd('Texto da legenda', sc((c) => { c.text = e.target.value; c.name = e.target.value.slice(0, 24) || 'Legenda'; c.words = distributeWords(e.target.value, c.duration); }), 'cap' + clip.id)} />
        <div className="chips">
          {CAPTION_STYLES.map((cs) => <button key={cs.id} className={`chip ${clip.captionStyle === cs.id ? 'on' : ''}`} onClick={() => applyCaptionStyle([clip.id], cs.id)} data-testid={'capstyle-' + cs.id}>{cs.label}</button>)}
        </div>
        <Row label="Animação"><Select value={clip.captionAnim} options={CAPTION_ANIMS.map((x) => ({ value: x.id, label: x.label }))} onChange={(v) => upd('Animação da legenda', sc((c) => { c.captionAnim = v; }))} testId="caption-anim" /></Row>
        <Row label="Destaque"><ColorField value={clip.highlightColor} onChange={(v, k) => upd('Cor de destaque', sc((c) => { c.highlightColor = v; }), k)} /></Row>
        <Row label="Fonte"><Select value={s.font} options={FONTS.map((f) => ({ value: f, label: f }))} onChange={(v) => st('Fonte', (x) => { x.font = v; })} /></Row>
        <Row label="Tamanho"><NumberField value={s.size} min={8} max={400} unit="px" onChange={(v, k) => st('Tamanho', (x) => { x.size = v; }, k)} testId="caption-size" /></Row>
        <Row label="Cor"><ColorField value={s.color} onChange={(v, k) => st('Cor', (x) => { x.color = v; }, k)} /></Row>
        <Row label="Contorno">
          <ColorField value={s.strokeColor} onChange={(v, k) => st('Cor do contorno', (x) => { x.strokeColor = v; }, k)} />
          <NumberField value={s.strokeWidth} min={0} max={60} unit="px" width={80} onChange={(v, k) => st('Contorno', (x) => { x.strokeWidth = v; }, k)} />
        </Row>
        <Row label="Sombra"><label className="check"><input type="checkbox" checked={s.shadow} onChange={(e) => st('Sombra', (x) => { x.shadow = e.target.checked; })} /> ativa</label></Row>
        <Row label="Fundo">
          <label className="check"><input type="checkbox" checked={!!s.boxColor} onChange={(e) => st('Fundo', (x) => { x.boxColor = e.target.checked ? 'rgba(0,0,0,0.6)' : null; })} /> caixa</label>
          {s.boxColor && /^#/.test(s.boxColor) && <ColorField value={s.boxColor} onChange={(v, k) => st('Cor do fundo', (x) => { x.boxColor = v; }, k)} />}
        </Row>
      </Section>
      <Section title="Tempo das palavras" right={<button className="btn small" onClick={() => upd('Redistribuir tempos', sc((c) => { c.words = distributeWords(c.text, c.duration); }))}>Redistribuir</button>}>
        <div className="wordlist" data-testid="caption-words">
          {words.map((w, i) => (
            <div className="worditem" key={i}>
              <span className="wtext">{w.text}</span>
              <NumberField value={w.start} min={0} max={clip.duration} step={0.05} precision={2} unit="s" onChange={(v, k) => upd('Tempo da palavra', sc((c) => { c.words = (c.words.length ? c.words : words).map((x, j) => (j === i ? { ...x, start: round3(v) } : x)); }), k)} />
              <NumberField value={w.end} min={0} max={clip.duration} step={0.05} precision={2} unit="s" onChange={(v, k) => upd('Tempo da palavra', sc((c) => { c.words = (c.words.length ? c.words : words).map((x, j) => (j === i ? { ...x, end: round3(v) } : x)); }), k)} />
            </div>
          ))}
        </div>
        <p className="hint">Tempos relativos ao início da legenda. Gerados pela detecção de fala ou distribuídos pelo tamanho das palavras; a arquitetura aceita tempos vindos de reconhecimento de fala (Fase 8.1).</p>
      </Section>
    </>
  );
}
