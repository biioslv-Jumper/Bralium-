// Painéis laterais da Fase 3: Áudio (narração TTS, gravação, biblioteca de sons) e Legendas.
import React, { useEffect, useState } from 'react';
import { host } from '../host/host';
import { CAPTION_STYLES } from '../engine/captions';
import { AUDIO_ROLE_LABEL } from '../model/defaults';
import { sceneStarts, totalDuration } from '../model/project';
import type { AudioRole } from '../model/types';
import { addCaption, addMediaToTimeline, applyCaptionStyle, exportSrt, generateCaptions, generateVoice, startRecording, stopRecording } from '../store/media';
import { importFiles } from '../store/actions';
import { toast, useStore } from '../store/store';
import { NumberField, Row, Select } from './controls';
import { Icon } from './icons';

export function AudioPanel() {
  const project = useStore((s) => s.project);
  const [text, setText] = useState('Hoje vamos descobrir 5 fatos assustadores sobre o oceano.');
  const [voices, setVoices] = useState<{ engine: string | null; voices: { id: string; name: string; lang: string }[]; help?: string } | null>(null);
  const [voice, setVoice] = useState('');
  const [rate, setRate] = useState(100);
  const [pitch, setPitch] = useState(0);
  const [volume, setVolume] = useState(100);
  const [captions, setCaptions] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rec, setRec] = useState(false);
  const [role, setRole] = useState<AudioRole>('music');
  useEffect(() => {
    host.ttsVoices().then((v) => {
      setVoices(v);
      const pt = v.voices.find((x) => /pt/i.test(x.lang));
      setVoice((pt || v.voices[0])?.id || '');
    }).catch(() => setVoices({ engine: null, voices: [], help: 'Serviço de voz indisponível.' }));
  }, []);
  const audios = project.assets.filter((a) => a.kind === 'audio');
  return (
    <>
      <div className="panelhead"><span>Áudio e voz</span></div>
      <div className="pad">
        <h5 className="subhead" style={{ marginTop: 0 }}>Narração (texto para voz)</h5>
        <textarea className="textarea" rows={3} value={text} onChange={(e) => setText(e.target.value)} data-testid="tts-text" />
        {voices && !voices.engine && <p className="warn">{voices.help}</p>}
        {voices?.engine && <>
          <Row label="Voz"><Select value={voice} options={voices.voices.map((v) => ({ value: v.id, label: `${v.name}${v.lang ? ' · ' + v.lang : ''}` }))} onChange={setVoice} testId="tts-voice" /></Row>
          <Row label="Velocidade"><NumberField value={rate} min={50} max={200} unit="%" onChange={(v) => setRate(v)} /></Row>
          <Row label="Tom"><NumberField value={pitch} min={-50} max={50} unit="%" onChange={(v) => setPitch(v)} /></Row>
          <Row label="Volume"><NumberField value={volume} min={0} max={100} unit="%" onChange={(v) => setVolume(v)} /></Row>
          <label className="check"><input type="checkbox" checked={captions} onChange={(e) => setCaptions(e.target.checked)} /> criar legendas sincronizadas</label>
          <div className="btnrow" style={{ marginTop: 8 }}>
            <button className="btn primary small" disabled={busy || !text.trim()} data-testid="tts-generate"
              onClick={async () => { setBusy(true); await generateVoice({ text, voice, rate: rate / 100, pitch, volume, withCaptions: captions }); setBusy(false); }}>
              <Icon name="audio" size={13} /> {busy ? 'Gerando…' : 'Gerar narração'}
            </button>
          </div>
          <p className="hint">Mecanismo: {voices.engine === 'windows' ? 'vozes do Windows' : voices.engine === 'mac' ? 'vozes do macOS' : voices.engine}. Roda offline. Outros mecanismos (Piper, APIs) entram como providers.</p>
        </>}
        <h5 className="subhead">Gravar voz</h5>
        <button className={`btn small ${rec ? 'danger' : ''}`} data-testid="rec-toggle" onClick={async () => {
          if (!rec) { if (await startRecording()) setRec(true); }
          else { setRec(false); const id = await stopRecording(); if (id) toast('Gravação adicionada na faixa de voz', 'success'); }
        }}><Icon name="mic" size={13} /> {rec ? 'Parar e adicionar' : 'Gravar do microfone'}</button>
        <h5 className="subhead">Sons do projeto</h5>
        {!audios.length && <p className="muted small">Importe MP3, WAV, OGG, AAC ou M4A na aba Assets (ou arraste para a janela).</p>}
        {audios.length > 0 && <Row label="Adicionar em"><Select value={role} options={(Object.keys(AUDIO_ROLE_LABEL) as AudioRole[]).map((r) => ({ value: r, label: AUDIO_ROLE_LABEL[r] }))} onChange={setRole} /></Row>}
        {audios.map((a) => (
          <button key={a.id} className="openitem" style={{ width: '100%', marginBottom: 4 }} onClick={() => addMediaToTimeline(a.id, role)} data-testid="audio-item">
            <Icon name="audio" size={14} /><b>{a.name}</b><span className="muted small">{a.duration?.toFixed(1)}s</span>
          </button>
        ))}
      </div>
    </>
  );
}

export function CaptionsPanel() {
  const project = useStore((s) => s.project);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<string>('all');
  const [perCaption, setPerCaption] = useState(3);
  const [style, setStyle] = useState('shorts');
  const [busy, setBusy] = useState(false);
  const starts = sceneStarts(project);
  const audioClips = project.scenes.flatMap((s) => s.clips.filter((c) => c.type === 'audio' || c.type === 'video'));
  const captionIds = project.scenes.flatMap((s) => s.clips.filter((c) => c.type === 'subtitle').map((c) => c.id));
  const options = [
    { value: 'all', label: 'Vídeo inteiro (tempo dividido igualmente)' },
    ...project.scenes.map((s, i) => ({ value: 'scene:' + i, label: `Cena ${i + 1} (${starts[i].toFixed(1)}s–${(starts[i] + s.duration).toFixed(1)}s)` })),
    ...audioClips.filter((c) => c.type === 'audio').map((c) => ({ value: 'audio:' + c.id, label: `Sincronizar com: ${c.name}` })),
  ];
  async function run() {
    setBusy(true);
    let o: Parameters<typeof generateCaptions>[0] = { text, wordsPerCaption: perCaption, styleId: style, replace: true };
    if (mode.startsWith('audio:')) o = { ...o, audioClipId: mode.slice(6) };
    else if (mode.startsWith('scene:')) { const i = Number(mode.slice(6)); o = { ...o, start: starts[i], end: starts[i] + project.scenes[i].duration }; }
    else o = { ...o, start: 0, end: totalDuration(project) };
    await generateCaptions(o);
    setBusy(false);
  }
  return (
    <>
      <div className="panelhead"><span>Legendas</span></div>
      <div className="pad">
        <button className="btn small" onClick={() => addCaption()} data-testid="caption-add"><Icon name="plus" size={12} /> Legenda manual no cursor</button>
        <h5 className="subhead">Gerar a partir do roteiro</h5>
        <textarea className="textarea" rows={4} placeholder="Cole aqui o texto falado no vídeo…" value={text} onChange={(e) => setText(e.target.value)} data-testid="caption-script" />
        <Row label="Tempo"><Select value={mode} options={options} onChange={setMode} testId="caption-mode" /></Row>
        <Row label="Palavras"><NumberField value={perCaption} min={1} max={12} unit="por legenda" onChange={(v) => setPerCaption(v)} /></Row>
        <Row label="Estilo"><Select value={style} options={CAPTION_STYLES.map((c) => ({ value: c.id, label: c.label }))} onChange={setStyle} testId="caption-style" /></Row>
        <div className="btnrow"><button className="btn primary small" disabled={busy || !text.trim()} onClick={run} data-testid="caption-generate">{busy ? 'Analisando áudio…' : 'Gerar legendas'}</button></div>
        <p className="hint">Com "Sincronizar com", o FFmpeg detecta onde há fala (pulando silêncios) e as palavras são distribuídas nesses trechos. Reconhecimento automático de fala (texto a partir do áudio) entra com um provider de STT (Fase 8.1).</p>
        <h5 className="subhead">Arquivos SRT</h5>
        <div className="btnrow">
          <label className="btn small"><Icon name="upload" size={12} /> Importar SRT<input type="file" accept=".srt" hidden data-testid="srt-input" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) importFiles([f]); }} /></label>
          <button className="btn small" disabled={!captionIds.length} onClick={() => {
            const blob = new Blob([exportSrt(project)], { type: 'application/x-subrip' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (project.name || 'legendas') + '.srt'; a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          }} data-testid="srt-export"><Icon name="export" size={12} /> Exportar SRT</button>
        </div>
        {captionIds.length > 0 && <>
          <h5 className="subhead">Aplicar estilo a todas ({captionIds.length})</h5>
          <div className="chips">{CAPTION_STYLES.map((c) => <button key={c.id} className="chip" onClick={() => applyCaptionStyle(captionIds, c.id)}>{c.label}</button>)}</div>
        </>}
      </div>
    </>
  );
}
