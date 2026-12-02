// AI DIRECTOR e CHAT DE EDIÇÃO.
import React, { useEffect, useRef, useState } from 'react';
import { CHAT_EXAMPLES } from '../ai/chat';
import { PROVIDERS } from '../ai/providers/registry';
import { activeProvider, clearChat, runDirector, sendChat } from '../store/ai';
import { doUndo } from '../store/actions';
import { getState, setState, useStore } from '../store/store';
import { revertTo } from '../store/polish';
import { Icon } from './icons';
import { FeedbackBar } from './Feedback';

const DIRECTOR_EXAMPLES = [
  'Crie um vídeo vertical de 20 segundos sobre um dragão vermelho voando sobre uma cidade. Comece mostrando o olho do dragão, faça um zoom para trás, revele o corpo inteiro, faça ele abrir as asas e voar sobre a cidade. Coloque fumaça, fogo e iluminação cinematográfica.',
  'Crie uma cena de um carro esportivo vermelho correndo à noite em uma cidade futurista.',
  'Vídeo de terror de 15 segundos sobre uma casa abandonada. Mostre a porta, aproxime devagar e termine com um susto com tremor.',
  'Short de 10 segundos sobre neve caindo na floresta à noite com estrelas e música.',
];

export function ProviderBadge() {
  const settings = useStore((s) => s.settings);
  const id = activeProvider('text') || 'local';
  const p = PROVIDERS.find((x) => x.id === id);
  void settings;
  return (
    <button className={`provbadge ${id === 'local' ? 'local' : 'llm'}`} onClick={() => setState({ modal: { kind: 'settings', tab: 'ai' } })} data-tip="Trocar provider em Configurações → IA" data-testid="provider-badge">
      <Icon name="sparkle" size={11} /> {p?.label || id}
    </button>
  );
}

export function DirectorPanel() {
  const project = useStore((s) => s.project);
  const busy = useStore((s) => s.aiBusy);
  const settings = useStore((s) => s.settings);
  const empty = project.scenes.length === 1 && project.scenes[0].clips.length === 0;
  const [prompt, setPrompt] = useState('');
  const [replace, setReplace] = useState(empty);
  const [genImages, setGenImages] = useState(false);
  const [last, setLast] = useState<{ reply: string; warnings: string[] } | null>(null);
  const imageProvider = settings?.ai?.active?.image;
  useEffect(() => { setReplace(empty); }, [empty]);
  return (
    <>
      <div className="panelhead"><span>AI Director</span><ProviderBadge /></div>
      <div className="pad">
        <textarea className="textarea" rows={6} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Descreva o vídeo: tema, duração, formato, o que acontece em cada momento, câmera, efeitos, música…" data-testid="director-prompt" />
        <div className="chips" style={{ margin: '6px 0' }}>
          {DIRECTOR_EXAMPLES.map((e, i) => <button key={i} className="chip" onClick={() => setPrompt(e)} title={e}>Exemplo {i + 1}</button>)}
        </div>
        <label className="check"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} data-testid="director-replace" /> substituir o projeto atual (senão, adiciona cenas)</label>
        <label className="check" title={imageProvider ? '' : 'Configure um provider de imagem em Configurações → IA'}>
          <input type="checkbox" checked={genImages && !!imageProvider} disabled={!imageProvider} onChange={(e) => setGenImages(e.target.checked)} /> gerar imagens que faltarem {imageProvider ? `(${imageProvider})` : '(sem provider de imagem)'}
        </label>
        <div className="btnrow" style={{ marginTop: 8 }}>
          <button className="btn primary" disabled={busy || !prompt.trim()} data-testid="director-run" onClick={async () => {
            const r = await runDirector(prompt, { replace, generateImages: genImages });
            if (r) setLast({ reply: r.plan.reply, warnings: r.warnings });
          }}><Icon name="sparkle" size={14} /> {busy ? 'Criando…' : 'Criar cenas'}</button>
          {last && <button className="btn small" onClick={() => { doUndo(); setLast(null); }}>Desfazer</button>}
        </div>
        {last && <div className="aireply" data-testid="director-reply">{last.reply}{last.warnings.length ? <div className="warn">{last.warnings.join(' · ')}</div> : null}</div>}
        {last && <FeedbackBar key={last.reply + project.aiHistory.length} />}
        <p className="hint">O Director cria cenas, câmera, textos, partículas, efeitos, transições e áudio usando os assets do projeto (imagens com o nome do elemento, ex.: "dragao.png", ou personagens cadastrados). Tudo fica editável e pode ser desfeito.</p>
        <h5 className="subhead">Histórico de IA do projeto</h5>
        <div className="aihist" data-testid="ai-history">
          {!project.aiHistory.length && <p className="muted small">Nenhuma ação de IA ainda.</p>}
          {[...project.aiHistory].reverse().slice(0, 30).map((h) => (
            <div key={h.id} className="aihitem"><b>{h.prompt.slice(0, 60)}</b><span className="muted small">{new Date(h.at).toLocaleTimeString()} · {h.provider} · {h.summary.slice(0, 120)}</span></div>
          ))}
        </div>
      </div>
    </>
  );
}

export function ChatView({ compact = false }: { compact?: boolean }) {
  const chat = useStore((s) => s.chat);
  const busy = useStore((s) => s.aiBusy);
  const [text, setText] = useState('');
  const listRef = useRef<HTMLDivElement>(null);
  const lastChanged = [...chat].reverse().find((m) => m.role === 'assistant' && m.changed)?.id;
  useEffect(() => { listRef.current?.scrollTo(0, listRef.current.scrollHeight); }, [chat.length]);
  const send = async () => { const t = text.trim(); if (!t || busy) return; setText(''); await sendChat(t); };
  return (
    <div className={`chatview ${compact ? 'compact' : ''}`} data-testid="chat">
      <div className="chatlist" ref={listRef}>
        {!chat.length && (
          <div className="chatempty">
            <p className="muted small">Peça alterações em português. O chat altera o projeto de verdade (e tudo pode ser desfeito).</p>
            <div className="chips">{CHAT_EXAMPLES.slice(0, compact ? 6 : 10).map((e) => <button key={e} className="chip" onClick={() => setText(e)}>{e}</button>)}</div>
          </div>
        )}
        {chat.map((m) => (
          <div key={m.id} className={`msg ${m.role}`} data-testid={'msg-' + m.role}>
            <div className="bubble">{m.text}</div>
            {m.role === 'assistant' && (
              <div className="msgmeta">
                {m.changed ? <span className="ok">✓ projeto alterado</span> : <span className="muted">sem alterações</span>}
                {m.provider && <span className="muted"> · {m.provider === 'local' ? 'interpretador local' : m.provider}</span>}
                {m.changed && m.depthBefore != null && <button className="linkbtn" data-testid="msg-revert" onClick={() => {
                  const later = getState().historyDepth - m.depthBefore! - 1;
                  const go = () => revertTo(m.depthBefore!);
                  if (later > 0) setState({ modal: { kind: 'confirm', title: 'Voltar até aqui', message: `Isso desfaz esta ação da IA e mais ${later} alteração(ões) feitas depois dela.`, confirmLabel: 'Voltar', onConfirm: go } });
                  else go();
                }}>voltar até aqui</button>}
                {m.warnings?.length ? <div className="warn">{m.warnings.join(' · ')}</div> : null}
                {m.changed && m.id === lastChanged && <FeedbackBar compact key={m.id} />}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="msg assistant"><div className="bubble typing">pensando…</div></div>}
      </div>
      <div className="chatinput">
        <input className="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="Ex.: deixa o texto maior" data-testid="chat-input"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } e.stopPropagation(); }} />
        <button className="btn primary small" disabled={busy || !text.trim()} onClick={send} data-testid="chat-send"><Icon name="right" size={13} /></button>
      </div>
    </div>
  );
}

export function ChatPanel() {
  return (
    <>
      <div className="panelhead"><span>Chat de edição</span><div className="headbtns"><ProviderBadge /><button className="mini" data-tip="Limpar conversa" onClick={clearChat}><Icon name="trash" size={12} /></button></div></div>
      <ChatView />
    </>
  );
}
