// Meet Flare — a chamada. Áudio, vídeo e tela passam pelo LiveKit (servidor de mídia SFU, com TURN):
// cada pessoa envia o vídeo uma vez só e funciona entre redes diferentes. Chat, mão levantada e reações
// vão pelo canal de dados da própria sala. Moderação (silenciar, remover, trancar, encerrar) pelo servidor.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cloud } from '../../cloud/cloud';
import { loadLiveKit, type LK } from '../lk';
import { canPickOutput, canShareScreen, getCamera, getMic, getScreen, isMobile, listDevices, MediaError, Quality, QUALITY } from '../media';
import { Avatar, Modal, Toasts } from './App';
import type { Me } from './App';
import { I } from './icons';
import { DeviceSettings, JoinChoice, setPrefs } from './Prejoin';
import { toast } from './store';

/* eslint-disable @typescript-eslint/no-explicit-any */
interface P { identity: string; name: string; self: boolean; owner: boolean; avatar: string | null; mic: boolean; cam: MediaStreamTrack | null; camTrack: any; screen: any; screenAudio: boolean; speaking: boolean; quality: string; hand: boolean; micSid: string | null; part: any }
interface Msg { id: string; from: string; name: string; text: string; at: number; to?: string; toName?: string }
type Layout = 'grade' | 'destaque';
const REACTIONS = ['👍', '👏', '❤️', '😂', '😮', '🎉'];
const dec = new TextDecoder(), enc = new TextEncoder();

function info(p: any, self: boolean, LKc: LK): P {
  let meta: { owner?: boolean; avatar?: string | null } = {};
  try { meta = JSON.parse(p.metadata || '{}'); } catch { /* sem metadados */ }
  const S = LKc.Track.Source;
  const cam = p.getTrackPublication(S.Camera), mic = p.getTrackPublication(S.Microphone), scr = p.getTrackPublication(S.ScreenShare), sca = p.getTrackPublication(S.ScreenShareAudio);
  return {
    identity: p.identity, name: p.name || p.identity, self, owner: !!meta.owner, avatar: meta.avatar || null,
    mic: !!mic && !mic.isMuted, cam: cam && !cam.isMuted && cam.track ? cam.track.mediaStreamTrack : null, camTrack: cam && !cam.isMuted ? cam.track : null,
    screen: scr && scr.track ? scr.track : null, screenAudio: !!sca, speaking: !!p.isSpeaking, quality: String(p.connectionQuality || 'unknown'),
    hand: p.attributes?.hand === '1', micSid: mic?.trackSid || null, part: p,
  };
}

export function Call({ cloud, roomId, me, choice, onLeave }: { cloud: Cloud; roomId: string; me: Me | null; choice: JoinChoice; onLeave: () => void }) {
  const [state, setState] = useState<'conectando' | 'ok' | 'reconectando' | 'erro' | 'fim'>('conectando');
  const [err, setErr] = useState('');
  const [tick, setTick] = useState(0);
  const bump = useCallback(() => setTick((t) => t + 1), []);
  const room = useRef<any>(null);
  const LKr = useRef<LK>(null);
  const [owner, setOwner] = useState(false);
  const [locked, setLocked] = useState(choice.room.locked);
  const [panel, setPanel] = useState<null | 'chat' | 'pessoas'>(null);
  const [layout, setLayout] = useState<Layout>('grade');
  const [pinned, setPinned] = useState<string | null>(null);
  const [hideNoVideo, setHideNoVideo] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [unread, setUnread] = useState(0);
  const [floating, setFloating] = useState<{ id: number; e: string; name: string }[]>([]);
  const [settings, setSettings] = useState(false);
  const [more, setMore] = useState(false);
  const [needAudio, setNeedAudio] = useState(false);
  const [quality, setQuality] = useState<Quality>(choice.quality);
  const [dev, setDev] = useState({ camId: choice.camId, micId: choice.micId, outId: choice.outId, quality: choice.quality });
  const [busy, setBusy] = useState(false);
  const [started] = useState(Date.now());
  const panelRef = useRef(panel); panelRef.current = panel;
  // áudio remoto: elementos fora do React (as faixas podem chegar antes da tela da chamada aparecer)
  const audioBox = useRef<HTMLDivElement>(null as unknown as HTMLDivElement);
  if (!audioBox.current) { const d = document.createElement('div'); d.hidden = true; d.dataset.testid = 'audio-box'; audioBox.current = d; }
  useEffect(() => { const d = audioBox.current; document.body.appendChild(d); return () => { d.remove(); }; }, []);

  // ---------- conectar ----------
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const [LKc, tk] = await Promise.all([
          loadLiveKit(),
          cloud.fn<{ token: string; url: string; owner: boolean; error?: string }>('livekit-token', { room: roomId, name: choice.name }),
        ]);
        if (dead) return;
        LKr.current = LKc; setOwner(!!tk.owner);
        const R = new LKc.Room({
          adaptiveStream: true, dynacast: true,
          videoCaptureDefaults: { resolution: { width: QUALITY[choice.quality].width, height: QUALITY[choice.quality].height, frameRate: QUALITY[choice.quality].fps } },
          audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          publishDefaults: { simulcast: true, videoCodec: 'vp8', dtx: true, red: true, screenShareEncoding: { maxBitrate: 2_500_000, maxFramerate: 15 } },
        });
        room.current = R;
        const E = LKc.RoomEvent;
        const ev = [E.ParticipantConnected, E.ParticipantDisconnected, E.TrackSubscribed, E.TrackUnsubscribed, E.TrackMuted, E.TrackUnmuted, E.LocalTrackPublished, E.LocalTrackUnpublished, E.ActiveSpeakersChanged, E.ConnectionQualityChanged, E.ParticipantAttributesChanged, E.ParticipantMetadataChanged, E.TrackPublished, E.TrackUnpublished];
        for (const e of ev) R.on(e, bump);
        R.on(E.ParticipantConnected, (p: any) => toast(`${p.name || 'Alguém'} entrou`, 'info', 2500));
        R.on(E.ParticipantDisconnected, (p: any) => toast(`${p.name || 'Alguém'} saiu`, 'info', 2500));
        R.on(E.TrackSubscribed, (track: any) => {
          if (track.kind === 'audio' && audioBox.current) { const el = track.attach(); el.dataset.testid = 'remote-audio'; audioBox.current.appendChild(el); }
        });
        R.on(E.TrackUnsubscribed, (track: any) => { if (track.kind === 'audio') track.detach().forEach((el: HTMLElement) => el.remove()); });
        R.on(E.Reconnecting, () => setState('reconectando'));
        R.on(E.SignalReconnecting, () => setState('reconectando'));
        R.on(E.Reconnected, () => { setState('ok'); toast('Conexão de volta.', 'ok', 2500); });
        R.on(E.AudioPlaybackStatusChanged, () => setNeedAudio(!R.canPlaybackAudio));
        R.on(E.Disconnected, (reason: any) => {
          const DR = LKc.DisconnectReason || {};
          setErr(reason === DR.ROOM_DELETED ? 'O organizador encerrou a reunião.' : reason === DR.PARTICIPANT_REMOVED ? 'Você foi removido da reunião.' : reason === DR.DUPLICATE_IDENTITY ? 'Você entrou nesta reunião em outra janela.' : '');
          setState('fim');
        });
        R.on(E.DataReceived, (payload: Uint8Array, p: any, _k: unknown, topic?: string) => {
          let d: any; try { d = JSON.parse(dec.decode(payload)); } catch { return; }
          if (topic === 'chat' && typeof d.text === 'string') {
            const m: Msg = { id: d.id || String(Math.random()), from: p?.identity || '?', name: p?.name || 'Alguém', text: d.text.slice(0, 2000), at: Date.now(), to: d.to };
            setMsgs((x) => [...x, m].slice(-300));
            if (panelRef.current !== 'chat') { setUnread((u) => u + 1); toast(`${m.name}${m.to ? ' (privado)' : ''}: ${m.text.slice(0, 80)}`, 'info', 3500); }
          }
          if (topic === 'react' && REACTIONS.includes(d.e)) showReaction(d.e, p?.name || '');
          if (topic === 'sys' && d.lock !== undefined) setLocked(!!d.lock);
        });
        await R.connect(tk.url, tk.token, { autoSubscribe: true });
        if (dead) { R.disconnect(); return; }
        setState('ok');
        setNeedAudio(!R.canPlaybackAudio);
        const S = LKc.Track.Source;
        // publica o que a pessoa escolheu na tela anterior (mesmos aparelhos e prévia)
        if (choice.micTrack) { await R.localParticipant.publishTrack(choice.micTrack, { source: S.Microphone }); if (!choice.mic) await R.localParticipant.setMicrophoneEnabled(false); }
        else if (choice.mic) await R.localParticipant.setMicrophoneEnabled(true).catch((e: Error) => toast(e.message, 'erro'));
        if (choice.cam && choice.camTrack) await R.localParticipant.publishTrack(choice.camTrack, { source: S.Camera, simulcast: true });
        bump();
      } catch (e) {
        if (dead) return;
        const m = (e as Error).message.replace(/^Supabase \d+: /, '');
        setErr(/Failed to fetch|NetworkError/.test(m) ? 'Sem conexão com o servidor. Verifique a internet.'
          : /cheia|full|max.*participant/i.test(m) ? 'A reunião está cheia (limite de participantes atingido).'
          : /signal connection|websocket|could not connect/i.test(m) ? 'Não foi possível conectar ao servidor de vídeo. Verifique a internet e tente de novo.' : m);
        setState('erro');
      }
    })();
    return () => { dead = true; room.current?.disconnect(); choice.camTrack?.stop(); choice.micTrack?.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showReaction = (e: string, name: string) => {
    const id = Math.random();
    setFloating((f) => [...f, { id, e, name }].slice(-12));
    setTimeout(() => setFloating((f) => f.filter((x) => x.id !== id)), 3200);
  };

  // ---------- participantes ----------
  const people: P[] = useMemo(() => {
    const R = room.current, LKc = LKr.current;
    if (!R || !LKc || state === 'conectando') return [];
    return [info(R.localParticipant, true, LKc), ...[...R.remoteParticipants.values()].map((p: any) => info(p, false, LKc))];
  }, [tick, state]); // eslint-disable-line react-hooks/exhaustive-deps
  const self = people.find((p) => p.self);
  const sharer = people.find((p) => p.screen);
  const local = room.current?.localParticipant;

  // ---------- ações ----------
  const S = () => LKr.current.Track.Source;
  const toggleMic = async () => {
    if (!local) return;
    if (!choice.room.settings.allowMic && !owner && !self?.mic) { toast('Esta sala não permite microfone.'); return; }
    try { await local.setMicrophoneEnabled(!self?.mic); bump(); } catch (e) { toast(new MediaError('other', (e as Error).message).message, 'erro'); }
  };
  const toggleCam = async () => {
    if (!local) return;
    if (!choice.room.settings.allowCam && !owner && !self?.cam) { toast('Esta sala não permite câmera.'); return; }
    const pub = local.getTrackPublication(S().Camera);
    try {
      if (self?.cam) { if (pub?.track) { await local.unpublishTrack(pub.track, true); } }
      else { const t = await getCamera(dev.camId, quality); await local.publishTrack(t, { source: S().Camera, simulcast: true }); }
      bump();
    } catch (e) { toast((e as Error).message, 'erro', 6000); }
  };
  const toggleScreen = async () => {
    if (!local) return;
    const pub = local.getTrackPublication(S().ScreenShare);
    if (pub) {
      for (const s of [S().ScreenShare, S().ScreenShareAudio]) { const p2 = local.getTrackPublication(s); if (p2?.track) await local.unpublishTrack(p2.track, true); }
      bump(); return;
    }
    if (!canShareScreen()) { toast(isMobile() ? (/Android/i.test(navigator.userAgent) ? 'O navegador do Android não compartilha a tela — use o app Meet Flare para Android.' : 'O iPhone não permite compartilhar a tela pelo navegador.') : 'Este navegador não permite compartilhar a tela.', 'info', 7000); return; }
    if (!choice.room.settings.allowScreen && !owner) { toast('O organizador não permitiu compartilhar a tela.'); return; }
    if (sharer && !sharer.self) toast(`Você vai assumir a apresentação de ${sharer.name}.`, 'info', 3000);
    try {
      const s = await getScreen();
      const v = s.getVideoTracks()[0], a = s.getAudioTracks()[0];
      await local.publishTrack(v, { source: S().ScreenShare, simulcast: false, videoEncoding: { maxBitrate: 2_500_000, maxFramerate: 15 } });
      if (a) await local.publishTrack(a, { source: S().ScreenShareAudio });
      v.addEventListener('ended', () => { for (const src of [S().ScreenShare, S().ScreenShareAudio]) { const p2 = local.getTrackPublication(src); if (p2?.track) local.unpublishTrack(p2.track, true); } bump(); });
      bump();
    } catch (e) { toast((e as Error).message, 'erro', 6000); }
  };
  const toggleHand = async () => { try { await local?.setAttributes({ hand: self?.hand ? '' : '1' }); bump(); } catch { toast('Não deu para levantar a mão.', 'erro'); } };
  const sendData = (topic: string, obj: unknown, reliable = true, to?: string[]) => local?.publishData(enc.encode(JSON.stringify(obj)), { reliable, topic, ...(to ? { destinationIdentities: to } : {}) });
  const react = (e: string) => { sendData('react', { e }, false); showReaction(e, 'Você'); };
  const sendChat = (text: string, to?: P) => {
    const t = text.trim().slice(0, 2000); if (!t) return;
    const m: Msg = { id: Math.random().toString(36).slice(2), from: self?.identity || '', name: 'Você', text: t, at: Date.now(), to: to?.identity, toName: to?.name };
    sendData('chat', { id: m.id, text: t, to: to?.identity }, true, to ? [to.identity] : undefined);
    setMsgs((x) => [...x, m]);
  };
  const moderate = async (action: string, extra: Record<string, unknown> = {}) => {
    setBusy(true);
    try { return await cloud.fn('livekit-token', { room: roomId, action, ...extra }); }
    catch (e) { toast((e as Error).message.replace(/^Supabase \d+: /, ''), 'erro'); return null; }
    finally { setBusy(false); }
  };
  const leave = () => { room.current?.disconnect(); onLeave(); };
  const endForAll = async () => { if (!confirm('Encerrar a reunião para todos?')) return; if (await moderate('end')) { room.current?.disconnect(); onLeave(); } };
  const toggleLock = async () => { const r = await moderate(locked ? 'unlock' : 'lock'); if (r) { setLocked(!locked); sendData('sys', { lock: !locked }); toast(!locked ? 'Reunião trancada: ninguém novo entra.' : 'Reunião destrancada.', 'ok'); } };
  const muteAll = async () => { const r = await moderate('mute_all', { except: self?.identity }) as { muted?: number } | null; if (r) toast(`Microfones silenciados: ${r.muted ?? 0}`, 'ok'); };
  const applyQuality = async (q: Quality) => {
    setQuality(q); setPrefs({ quality: q });
    const R = room.current, LKc = LKr.current; if (!R || !LKc) return;
    const vq = q === 'baixa' ? LKc.VideoQuality.LOW : q === 'media' ? LKc.VideoQuality.MEDIUM : LKc.VideoQuality.HIGH;
    for (const p of R.remoteParticipants.values()) for (const pub of p.trackPublications.values()) if (pub.kind === 'video' && pub.source !== LKc.Track.Source.ScreenShare) pub.setVideoQuality?.(vq);
    if (self?.cam) { const pub = local.getTrackPublication(S().Camera); try { const t = await getCamera(dev.camId, q); await pub?.track?.replaceTrack(t); } catch { /* mantém */ } }
  };

  // atalhos de teclado
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'm') toggleMic(); else if (key === 'v') toggleCam(); else if (key === 's') toggleScreen(); else if (key === 'h') toggleHand();
      else if (key === 'c') setPanel((p) => (p === 'chat' ? null : 'chat')); else if (key === 'p') setPanel((p) => (p === 'pessoas' ? null : 'pessoas'));
      else if (key === 'escape') { setPanel(null); setMore(false); }
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  useEffect(() => { if (panel === 'chat') setUnread(0); }, [panel, msgs.length]);

  // ---------- telas de estado ----------
  if (state === 'erro' || state === 'fim') return (
    <div className="center"><div className="card msg" data-testid="call-ended">
      <img src="/flame.png" alt="" width={64} height={64} className="msglogo" />
      <h2>{state === 'erro' ? 'Não foi possível entrar' : 'Você saiu da reunião'}</h2>
      <p className="muted">{err || (state === 'fim' ? `Duração: ${fmtDur(Date.now() - started)}` : '')}</p>
      <div className="prebtns"><button className="btn primary" onClick={onLeave}>Voltar ao início</button>{state === 'erro' && <button className="btn" onClick={() => location.reload()}>Tentar de novo</button>}</div>
    </div><Toasts /></div>
  );
  if (state === 'conectando') return <div className="center"><div className="connecting"><div className="spin" /><p className="muted">Entrando em “{choice.room.name}”…</p></div><Toasts /></div>;

  // ---------- montagem dos quadros ----------
  type T = { key: string; p: P; screen: boolean };
  let tiles: T[] = people.filter((p) => !hideNoVideo || p.cam || p.self).map((p) => ({ key: p.identity, p, screen: false }));
  const screenTile: T | null = sharer ? { key: sharer.identity + ':tela', p: sharer, screen: true } : null;
  let stage: T | null = null;
  if (screenTile && pinned !== '__grade') stage = screenTile;
  else if (pinned && pinned !== '__grade') stage = tiles.find((t) => t.key === pinned) || null;
  else if (layout === 'destaque' && people.length > 1) { const sp = people.find((p) => p.speaking && !p.self) || people.find((p) => !p.self); stage = tiles.find((t) => t.p.identity === sp?.identity) || null; }
  if (stage && !stage.screen) tiles = tiles.filter((t) => t.key !== stage!.key);
  const isOwner = owner;

  return (
    <div className={'call ' + (panel ? 'withp' : '')} data-testid="call">
      <header className="ctop">
        <img src="/flame.png" alt="" className="ctoplogo" width={28} height={28} />
        <div className="cname"><b>{choice.room.name}</b><span className="muted small">{people.length} {people.length === 1 ? 'pessoa' : 'pessoas'}{locked ? ' · 🔒 trancada' : ''} · <Clock since={started} /></span></div>
        {state === 'reconectando' && <span className="pill warn" data-testid="reconnecting">Reconectando…</span>}
        {sharer && <span className="pill" data-testid="sharing-label">{sharer.self ? 'Você está apresentando' : `${sharer.name} está apresentando`}</span>}
        <button className="ib" aria-label="Copiar link" title="Copiar link da reunião" onClick={() => navigator.clipboard.writeText(`${location.origin}/room/${roomId}`).then(() => toast('Link copiado!', 'ok'), () => {})}><I n="copy" s={18} /></button>
      </header>

      {needAudio && <button className="audiounlock" onClick={() => room.current?.startAudio().then(() => setNeedAudio(false))} data-testid="enable-audio"><I n="volume" /> Toque para ativar o som da reunião</button>}

      <main className={'stage ' + (stage ? 'has' : '')}>
        {stage && <div className="big"><Tile t={stage} onPin={() => setPinned(pinned === stage!.key ? '__grade' : stage!.key)} pinned /></div>}
        <div className={'grid n' + Math.min(tiles.length, 9) + (stage ? ' strip' : '')} data-testid="grid">
          {tiles.map((t) => <Tile key={t.key} t={t} onPin={() => setPinned(t.key)} pinned={false} />)}
        </div>
        <div className="reacts" aria-hidden="true">{floating.map((f) => <span key={f.id} className="fr" style={{ left: `${10 + (f.id * 80) % 70}%` }}>{f.e}<small>{f.name}</small></span>)}</div>
      </main>

      {panel && (
        <aside className="side" data-testid={'panel-' + panel}>
          <div className="shead"><h3>{panel === 'chat' ? 'Chat' : `Participantes (${people.length})`}</h3><button className="ib" onClick={() => setPanel(null)} aria-label="Fechar painel"><I n="close" /></button></div>
          {panel === 'chat' ? <Chat msgs={msgs} people={people} onSend={sendChat} /> : (
            <div className="plist">
              {isOwner && <div className="row2"><button className="btn small" onClick={muteAll} disabled={busy} data-testid="mute-all"><I n="micOff" s={16} /> Silenciar todos</button><button className="btn small" onClick={toggleLock} disabled={busy} data-testid="lock-room"><I n={locked ? 'unlock' : 'lock'} s={16} /> {locked ? 'Destrancar' : 'Trancar'}</button></div>}
              {people.map((p) => (
                <div key={p.identity} className="prow" data-testid="person">
                  <Avatar name={p.name} src={p.avatar} size={36} />
                  <div className="pinfo"><b>{p.name}{p.self ? ' (você)' : ''}</b><span className="muted small">{[p.owner && 'organizador', p.screen && 'apresentando', p.hand && '✋ mão levantada'].filter(Boolean).join(' · ')}</span></div>
                  <span className={'mi ' + (p.mic ? 'on' : '')}><I n={p.mic ? 'mic' : 'micOff'} s={16} /></span>
                  {isOwner && !p.self && (
                    <>
                      <button className="ib small" title="Silenciar" aria-label={`Silenciar ${p.name}`} disabled={!p.mic || busy} onClick={() => moderate('mute', { identity: p.identity, track: p.micSid })} data-testid="mute-person"><I n="micOff" s={16} /></button>
                      <button className="ib small danger" title="Remover" aria-label={`Remover ${p.name}`} disabled={busy} onClick={() => confirm(`Remover ${p.name} da reunião?`) && moderate('remove', { identity: p.identity })} data-testid="remove-person"><I n="kick" s={16} /></button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </aside>
      )}

      <nav className="bar" aria-label="Controles da reunião">
        <Btn icon={self?.mic ? 'mic' : 'micOff'} label={self?.mic ? 'Desligar microfone (M)' : 'Ligar microfone (M)'} on={!!self?.mic} off={!self?.mic} onClick={toggleMic} id="btn-mic" />
        <Btn icon={self?.cam ? 'cam' : 'camOff'} label={self?.cam ? 'Desligar câmera (V)' : 'Ligar câmera (V)'} on={!!self?.cam} off={!self?.cam} onClick={toggleCam} id="btn-cam" />
        <Btn icon="screen" label={sharer?.self ? 'Parar apresentação (S)' : 'Compartilhar tela (S)'} on={!!sharer?.self} onClick={toggleScreen} id="btn-screen" className={canShareScreen() ? '' : 'dim'} />
        <Btn icon="hand" label={self?.hand ? 'Baixar a mão (H)' : 'Levantar a mão (H)'} on={!!self?.hand} onClick={toggleHand} id="btn-hand" />
        <div className="reactw hide-xs"><Btn icon="smile" label="Reações" onClick={() => setMore(more ? false : true)} id="btn-react" />
          {more && <div className="reactpop" role="menu">{REACTIONS.map((e) => <button key={e} onClick={() => { react(e); setMore(false); }} aria-label={`Reagir ${e}`}>{e}</button>)}</div>}
        </div>
        <Btn icon="chat" label="Chat (C)" on={panel === 'chat'} onClick={() => setPanel(panel === 'chat' ? null : 'chat')} id="btn-chat" badge={unread} />
        <Btn icon="users" label="Participantes (P)" on={panel === 'pessoas'} onClick={() => setPanel(panel === 'pessoas' ? null : 'pessoas')} id="btn-people" badge={people.filter((p) => p.hand && !p.self).length} />
        <Btn icon="layout" label={layout === 'grade' ? 'Modo destaque' : 'Modo grade'} onClick={() => { setLayout(layout === 'grade' ? 'destaque' : 'grade'); setPinned(null); }} id="btn-layout" className="hide-sm" />
        <Btn icon="gear" label="Configurações" onClick={() => setSettings(true)} id="btn-settings" />
        <button className="cb leave" onClick={leave} aria-label="Sair da chamada" title="Sair" data-testid="btn-leave"><I n="phone" /></button>
        {isOwner && <button className="cb end hide-xs" onClick={endForAll} title="Encerrar para todos" data-testid="btn-end">Encerrar</button>}
      </nav>

      {settings && (
        <Modal title="Configurações" onClose={() => setSettings(false)} wide>
          <CallSettings dev={{ ...dev, quality }} hideNoVideo={hideNoVideo} setHideNoVideo={setHideNoVideo} onChange={async (p) => {
            const nd = { ...dev, ...p }; setDev(nd); setPrefs(p);
            if (p.quality) await applyQuality(p.quality);
            try {
              if (p.camId && self?.cam) { const t = await getCamera(p.camId, quality); await local.getTrackPublication(S().Camera)?.track?.replaceTrack(t); }
              if (p.micId) { const t = await getMic(p.micId); const pub = local.getTrackPublication(S().Microphone); if (pub?.track) await pub.track.replaceTrack(t); }
              if (p.outId) await room.current?.switchActiveDevice('audiooutput', p.outId);
            } catch (e) { toast((e as Error).message, 'erro'); }
          }} diag={() => diagnose(room.current, people)} />
          {isOwner && <div className="row2" style={{ marginTop: 12 }}><button className="btn danger" onClick={endForAll} data-testid="btn-end-2">Encerrar para todos</button></div>}
        </Modal>
      )}
      <Toasts />
    </div>
  );
}

function fmtDur(ms: number) { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h ? h + ':' : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`; }
function Clock({ since }: { since: number }) { const [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((x) => x + 1), 1000); return () => clearInterval(i); }, []); return <span data-testid="timer">{fmtDur(Date.now() - since)}</span>; }

function Video({ track, mirror, fit }: { track: any; mirror?: boolean; fit?: 'contain' }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => { const el = ref.current; if (!el || !track) return; track.attach(el); return () => { track.detach(el); }; }, [track]);
  return <video ref={ref} autoPlay playsInline muted className={(mirror ? 'mirror ' : '') + (fit === 'contain' ? 'contain' : '')} />;
}

function Tile({ t, onPin, pinned }: { t: { key: string; p: P; screen: boolean }; onPin: () => void; pinned: boolean }) {
  const { p } = t;
  const track = t.screen ? p.screen : p.camTrack;
  const q = p.quality === 'poor' || p.quality === 'lost' ? 'ruim' : p.quality === 'good' ? 'boa' : p.quality === 'excellent' ? 'ótima' : '';
  return (
    <div className={'tile ' + (p.speaking && !t.screen ? 'talk ' : '') + (t.screen ? 'scr' : '')} data-testid={t.screen ? 'tile-screen' : 'tile'} data-name={p.name}>
      {track ? <Video track={track} mirror={p.self && !t.screen} fit={t.screen ? 'contain' : undefined} /> : <div className="noc"><Avatar name={p.name} src={p.avatar} size={84} /></div>}
      <div className="tlab">
        {!t.screen && <span className={'mi ' + (p.mic ? 'on' : '')}><I n={p.mic ? 'mic' : 'micOff'} s={14} /></span>}
        <span className="tname">{t.screen ? `Tela de ${p.self ? 'você' : p.name}` : p.self ? `${p.name} (você)` : p.name}</span>
        {p.hand && !t.screen && <span className="hand" title="Mão levantada" data-testid="hand-up">✋</span>}
        {!p.self && q && <span className={'cq ' + q} title={`Conexão ${q}`} data-testid="conn-quality"><i /><i /><i /></span>}
      </div>
      <button className="pinb" onClick={onPin} aria-label={pinned ? 'Voltar para a grade' : 'Fixar em destaque'}><I n="pin" s={16} /></button>
    </div>
  );
}

function Btn({ icon, label, on, off, onClick, id, className, badge }: { icon: string; label: string; on?: boolean; off?: boolean; onClick: () => void; id: string; className?: string; badge?: number }) {
  return <button className={'cb ' + (on ? 'on ' : '') + (off ? 'off ' : '') + (className || '')} onClick={onClick} aria-label={label} title={label} aria-pressed={on} data-testid={id}><I n={icon} />{badge ? <span className="badge">{badge}</span> : null}</button>;
}

function Chat({ msgs, people, onSend }: { msgs: Msg[]; people: P[]; onSend: (t: string, to?: P) => void }) {
  const [t, setT] = useState(''); const [to, setTo] = useState('');
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length]);
  const others = people.filter((p) => !p.self);
  const link = (s: string) => s.split(/(https?:\/\/[^\s]+)/g).map((x, i) => (/^https?:\/\//.test(x) ? <a key={i} href={x} target="_blank" rel="noreferrer noopener">{x}</a> : x));
  return (
    <div className="chat">
      <div className="msgs" data-testid="chat-msgs">
        {!msgs.length && <p className="muted small center-t">As mensagens aparecem aqui. Só quem está na chamada vê.</p>}
        {msgs.map((m) => <div key={m.id} className={'m ' + (m.name === 'Você' ? 'mine' : '')}><b>{m.name}{m.to ? <span className="priv"> {m.name === 'Você' ? `→ ${m.toName} (privado)` : '(privado para você)'}</span> : null}</b> <span className="muted small">{new Date(m.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span><p>{link(m.text)}</p></div>)}
        <div ref={end} />
      </div>
      <form className="send" onSubmit={(e) => { e.preventDefault(); onSend(t, others.find((p) => p.identity === to)); setT(''); }}>
        <select className="in to" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Enviar para" data-testid="chat-to"><option value="">Todos</option>{others.map((p) => <option key={p.identity} value={p.identity}>{p.name}</option>)}</select>
        <div className="sendrow"><input className="in" value={t} onChange={(e) => setT(e.target.value)} placeholder="Mensagem" maxLength={2000} data-testid="chat-input" /><button className="ib acc" aria-label="Enviar" data-testid="chat-send" disabled={!t.trim()}><I n="send" s={18} /></button></div>
      </form>
    </div>
  );
}

function CallSettings({ dev, onChange, diag, hideNoVideo, setHideNoVideo }: { dev: { camId?: string; micId?: string; outId?: string; quality: Quality }; onChange: (p: Partial<{ camId: string; micId: string; outId: string; quality: Quality }>) => void; diag: () => Promise<unknown>; hideNoVideo: boolean; setHideNoVideo: (v: boolean) => void }) {
  const [lists, setLists] = useState<Awaited<ReturnType<typeof listDevices>>>({ cams: [], mics: [], outs: [] });
  const [msg, setMsg] = useState('');
  useEffect(() => { listDevices().then(setLists); }, []);
  return (
    <div className="form">
      <DeviceSettings {...lists} v={dev} set={onChange} />
      <label className="sw"><input type="checkbox" checked={hideNoVideo} onChange={(e) => setHideNoVideo(e.target.checked)} data-testid="hide-novideo" /><span>Esconder quem está sem câmera</span></label>
      {!canPickOutput() && <p className="muted small">Este navegador não permite escolher a saída de áudio.</p>}
      <p className="muted small">Redução de ruído, cancelamento de eco e ganho automático ficam sempre ligados. “Baixa” economiza dados.</p>
      <div><button type="button" className="btn" data-testid="btn-diag" onClick={async () => {
        const txt = JSON.stringify({ quando: new Date().toISOString(), navegador: navigator.userAgent, ...(await diag() as object) }, null, 1);
        try { await navigator.clipboard.writeText(txt); setMsg('Diagnóstico copiado. Cole no chat com o Claude.'); } catch { setMsg(txt); }
      }}>Copiar diagnóstico da transmissão</button>{msg && <pre className="muted small diag" data-testid="diag-out">{msg}</pre>}</div>
      <p className="muted small">Atalhos: M microfone · V câmera · S tela · H mão · C chat · P participantes · Esc fecha.</p>
    </div>
  );
}

async function diagnose(R: any, people: P[]) {
  if (!R) return {};
  const pubs = (p: any) => [...p.trackPublications.values()].map((t: any) => ({ fonte: t.source, tipo: t.kind, mudo: t.isMuted, recebendo: !!t.track, sid: t.trackSid, w: t.dimensions?.width, h: t.dimensions?.height }));
  return {
    sala: R.name, estado: R.state, servidor: R.serverInfo ? { regiao: R.serverInfo.region, versao: R.serverInfo.version } : null,
    eu: { nome: R.localParticipant.name, faixas: pubs(R.localParticipant) },
    outros: [...R.remoteParticipants.values()].map((p: any) => ({ nome: p.name, conexao: p.connectionQuality, faixas: pubs(p) })),
    pessoas: people.length,
  };
}
