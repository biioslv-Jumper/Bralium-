// A chamada: participantes (grade automática / tela em destaque), barra de controles, chat, painel de
// participantes com controles do organizador, configurações de dispositivos e reconexão.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Cloud } from '../../cloud/cloud';
import { getRoom, iceServers, Room, updateRoom } from '../api';
import { canPickOutput, canShareScreen, isMobile, getCamera, getMic, getScreen, levelMeter, listDevices, MediaError, Quality } from '../media';
import { PresenceMeta, RealtimeRoom, ConnState } from '../realtime';
import { Mesh } from '../rtc';
import { Avatar, Me, Modal, roomLink, Toasts } from './App';
import { I } from './icons';
import { DeviceSettings, JoinChoice, Meter, setPrefs } from './Prejoin';
import { toast } from './store';

interface Person extends PresenceMeta { cid: string; userId: string | null; avatar: string | null; mic: boolean; cam: boolean; screen: boolean; camStreamId: string; screenStreamId: string; owner: boolean; audioOnly: boolean; joinedAt: number }
interface ChatMsg { id: string; from: string; name: string; text: string; at: number; system?: boolean }
type Panel = 'people' | 'chat' | null;

const uid = () => Math.random().toString(36).slice(2, 10);

export function Call({ cloud, roomId, me, choice, onLeave }: { cloud: Cloud; roomId: string; me: Me | null; choice: JoinChoice; onLeave: () => void }) {
  const [room, setRoom] = useState<Room>(choice.room);
  const selfId = useMemo(() => `${choice.clientId}-${uid().slice(0, 4)}`, [choice.clientId]);
  const [mic, setMic] = useState(choice.mic && !!choice.micTrack);
  const [cam, setCam] = useState(choice.cam && !!choice.camTrack);
  const [screen, setScreen] = useState(false);
  const [people, setPeople] = useState<Person[]>([]);
  const [, tick] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const [chat, setChat] = useState<ChatMsg[]>([]);
  const [unread, setUnread] = useState(0);
  const [conn, setConn] = useState<ConnState>('conectando');
  const [online, setOnline] = useState(navigator.onLine);
  const [settings, setSettings] = useState(false);
  const [dev, setDev] = useState({ camId: choice.camId, micId: choice.micId, outId: choice.outId, quality: choice.quality });
  const [speaking, setSpeaking] = useState<Set<string>>(new Set());
  const [pinned, setPinned] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const [volumes, setVolumes] = useState<Record<string, number>>({});
  const [ended, setEnded] = useState<string | null>(null);
  const isOwner = !!me && me.id === room.owner_id;

  const mesh = useRef<Mesh | null>(null);
  const rt = useRef<RealtimeRoom | null>(null);
  const peopleRef = useRef<Person[]>([]); peopleRef.current = people;
  const panelRef = useRef<Panel>(null); panelRef.current = panel;
  const roomRef = useRef(room); roomRef.current = room;
  const stateRef = useRef({ mic, cam, screen }); stateRef.current = { mic, cam, screen };
  const seen = useRef<Set<string> | null>(null);
  const gone = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const presentIds = useRef(new Set<string>());

  const addMsg = useCallback((m: ChatMsg) => { setChat((c) => [...c.slice(-300), m]); if (panelRef.current !== 'chat' && !m.system) setUnread((u) => u + 1); }, []);
  const sys = useCallback((text: string) => addMsg({ id: uid(), from: 'sys', name: '', text, at: Date.now(), system: true }), [addMsg]);

  const myMeta = useCallback((): Person => ({
    id: selfId, cid: choice.clientId, userId: me?.id || null, name: choice.name, avatar: choice.avatar, mic: stateRef.current.mic, cam: stateRef.current.cam, screen: stateRef.current.screen,
    camStreamId: mesh.current?.camStream.id || '', screenStreamId: mesh.current?.screenStream.id || '', owner: isOwner, audioOnly: choice.audioOnly, joinedAt: joinedAt.current,
  }), [selfId, choice, me, isOwner]);
  const joinedAt = useRef(Date.now());

  // ---------- conexão ----------
  useEffect(() => {
    let alive = true;
    (async () => {
      const ice = await iceServers(cloud);
      if (!alive) return;
      const m = new Mesh(selfId, (s) => rt.current?.send('signal', s), ice);
      m.quality = choice.quality;
      m.onChange = () => tick((x) => x + 1);
      mesh.current = m;
      if (choice.micTrack) { choice.micTrack.enabled = choice.mic; m.setAudio(choice.micTrack); watchEnd(choice.micTrack, 'mic'); }
      if (choice.camTrack && choice.cam) { m.setCam(choice.camTrack); watchEnd(choice.camTrack, 'cam'); }
      const r = new RealtimeRoom(cloud.url, cloud.key, roomId, () => cloud.session?.access_token || null);
      rt.current = r;
      r.onState = (s) => { setConn(s); if (s === 'conectado') r.track(myMeta()); };
      r.onJoinError = (why) => toast('O servidor recusou a entrada na sala: ' + why, 'erro', 8000);
      r.onBroadcast = (ev, p) => {
        if (ev === 'signal') m.onSignal(p);
        else if (ev === 'chat' && p && typeof p.text === 'string') addMsg({ id: String(p.id), from: String(p.from), name: String(p.name).slice(0, 40), text: p.text.slice(0, 2000), at: Number(p.at) || Date.now() });
        else if (ev === 'admin') onAdmin(p);
      };
      r.onPresence = (list) => {
        const ps = (list as Person[]).filter((x) => x && typeof x.id === 'string');
        // capacidade: quem entrou por último sai se passar do limite
        const max = roomRef.current.settings.maxParticipants || 50;
        if (ps.length > max) {
          const order = [...ps].sort((a, b) => a.joinedAt - b.joinedAt);
          if (order.findIndex((x) => x.id === selfId) >= max) { setEnded('A sala está cheia (limite de ' + max + ' pessoas).'); return; }
        }
        const others = ps.filter((x) => x.id !== selfId);
        const known = new Set(m.peers.keys()); // quem já estava conectado (reconexão da sinalização não é "entrada")
        for (const o of others) { m.ensurePeer(o.id, { cam: o.camStreamId, screen: o.screenStreamId }); gone.current.delete(o.id); }
        // Ausência na presença pode ser só a sinalização reconectando: espera 8 s antes de derrubar a conexão.
        for (const id of [...m.peers.keys()]) {
          if (others.some((o) => o.id === id) || gone.current.has(id)) continue;
          const last = peopleRef.current.find((x) => x.id === id);
          gone.current.set(id, setTimeout(() => {
            gone.current.delete(id);
            if (presentIds.current.has(id)) return;
            m.removePeer(id);
            if (last) sys(`${last.name} saiu da chamada`);
            setPeople((cur) => cur.filter((x) => x.id !== id));
          }, 8000));
        }
        const ids = new Set(others.map((o) => o.id));
        presentIds.current = ids;
        if (seen.current) for (const o of others) if (!seen.current.has(o.id) && !known.has(o.id)) sys(`${o.name} entrou na chamada`);
        seen.current = new Set([...ids, ...gone.current.keys()]);
        // mantém na tela quem está "sumido" por instantes (sem piscar a grade)
        const keep = peopleRef.current.filter((x) => x.id !== selfId && !ids.has(x.id) && gone.current.has(x.id));
        setPeople([...ps, ...keep]);
      };
      r.connect();
      (window as unknown as { meetDebug: unknown }).meetDebug = { mesh: m, rt: r, people: () => peopleRef.current, selfId };
    })();
    return () => { alive = false; rt.current?.close(); mesh.current?.close(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // publica mudanças de estado
  useEffect(() => { rt.current?.track(myMeta()); }, [mic, cam, screen, myMeta]);

  // rede caiu / mudou
  useEffect(() => {
    const on = () => { setOnline(true); rt.current?.reconnect(); mesh.current?.restartAll(); toast('Conexão de volta.', 'ok'); };
    const off = () => { setOnline(false); };
    const change = () => mesh.current?.restartAll();
    addEventListener('online', on); addEventListener('offline', off);
    const nc = (navigator as Navigator & { connection?: EventTarget }).connection;
    nc?.addEventListener('change', change);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); nc?.removeEventListener('change', change); };
  }, []);

  function watchEnd(t: MediaStreamTrack, kind: 'mic' | 'cam') {
    t.addEventListener('ended', () => {
      if (kind === 'mic' && stateRef.current.mic) { toast('Seu microfone foi desconectado.', 'erro'); setMic(false); mesh.current?.setAudio(null); }
      if (kind === 'cam' && stateRef.current.cam) { toast('Sua câmera foi desconectada.', 'erro'); setCam(false); mesh.current?.setCam(null); }
    });
  }

  // ---------- comandos do organizador ----------
  async function onAdmin(p: { action: string; target?: string; by: string; value?: unknown }) {
    const by = peopleRef.current.find((x) => x.id === p.by);
    if (!by || !by.owner || by.userId !== roomRef.current.owner_id) return; // só o organizador da sala
    if (p.action === 'mute' && p.target === selfId && stateRef.current.mic) { toggleMic(false); toast(`${by.name} silenciou seu microfone.`); }
    if (p.action === 'stopScreen' && p.target === selfId && stateRef.current.screen) { stopScreen(); toast(`${by.name} parou o seu compartilhamento de tela.`); }
    if (p.action === 'settings' || p.action === 'lock') getRoom(cloud, roomId).then((r) => { if (r) { setRoom(r); if (!r.settings.allowScreen && stateRef.current.screen && !isOwner) { stopScreen(); toast('O organizador desativou o compartilhamento de tela.'); } } });
    if (p.action === 'kick' || p.action === 'end') {
      // confirma no servidor antes de obedecer (evita comando falso)
      const r = await getRoom(cloud, roomId);
      if (p.action === 'end' && r?.ended) setEnded('O organizador encerrou a reunião.');
      if (p.action === 'kick' && p.target === selfId && r && (r.blocked.includes(choice.clientId) || (me && r.blocked.includes(me.id)))) setEnded('Você foi removido da reunião pelo organizador.');
    }
  }
  const admin = (action: string, target?: string, value?: unknown) => rt.current?.send('admin', { action, target, by: selfId, value });
  const kick = async (p: Person) => {
    try {
      const blocked = [...new Set([...(room.blocked || []), p.cid, ...(p.userId ? [p.userId] : [])])];
      await updateRoom(cloud, room.id, { blocked }); setRoom({ ...room, blocked });
      admin('kick', p.id); toast(`${p.name} foi removido.`);
    } catch (e) { toast('Não consegui remover: ' + (e as Error).message, 'erro'); }
  };
  const setLock = async (locked: boolean) => { await updateRoom(cloud, room.id, { locked }); setRoom({ ...room, locked }); admin('lock', undefined, locked); toast(locked ? 'Sala trancada: ninguém novo entra.' : 'Sala liberada.'); };
  const setAllowScreen = async (v: boolean) => { const settings = { ...room.settings, allowScreen: v }; await updateRoom(cloud, room.id, { settings }); setRoom({ ...room, settings }); admin('settings'); };
  const endAll = async () => { await updateRoom(cloud, room.id, { ended: true }); admin('end'); setEnded('Você encerrou a reunião para todos.'); };

  // ---------- controles ----------
  const toggleMic = async (on = !mic) => {
    if (on && !room.settings.allowMic && !isOwner) { toast('Esta sala não permite microfone.'); return; }
    const m = mesh.current!;
    if (on && !m.localTracks.audio) {
      try { const t = await getMic(dev.micId); m.setAudio(t); watchEnd(t, 'mic'); } catch (e) { toast((e as MediaError).message, 'erro', 7000); return; }
    }
    if (m.localTracks.audio) m.localTracks.audio.enabled = on;
    setMic(on);
  };
  const toggleCam = async (on = !cam) => {
    if (on && !room.settings.allowCam && !isOwner) { toast('Esta sala não permite câmera.'); return; }
    const m = mesh.current!;
    if (on) { try { const t = await getCamera(dev.camId, dev.quality); m.setCam(t); watchEnd(t, 'cam'); setCam(true); } catch (e) { toast((e as MediaError).message, 'erro', 7000); } }
    else { m.setCam(null); setCam(false); }
  };
  const switchCam = async () => {
    const { cams } = await listDevices();
    if (cams.length < 2) { toast('Só há uma câmera neste aparelho.'); return; }
    const i = cams.findIndex((c) => c.id === (mesh.current?.localTracks.cam?.getSettings().deviceId || dev.camId));
    const next = cams[(i + 1) % cams.length];
    setDev((d) => ({ ...d, camId: next.id })); setPrefs({ camId: next.id });
    if (cam) { try { mesh.current!.setCam(await getCamera(next.id, dev.quality)); } catch (e) { toast((e as MediaError).message, 'erro'); } }
  };
  const stopScreen = () => { mesh.current?.setScreen(null); setScreen(false); };
  const toggleScreen = async () => {
    if (screen) { stopScreen(); return; }
    if (!room.settings.allowScreen && !isOwner) { toast('O organizador não permitiu compartilhar a tela.'); return; }
    if (peopleRef.current.some((p) => p.screen && p.id !== selfId)) toast('Outra pessoa já está compartilhando; as duas telas vão aparecer.');
    try {
      const s = await getScreen();
      s.getVideoTracks()[0].addEventListener('ended', stopScreen);
      mesh.current!.setScreen(s); setScreen(true);
    } catch (e) { if ((e as MediaError).kind !== 'blocked') toast((e as MediaError).message, 'erro'); }
  };
  const toggleFull = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => toast('Tela cheia não disponível aqui.')); };
  useEffect(() => { const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f); return () => document.removeEventListener('fullscreenchange', f); }, []);
  const leave = () => { rt.current?.close(); mesh.current?.close(); onLeave(); };
  useEffect(() => { if (ended) { rt.current?.close(); mesh.current?.close(); } }, [ended]);

  // atalhos
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === 'm') toggleMic(); else if (key === 'v') toggleCam(); else if (key === 's' && canShareScreen()) toggleScreen();
      else if (key === 'c') openPanel('chat'); else if (key === 'p') openPanel('people'); else if (key === 'f') toggleFull();
      else if (key === 'escape') setPanel(null); else return;
      e.preventDefault();
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  const openPanel = (p: Panel) => { setPanel((cur) => (cur === p ? null : p)); if (p === 'chat') setUnread(0); };

  // ---------- quem está falando ----------
  // Avisa quando a ligação direta com alguém não sai (rede/operadora bloqueando — precisa do servidor de retransmissão TURN)
  const warned = useRef(new Set<string>());
  useEffect(() => {
    const iv = setInterval(() => {
      const mm = mesh.current; if (!mm) return;
      for (const [id, pr] of mm.peers) {
        const since = (pr as unknown as { _since?: number })._since ??= Date.now();
        if (pr.state === 'connected') { (pr as unknown as { _since?: number })._since = Date.now(); warned.current.delete(id); continue; }
        if (Date.now() - since > 15000 && !warned.current.has(id)) {
          warned.current.add(id);
          const who = peopleRef.current.find((x) => x.id === id)?.name || 'um participante';
          const turn = mm.iceServers.some((s) => JSON.stringify(s.urls).includes('turn'));
          toast(`Não consegui ligar com ${who}: a rede (wi-fi ou operadora) está bloqueando a conexão direta${turn ? '. Tentando de novo…' : ', e falta configurar o servidor de retransmissão (TURN). Sem ele, voz, vídeo e tela não passam.'}`, 'erro', 15000);
        }
      }
    }, 3000);
    return () => clearInterval(iv);
  }, []);
  const meters = useRef(new Map<string, ReturnType<typeof levelMeter>>());
  useEffect(() => {
    const iv = setInterval(() => {
      const m = mesh.current; if (!m) return;
      const want = new Map<string, MediaStream>();
      if (m.localTracks.audio) want.set(selfId, new MediaStream([m.localTracks.audio]));
      for (const p of m.peers.values()) if (p.audio?.getAudioTracks().length) want.set(p.id, p.audio);
      for (const [id, mt] of meters.current) if (!want.has(id)) { mt.stop(); meters.current.delete(id); }
      for (const [id, s] of want) if (!meters.current.has(id)) { try { meters.current.set(id, levelMeter(s)); } catch { /* sem áudio */ } }
      const sp = new Set<string>();
      for (const [id, mt] of meters.current) {
        const muted = id === selfId ? !stateRef.current.mic : !peopleRef.current.find((x) => x.id === id)?.mic;
        if (!muted && mt.level() > 0.07) sp.add(id);
      }
      setSpeaking((old) => (old.size === sp.size && [...sp].every((x) => old.has(x)) ? old : sp));
    }, 200);
    return () => { clearInterval(iv); for (const mt of meters.current.values()) mt.stop(); meters.current.clear(); };
  }, [selfId]);

  if (ended) return <div className="center"><div className="card msg" data-testid="call-ended"><h2>Você saiu da reunião</h2><p className="muted">{ended}</p><button className="btn primary" onClick={onLeave}>Voltar ao início</button></div></div>;

  // ---------- montagem dos quadros ----------
  const m = mesh.current;
  const meP = people.find((p) => p.id === selfId) || myMeta();
  const others = people.filter((p) => p.id !== selfId);
  type Tile = { key: string; person: Person; stream: MediaStream | null; kind: 'cam' | 'screen'; self: boolean };
  const tiles: Tile[] = [];
  if (screen && m) tiles.push({ key: selfId + ':screen', person: meP, stream: m.screenStream, kind: 'screen', self: true });
  for (const p of others) { const pr = m?.peers.get(p.id); if (p.screen && pr?.screen) tiles.push({ key: p.id + ':screen', person: p, stream: pr.screen, kind: 'screen', self: false }); }
  tiles.push({ key: selfId, person: meP, stream: cam && m ? m.camStream : null, kind: 'cam', self: true });
  for (const p of others) { const pr = m?.peers.get(p.id); tiles.push({ key: p.id, person: p, stream: p.cam ? pr?.cam || null : null, kind: 'cam', self: false }); }
  const stageKey = pinned && tiles.some((t) => t.key === pinned) ? pinned : tiles.find((t) => t.kind === 'screen')?.key || null;
  const stage = stageKey ? tiles.find((t) => t.key === stageKey)! : null;
  const rest = stage ? tiles.filter((t) => t !== stage) : tiles;
  const sharer = tiles.find((t) => t.kind === 'screen');

  return (
    <div className={'call ' + (panel ? 'withpanel' : '')} data-testid="call">
      <header className="ctop">
        <div className="cname"><b>{room.name}</b><span className="muted small">{people.length || 1} {people.length === 1 ? 'pessoa' : 'pessoas'}{room.locked ? ' · 🔒 trancada' : ''}</span></div>
        {sharer && <span className="sharing" data-testid="sharing-label"><I n="screen" s={16} /> {sharer.self ? 'Você está compartilhando a tela' : `${sharer.person.name} está compartilhando a tela`}{sharer.self && <button className="link" onClick={stopScreen}>Parar</button>}</span>}
        <button className="ib" onClick={() => navigator.clipboard.writeText(roomLink(room.id)).then(() => toast('Link do convite copiado!', 'ok'))} aria-label="Copiar link do convite" title="Copiar convite"><I n="copy" s={18} /></button>
      </header>
      {(!online || conn === 'reconectando') && <div className="banner" role="alert" data-testid="reconnecting">{!online ? 'Sem internet. Esperando a conexão voltar…' : 'Reconectando…'}</div>}
      <main className={'stage ' + (stage ? 'spot' : 'grid')} data-count={rest.length}>
        {stage && <div className="big"><TileView t={stage} speaking={speaking.has(stage.person.id) && stage.kind === 'cam'} slow={!!m?.peers.get(stage.person.id)?.slow} conn={m?.peers.get(stage.person.id)?.state} pinned onPin={() => setPinned(pinned === stage.key ? '__none' : stage.key)} /></div>}
        <div className={stage ? 'strip' : 'tiles'} style={stage ? undefined : gridStyle(rest.length)}>
          {rest.map((t) => <TileView key={t.key} t={t} speaking={speaking.has(t.person.id) && t.kind === 'cam'} slow={!!m?.peers.get(t.person.id)?.slow} conn={m?.peers.get(t.person.id)?.state} pinned={false} onPin={() => setPinned(t.key)} />)}
        </div>
      </main>
      {others.map((p) => { const s = m?.peers.get(p.id)?.audio; return s ? <AudioOut key={p.id} stream={s} volume={volumes[p.id] ?? 1} sink={dev.outId} /> : null; })}
      {m && others.map((p) => { const pr = m.peers.get(p.id); const sa = pr?.screen?.getAudioTracks().length ? pr.screen : null; return sa ? <AudioOut key={p.id + 's'} stream={sa} volume={volumes[p.id] ?? 1} sink={dev.outId} /> : null; })}

      {panel && (
        <aside className="panel" aria-label={panel === 'chat' ? 'Chat' : 'Participantes'}>
          <div className="phead"><h2>{panel === 'chat' ? 'Chat' : `Participantes (${people.length})`}</h2><button className="ib" onClick={() => setPanel(null)} aria-label="Fechar painel"><I n="close" /></button></div>
          {panel === 'chat' ? <ChatPanel msgs={chat} selfId={selfId} onSend={(text) => { const msg = { id: uid(), from: selfId, name: choice.name, text, at: Date.now() }; rt.current?.send('chat', msg); addMsg(msg); }} />
            : <PeoplePanel people={people} selfId={selfId} speaking={speaking} isOwner={isOwner} volumes={volumes} setVolume={(id, v) => setVolumes({ ...volumes, [id]: v })}
              onMute={(p) => admin('mute', p.id)} onKick={kick} onStopScreen={(p) => admin('stopScreen', p.id)} room={room} onLock={setLock} onAllowScreen={setAllowScreen} onEnd={endAll} />}
        </aside>
      )}

      <nav className="bar" aria-label="Controles da chamada">
        <Btn on={mic} icon={mic ? 'mic' : 'micOff'} label={mic ? 'Desligar microfone (M)' : 'Ligar microfone (M)'} onClick={() => toggleMic()} id="btn-mic" danger={!mic} />
        {!choice.audioOnly || cam ? <Btn on={cam} icon={cam ? 'cam' : 'camOff'} label={cam ? 'Desligar câmera (V)' : 'Ligar câmera (V)'} onClick={() => toggleCam()} id="btn-cam" danger={!cam} />
          : <Btn on={false} icon="camOff" label="Ligar câmera (V)" onClick={() => toggleCam(true)} id="btn-cam" danger />}
        {cam && <Btn icon="switch" label="Trocar câmera" onClick={switchCam} id="btn-switch" className="hide-lg" />}
        {canShareScreen() ? <Btn on={screen} icon={screen ? 'screenOff' : 'screen'} label={screen ? 'Parar de compartilhar (S)' : 'Compartilhar tela (S)'} onClick={toggleScreen} id="btn-screen" accent={screen} />
          : <Btn on={false} icon="screen" label="Compartilhar tela (indisponível neste aparelho)" onClick={() => toast(isMobile() ? (/Android/i.test(navigator.userAgent) ? 'O navegador do Android não compartilha a tela — use o app Rafa Meet para Android (link na tela inicial do Meet). ' : 'O iPhone não deixa compartilhar a tela pelo navegador. ') + 'Aqui você continua vendo a tela dos outros.' : 'Este navegador não permite compartilhar a tela. Use Chrome, Edge, Firefox ou Safari no computador.', 'info', 8000)} id="btn-screen" className="dim" />}
        <Btn icon="users" label="Participantes (P)" onClick={() => openPanel('people')} id="btn-people" accent={panel === 'people'} badge={people.length || undefined} />
        <Btn icon="chat" label="Chat (C)" onClick={() => openPanel('chat')} id="btn-chat" accent={panel === 'chat'} badge={unread || undefined} dot />
        <Btn icon="gear" label="Configurações" onClick={() => setSettings(true)} id="btn-settings" className="hide-sm" />
        <Btn icon={full ? 'fullOff' : 'full'} label="Tela cheia (F)" onClick={toggleFull} id="btn-full" className="hide-sm" />
        <button className="cb leave" onClick={leave} aria-label="Sair da chamada" data-testid="btn-leave"><I n="phone" /></button>
      </nav>

      {settings && (
        <Modal title="Configurações" onClose={() => setSettings(false)} wide>
          <CallSettings dev={dev} onChange={async (p) => {
            const nd = { ...dev, ...p }; setDev(nd); setPrefs(p);
            const mm = mesh.current!;
            if (p.camId && cam) { try { mm.setCam(await getCamera(p.camId, nd.quality)); } catch (e) { toast((e as MediaError).message, 'erro'); } }
            if (p.micId) { try { const t = await getMic(p.micId); t.enabled = mic; mm.setAudio(t); watchEnd(t, 'mic'); } catch (e) { toast((e as MediaError).message, 'erro'); } }
            if (p.quality) { mm.quality = p.quality; mm.applyBitrates(); if (cam) { try { mm.setCam(await getCamera(nd.camId, p.quality)); } catch { /* mantém */ } } }
          }} micTrack={m?.localTracks.audio || null} diag={() => mesh.current?.diagnose()} />
        </Modal>
      )}
      <Toasts />
    </div>
  );
}

function gridStyle(n: number): React.CSSProperties {
  const portrait = matchMedia('(max-aspect-ratio: 3/4)').matches;
  const cols = portrait ? (n <= 2 ? 1 : 2) : n <= 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  // largura máxima para as linhas caberem na altura da tela (quadros 16:9 sem cortar)
  return { gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, ['--rows-k' as string]: String(cols / rows) } as React.CSSProperties;
}

function Btn({ icon, label, onClick, id, on = true, danger, accent, badge, dot, className = '' }: { icon: string; label: string; onClick: () => void; id: string; on?: boolean; danger?: boolean; accent?: boolean; badge?: number; dot?: boolean; className?: string }) {
  return (
    <button className={`cb ${danger ? 'off' : ''} ${accent ? 'acc' : ''} ${className}`} onClick={onClick} aria-label={label} title={label} aria-pressed={on} data-testid={id}>
      <I n={icon} />{badge ? <span className={'bdg ' + (dot ? 'hot' : '')}>{badge > 99 ? '99+' : badge}</span> : null}
    </button>
  );
}

/** O quadro atual do vídeo está vazio ou todo preto? */
function isBlack(v: HTMLVideoElement): boolean {
  if (!v.videoWidth || v.readyState < 2) return true;
  try {
    const c = document.createElement('canvas'); c.width = 32; c.height = 18;
    const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(v, 0, 0, 32, 18);
    const d = g.getImageData(0, 0, 32, 18).data; let sum = 0;
    for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
    return sum / (d.length / 4) < 6;
  } catch { return false; }
}

function TileView({ t, speaking, slow, pinned, onPin, conn }: { t: { key: string; person: Person; stream: MediaStream | null; kind: 'cam' | 'screen'; self: boolean }; speaking: boolean; slow: boolean; pinned: boolean; onPin: () => void; conn?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const showVideo = !!t.stream && (t.kind === 'screen' || t.person.cam);
  // Um MediaStream novo por faixa de vídeo: trocar a faixa dentro do mesmo stream deixa o <video> preto em alguns navegadores.
  const vt = t.stream?.getVideoTracks()[0] || null;
  const trackId = vt?.id || '';
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    v.srcObject = vt ? new MediaStream([vt]) : null;
    if (vt) v.play().catch(() => {});
    if (!vt) return;
    // Vigia: se não chegar imagem (ou só chegar preto), tenta de novo e, na tela própria, explica o que fazer.
    let tries = 0;
    const timer = setInterval(() => {
      if (!ref.current || vt.readyState !== 'live') return;
      const black = isBlack(ref.current);
      if (!black) { tries = 0; return; }
      tries++;
      if (tries === 2) { ref.current.srcObject = new MediaStream([vt]); ref.current.play().catch(() => {}); }
      if (tries === 4 && t.kind === 'screen' && t.self) toast('Sua tela está sendo capturada preta. Pare e compartilhe de novo escolhendo uma "Janela" ou "Guia" em vez da tela inteira. Se continuar, no Chrome desative "Usar aceleração de hardware" (Configurações → Sistema) e reabra. Se ainda ficar preta, abra Configurações → "Copiar diagnóstico" e mande para o Claude.', 'info', 14000);
    }, 2000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId, showVideo]);
  const p = t.person;
  return (
    <div className={`tile ${speaking ? 'speak' : ''} ${t.kind}`} data-testid={t.kind === 'screen' ? 'tile-screen' : t.self ? 'tile-self' : 'tile'} data-name={p.name} onDoubleClick={onPin}>
      {showVideo ? <video ref={ref} autoPlay playsInline muted className={t.self && t.kind === 'cam' ? 'mirror' : ''} /> : <div className="noc"><Avatar name={p.name} src={p.avatar} size={84} /></div>}
      <div className="tlabel">
        {t.kind === 'cam' && (p.mic ? <span className={'mi ' + (speaking ? 'talk' : '')} aria-label="microfone ligado"><I n="mic" s={14} /></span> : <span className="mi off" aria-label="microfone desligado"><I n="micOff" s={14} /></span>)}
        <span>{t.kind === 'screen' ? `Tela de ${t.self ? 'você' : p.name}` : t.self ? `${p.name} (você)` : p.name}</span>
        {p.owner && t.kind === 'cam' && <span className="tag">organizador</span>}
        {slow && <span className="slow" title="Conexão lenta"><I n="wifi" s={14} /></span>}
        {!t.self && conn && conn !== 'connected' && <span className="connst" data-testid="conn-state">{conn === 'failed' || conn === 'disconnected' ? 'Sem conexão' : 'Conectando…'}</span>}
      </div>
      <button className="pinb" onClick={onPin} aria-label={pinned ? 'Desafixar' : 'Fixar em destaque'}><I n="pin" s={16} /></button>
    </div>
  );
}

function AudioOut({ stream, volume, sink }: { stream: MediaStream; volume: number; sink?: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  useEffect(() => { if (ref.current) { ref.current.srcObject = stream; ref.current.play().catch(() => toast('Toque na tela para liberar o som da chamada.')); } }, [stream]);
  useEffect(() => { if (ref.current) ref.current.volume = volume; }, [volume]);
  useEffect(() => { const a = ref.current as (HTMLAudioElement & { setSinkId?: (id: string) => Promise<void> }) | null; if (a && sink && a.setSinkId) a.setSinkId(sink).catch(() => {}); }, [sink]);
  return <audio ref={ref} autoPlay data-testid="remote-audio" />;
}

function ChatPanel({ msgs, selfId, onSend }: { msgs: ChatMsg[]; selfId: string; onSend: (t: string) => void }) {
  const [text, setText] = useState('');
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => { list.current?.scrollTo({ top: list.current.scrollHeight, behavior: 'smooth' }); }, [msgs.length]);
  return (
    <div className="chatp">
      <div className="msgs" ref={list} data-testid="chat-list">
        {!msgs.length && <p className="muted small center-t">As mensagens aparecem aqui. Só quem está na chamada vê.</p>}
        {msgs.map((m) => m.system ? <div key={m.id} className="sysm">{m.text}</div> : (
          <div key={m.id} className={'msg ' + (m.from === selfId ? 'mine' : '')}><div className="mh"><b>{m.from === selfId ? 'Você' : m.name}</b><time>{new Date(m.at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time></div><p>{m.text}</p></div>
        ))}
      </div>
      <form className="chatf" onSubmit={(e) => { e.preventDefault(); const t = text.trim(); if (t) { onSend(t.slice(0, 2000)); setText(''); } }}>
        <input className="in" value={text} onChange={(e) => setText(e.target.value)} placeholder="Mensagem para todos" aria-label="Mensagem" maxLength={2000} data-testid="chat-input" />
        <button className="ib acc" aria-label="Enviar" data-testid="chat-send"><I n="send" s={18} /></button>
      </form>
    </div>
  );
}

function PeoplePanel({ people, selfId, speaking, isOwner, volumes, setVolume, onMute, onKick, onStopScreen, room, onLock, onAllowScreen, onEnd }: {
  people: Person[]; selfId: string; speaking: Set<string>; isOwner: boolean; volumes: Record<string, number>; setVolume: (id: string, v: number) => void;
  onMute: (p: Person) => void; onKick: (p: Person) => void; onStopScreen: (p: Person) => void; room: Room; onLock: (v: boolean) => void; onAllowScreen: (v: boolean) => void; onEnd: () => void;
}) {
  const [confirmEnd, setConfirmEnd] = useState(false);
  return (
    <div className="peoplep" data-testid="people-list">
      {[...people].sort((a, b) => (a.id === selfId ? -1 : b.id === selfId ? 1 : a.joinedAt - b.joinedAt)).map((p) => (
        <div key={p.id} className={'person ' + (speaking.has(p.id) ? 'speak' : '')} data-testid="person" data-name={p.name}>
          <Avatar name={p.name} src={p.avatar} size={36} />
          <div className="pinfo">
            <b>{p.name}{p.id === selfId ? ' (você)' : ''}</b>
            <span className="muted small">{p.owner ? 'organizador · ' : ''}{p.screen ? 'compartilhando tela · ' : ''}{p.audioOnly ? 'só áudio' : ''}</span>
            {p.id !== selfId && <label className="vol"><I n="volume" s={14} /><input type="range" min={0} max={1} step={0.05} value={volumes[p.id] ?? 1} onChange={(e) => setVolume(p.id, Number(e.target.value))} aria-label={`Volume de ${p.name}`} /></label>}
          </div>
          <span className={'mi ' + (p.mic ? '' : 'off')}><I n={p.mic ? 'mic' : 'micOff'} s={16} /></span>
          <span className={'mi ' + (p.cam ? '' : 'off')}><I n={p.cam ? 'cam' : 'camOff'} s={16} /></span>
          {isOwner && p.id !== selfId && (
            <div className="padmin">
              {p.mic && <button className="ib small" onClick={() => onMute(p)} aria-label={`Silenciar ${p.name}`} title="Silenciar" data-testid="adm-mute"><I n="micOff" s={16} /></button>}
              {p.screen && <button className="ib small" onClick={() => onStopScreen(p)} aria-label={`Parar a tela de ${p.name}`} title="Parar tela"><I n="screenOff" s={16} /></button>}
              <button className="ib small danger" onClick={() => onKick(p)} aria-label={`Remover ${p.name}`} title="Remover" data-testid="adm-kick"><I n="kick" s={16} /></button>
            </div>
          )}
        </div>
      ))}
      {isOwner && (
        <div className="ownerbox">
          <h3>Controles do organizador</h3>
          <label className="sw"><input type="checkbox" checked={room.locked} onChange={(e) => onLock(e.target.checked)} data-testid="adm-lock" /><span>Trancar sala (bloquear novas entradas)</span></label>
          <label className="sw"><input type="checkbox" checked={room.settings.allowScreen} onChange={(e) => onAllowScreen(e.target.checked)} data-testid="adm-allow-screen" /><span>Participantes podem compartilhar a tela</span></label>
          {!confirmEnd ? <button className="btn danger" onClick={() => setConfirmEnd(true)} data-testid="adm-end">Encerrar reunião para todos</button>
            : <div className="row"><button className="btn danger" onClick={onEnd} data-testid="adm-end-confirm">Sim, encerrar</button><button className="btn ghost" onClick={() => setConfirmEnd(false)}>Cancelar</button></div>}
        </div>
      )}
    </div>
  );
}

function CallSettings({ dev, onChange, micTrack, diag }: { dev: { camId?: string; micId?: string; outId?: string; quality: Quality }; onChange: (p: Partial<{ camId: string; micId: string; outId: string; quality: Quality }>) => void; micTrack: MediaStreamTrack | null; diag?: () => Promise<unknown> | undefined }) {
  const [diagMsg, setDiagMsg] = useState('');
  const [lists, setLists] = useState<Awaited<ReturnType<typeof listDevices>>>({ cams: [], mics: [], outs: [] });
  const [level, setLevel] = useState(0);
  useEffect(() => { listDevices().then(setLists); }, []);
  useEffect(() => {
    if (!micTrack) return;
    const m = levelMeter(new MediaStream([micTrack]));
    const iv = setInterval(() => setLevel(m.level()), 90);
    return () => { clearInterval(iv); m.stop(); };
  }, [micTrack]);
  return (
    <div className="form">
      <DeviceSettings {...lists} v={dev} set={onChange} />
      <div><span className="muted small">Teste do microfone — fale algo:</span>{micTrack ? <Meter level={micTrack.enabled ? level : 0} /> : <p className="muted small">Microfone desligado.</p>}</div>
      {!canPickOutput() && <p className="muted small">Este navegador não permite escolher a saída de áudio (no iPhone o som sai pelo dispositivo padrão).</p>}
      {diag && <div><button type="button" className="btn" data-testid="btn-diag" onClick={async () => {
        const gl = document.createElement('canvas').getContext('webgl'); const ext = gl?.getExtension('WEBGL_debug_renderer_info');
        const info = { quando: new Date().toISOString(), navegador: navigator.userAgent, placa: ext && gl ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '?', ...(await diag() as object) };
        const txt = JSON.stringify(info, null, 1);
        try { await navigator.clipboard.writeText(txt); setDiagMsg('Diagnóstico copiado. Cole no chat com o Claude para ele descobrir o problema.'); }
        catch { setDiagMsg(txt); }
      }}>Copiar diagnóstico da transmissão</button>{diagMsg && <pre className="muted small" style={{ whiteSpace: 'pre-wrap', maxHeight: 160, overflow: 'auto' }} data-testid="diag-out">{diagMsg}</pre>}</div>}
      <p className="muted small">Atalhos: M microfone · V câmera · S tela · C chat · P participantes · F tela cheia · Esc fecha painéis.</p>
    </div>
  );
}
