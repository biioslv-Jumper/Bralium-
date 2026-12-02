// Barra de avaliação (👍/👎 + motivos) — é assim que o app aprende o seu gosto.
import React, { useState } from 'react';
import { FEEDBACK_TAGS } from '../learning/learning';
import { rateLast } from '../store/learn';
import { toast, useStore } from '../store/store';

export function FeedbackBar({ compact = false }: { compact?: boolean }) {
  const enabled = useStore((s) => (s.settings?.learning as { enabled?: boolean } | undefined)?.enabled !== false);
  const [state, setStateL] = useState<'idle' | 'down' | 'done'>('idle');
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [learned, setLearned] = useState<string[]>([]);
  if (!enabled) return null;
  if (state === 'done') return <div className="feedback done" data-testid="feedback-done">Obrigado! {learned.length ? <>Vou lembrar: <b>{learned.join(', ')}</b>.</> : 'Anotado para os próximos.'}</div>;
  const send = async (r: 1 | -1) => {
    const l = await rateLast(r, r === -1 ? tags : [], note.trim());
    setLearned(l); setStateL('done');
    if (l.length) toast('Aprendi: ' + l.join(', '), 'info', 6000);
  };
  return (
    <div className={`feedback ${compact ? 'compact' : ''}`} data-testid="feedback">
      {state === 'idle' && (
        <div className="fbrow">
          <span className="muted small">Gostou do resultado?</span>
          <button className="btn small" onClick={() => send(1)} data-testid="fb-up" aria-label="Gostei">👍</button>
          <button className="btn small" onClick={() => setStateL('down')} data-testid="fb-down" aria-label="Não gostei">👎</button>
        </div>
      )}
      {state === 'down' && (
        <>
          <div className="muted small">O que não ficou bom? (marque um ou mais)</div>
          <div className="chips fbtags">
            {FEEDBACK_TAGS.map((t) => (
              <button key={t.id} className={`chip ${tags.includes(t.id) ? 'on' : ''}`} data-testid={'fb-tag-' + t.id}
                onClick={() => setTags(tags.includes(t.id) ? tags.filter((x) => x !== t.id) : [...tags, t.id])}>{t.label}</button>
            ))}
          </div>
          <input className="text" placeholder="Outro motivo (opcional)" value={note} onChange={(e) => setNote(e.target.value)} data-testid="fb-note" />
          <div className="btnrow"><button className="btn primary small" onClick={() => send(-1)} data-testid="fb-send">Enviar</button><button className="btn small" onClick={() => setStateL('idle')}>Cancelar</button></div>
        </>
      )}
    </div>
  );
}
