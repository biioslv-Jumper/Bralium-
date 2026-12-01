// Inspector de personagem: pose/expressão, animações prontas e lip sync.
import React, { useState } from 'react';
import { CHARACTER_MOTIONS, characterImages } from '../characters/characters';
import type { ImageClip } from '../model/types';
import { characterMotion, lipSync, setClipImage } from '../store/studio';
import { useStore } from '../store/store';
import { Row, Section, Select } from './controls';

export function CharacterSection({ clip }: { clip: ImageClip }) {
  const project = useStore((s) => s.project);
  const ch = project.characters.find((c) => c.id === clip.characterId);
  const imgs = ch ? characterImages(ch) : [];
  const voices = project.scenes.flatMap((s) => s.clips.filter((c) => c.type === 'audio'));
  const [voice, setVoice] = useState('');
  const [open, setOpen] = useState(ch?.expressions[0]?.assetId || '');
  const [closed, setClosed] = useState(ch?.expressions[1]?.assetId || ch?.assetId || '');
  const [busy, setBusy] = useState(false);
  if (!ch) return null;
  const opts = imgs.map((x) => ({ value: x.assetId, label: `${x.group}: ${x.name}` }));
  return (
    <Section title={`Personagem · ${ch.name}`}>
      {ch.description && <p className="muted small" style={{ margin: 0 }}>{ch.description}</p>}
      <Row label="Pose/expr.">
        <Select value={clip.assetId} options={opts} onChange={(v) => setClipImage(clip.id, v)} testId="char-pose" />
      </Row>
      <div className="btnrow">
        <select className="select tiny" value="" onChange={(e) => e.target.value && setClipImage(clip.id, e.target.value, 'now')} data-testid="char-pose-now">
          <option value="">Trocar a partir do cursor…</option>
          {opts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {clip.swaps?.length ? <span className="muted small">{clip.swaps.length} troca(s) no tempo</span> : null}
      </div>
      <div className="muted small">Animações</div>
      <div className="chips">{CHARACTER_MOTIONS.map((m) => <button key={m.id} className="chip" onClick={() => characterMotion(clip.id, m.id)} data-testid={'motion-' + m.id}>{m.label}</button>)}</div>
      <div className="muted small" style={{ marginTop: 6 }}>Lip sync (boca acompanha a voz)</div>
      <Row label="Voz"><Select value={voice} options={[{ value: '', label: voices.length ? 'Escolha o áudio da fala' : 'Nenhum áudio na timeline' }, ...voices.map((c) => ({ value: c.id, label: c.name }))]} onChange={setVoice} testId="lip-voice" /></Row>
      <Row label="Boca aberta"><Select value={open} options={[{ value: '', label: '—' }, ...opts]} onChange={setOpen} testId="lip-open" /></Row>
      <Row label="Boca fechada"><Select value={closed} options={[{ value: '', label: '—' }, ...opts]} onChange={setClosed} testId="lip-closed" /></Row>
      <button className="btn small" disabled={!voice || !open || !closed || busy} data-testid="lip-run" onClick={async () => { setBusy(true); await lipSync(clip.id, voice, open, closed); setBusy(false); }}>{busy ? 'Analisando…' : 'Gerar lip sync'}</button>
      <p className="hint">Cadastre duas expressões (boca aberta e fechada). A troca acompanha o volume real da fala. Lip sync por fonemas e rig com ossos estão preparados na arquitetura (Fase 7.2).</p>
    </Section>
  );
}
