// "Pronto para entrar?" — prévia da câmera, medidor do microfone, dispositivos, nome e regras da sala.
import React, { useEffect, useRef, useState } from 'react';
import { Cloud } from '../../cloud/cloud';
import { getRoom, remember, Room, save, stored } from '../api';
import { canPickOutput, getCamera, getMic, levelMeter, listDevices, MediaError, Quality, QUALITY } from '../media';
import type { Me } from './App';
import { roomLink } from './App';
import { I } from './icons';
import { toast } from './store';

export interface JoinChoice { name: string; avatar: string | null; mic: boolean; cam: boolean; audioOnly: boolean; camId?: string; micId?: string; outId?: string; quality: Quality; room: Room; clientId: string; camTrack: MediaStreamTrack | null; micTrack: MediaStreamTrack | null }

export function clientId() {
  try { let c = localStorage.getItem('rafa-meet-cid'); if (!c) { c = 'c' + crypto.getRandomValues(new Uint32Array(2)).join('').slice(0, 14); localStorage.setItem('rafa-meet-cid', c); } return c; }
  catch { return 'c' + Math.random().toString(36).slice(2, 12); }
}
export function prefs(): { camId?: string; micId?: string; outId?: string; quality?: Quality; autoCam?: boolean; autoMic?: boolean; name?: string } { return stored().prefs as never; }
export function setPrefs(p: Record<string, unknown>) { save({ prefs: { ...stored().prefs, ...p } }); }

export function DeviceSettings({ cams, mics, outs, v, set, quality }: { cams: { id: string; label: string }[]; mics: { id: string; label: string }[]; outs: { id: string; label: string }[]; v: { camId?: string; micId?: string; outId?: string; quality: Quality }; set: (p: Partial<{ camId: string; micId: string; outId: string; quality: Quality }>) => void; quality?: boolean }) {
  return (
    <div className="devs">
      <label>Câmera<select className="in" value={v.camId || ''} onChange={(e) => set({ camId: e.target.value })} data-testid="sel-cam">{cams.length ? cams.map((d) => <option key={d.id} value={d.id}>{d.label}</option>) : <option value="">Nenhuma câmera</option>}</select></label>
      <label>Microfone<select className="in" value={v.micId || ''} onChange={(e) => set({ micId: e.target.value })} data-testid="sel-mic">{mics.length ? mics.map((d) => <option key={d.id} value={d.id}>{d.label}</option>) : <option value="">Nenhum microfone</option>}</select></label>
      {canPickOutput() && outs.length > 0 && <label>Saída de áudio<select className="in" value={v.outId || ''} onChange={(e) => set({ outId: e.target.value })} data-testid="sel-out">{outs.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}</select></label>}
      {quality !== false && <label>Qualidade do vídeo<select className="in" value={v.quality} onChange={(e) => set({ quality: e.target.value as Quality })} data-testid="sel-quality">{(Object.keys(QUALITY) as Quality[]).map((q) => <option key={q} value={q}>{QUALITY[q].label}</option>)}</select></label>}
    </div>
  );
}

export function Meter({ level }: { level: number }) {
  return <div className="meter" role="meter" aria-label="Nível do microfone" aria-valuenow={Math.round(level * 100)} aria-valuemin={0} aria-valuemax={100}>{Array.from({ length: 12 }, (_, i) => <i key={i} className={level * 12 > i ? 'on' : ''} />)}</div>;
}

export function Prejoin({ cloud, roomId, me, onJoin, onBack, onLogin }: { cloud: Cloud; roomId: string; me: Me | null; onJoin: (c: JoinChoice) => void; onBack: () => void; onLogin: () => void }) {
  const [room, setRoom] = useState<Room | null | 'loading' | 'erro'>('loading');
  const pf = prefs();
  const [name, setName] = useState(me?.name || pf.name || '');
  const [cam, setCam] = useState(pf.autoCam !== false);
  const [mic, setMic] = useState(pf.autoMic !== false);
  const [dev, setDev] = useState({ camId: pf.camId, micId: pf.micId, outId: pf.outId, quality: pf.quality || ('alta' as Quality) });
  const [lists, setLists] = useState<Awaited<ReturnType<typeof listDevices>>>({ cams: [], mics: [], outs: [] });
  const [camErr, setCamErr] = useState(''); const [micErr, setMicErr] = useState('');
  const [level, setLevel] = useState(0);
  const camT = useRef<MediaStreamTrack | null>(null); const micT = useRef<MediaStreamTrack | null>(null);
  const camP = useRef<Promise<unknown> | null>(null); const micP = useRef<Promise<unknown> | null>(null);
  const [joining, setJoining] = useState(false);
  const vid = useRef<HTMLVideoElement>(null);
  const handed = useRef(false);

  useEffect(() => { if (me && !name) setName(me.name); }, [me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    getRoom(cloud, roomId).then((r) => setRoom(r)).catch(() => setRoom('erro'));
  }, [cloud, roomId]);
  const R = typeof room === 'object' ? room : null;
  const allowCam = R?.settings.allowCam !== false, allowMic = R?.settings.allowMic !== false;

  // câmera
  useEffect(() => {
    let dead = false;
    camT.current?.stop(); camT.current = null;
    if (!cam || !allowCam) { if (vid.current) vid.current.srcObject = null; return; }
    camP.current = getCamera(dev.camId, dev.quality).then((t) => {
      if (dead) { t.stop(); return; }
      camT.current = t; setCamErr('');
      if (vid.current) vid.current.srcObject = new MediaStream([t]);
      listDevices().then(setLists);
    }).catch((e: MediaError) => { setCamErr(e.message); setCam(false); });
    return () => { dead = true; };
  }, [cam, dev.camId, dev.quality, allowCam]);
  // microfone + medidor
  useEffect(() => {
    let dead = false; let stop = () => {};
    micT.current?.stop(); micT.current = null; setLevel(0);
    if (!mic || !allowMic) return;
    micP.current = getMic(dev.micId).then((t) => {
      if (dead) { t.stop(); return; }
      micT.current = t; setMicErr('');
      const m = levelMeter(new MediaStream([t]));
      const iv = setInterval(() => setLevel(m.level()), 90);
      stop = () => { clearInterval(iv); m.stop(); };
      listDevices().then(setLists);
    }).catch((e: MediaError) => { setMicErr(e.message); setMic(false); });
    return () => { dead = true; stop(); };
  }, [mic, dev.micId, allowMic]);
  useEffect(() => {
    listDevices().then(setLists).catch(() => {});
    const on = () => listDevices().then(setLists);
    navigator.mediaDevices?.addEventListener('devicechange', on);
    return () => { navigator.mediaDevices?.removeEventListener('devicechange', on); if (!handed.current) { camT.current?.stop(); micT.current?.stop(); } };
  }, []);

  if (room === 'loading') return <div className="center"><div className="spin" aria-label="Carregando" /></div>;
  if (room === 'erro') return <Msg title="Sem conexão" text="Não consegui falar com o servidor. Verifique a internet e tente de novo." onBack={onBack} />;
  if (!room) return <Msg title="Reunião não encontrada" text="Confira o código ou peça um novo link para quem criou a reunião." onBack={onBack} />;
  if (room.ended) return <Msg title="Esta reunião foi encerrada" text="Quem organizou encerrou a sala." onBack={onBack} />;
  const cid = clientId();
  const isOwner = !!me && me.id === room.owner_id;
  if (room.blocked?.includes(cid) || (me && room.blocked?.includes(me.id))) return <Msg title="Entrada não permitida" text="Você foi removido desta reunião." onBack={onBack} />;
  if (room.locked && !isOwner) return <Msg title="Reunião trancada" text="Quem organizou bloqueou novas entradas. Peça para liberar." onBack={onBack} />;
  const needName = room.settings.requireName || !me;
  const join = async (audioOnly: boolean) => {
    if (needName && !name.trim()) { toast('Digite seu nome para entrar.', 'erro'); return; }
    // espera o microfone/câmera terminarem de ligar (senão a pessoa entraria muda sem saber)
    setJoining(true);
    const wait = (p: Promise<unknown> | null) => Promise.race([p?.catch(() => {}) ?? Promise.resolve(), new Promise((r) => setTimeout(r, 6000))]);
    if (mic && !micT.current) await wait(micP.current);
    if (!audioOnly && cam && !camT.current) await wait(camP.current);
    setJoining(false);
    handed.current = true;
    setPrefs({ ...dev, autoCam: cam, autoMic: mic, name: name.trim() });
    remember(room.id, room.name);
    if (audioOnly) { camT.current?.stop(); camT.current = null; }
    onJoin({ name: (name.trim() || me?.name || 'Convidado').slice(0, 40), avatar: me?.avatar || null, mic: mic && allowMic, cam: !audioOnly && cam && allowCam, audioOnly, ...dev, room, clientId: cid, camTrack: audioOnly ? null : camT.current, micTrack: micT.current });
  };
  const link = roomLink(room.id);
  return (
    <main className="pre">
      <section className="preview">
        <div className="pv">
          {cam ? <video ref={vid} autoPlay playsInline muted className="mirror" data-testid="pre-video" /> : <div className="pvoff"><span className="muted">{camErr || (allowCam ? 'Câmera desligada' : 'Esta sala não permite câmera')}</span></div>}
          <div className="pvbar">
            <button className={'cb ' + (mic ? '' : 'off')} onClick={() => setMic(!mic)} disabled={!allowMic} aria-pressed={mic} aria-label={mic ? 'Desligar microfone' : 'Ligar microfone'} data-testid="pre-mic"><I n={mic ? 'mic' : 'micOff'} /></button>
            <button className={'cb ' + (cam ? '' : 'off')} onClick={() => setCam(!cam)} disabled={!allowCam} aria-pressed={cam} aria-label={cam ? 'Desligar câmera' : 'Ligar câmera'} data-testid="pre-cam"><I n={cam ? 'cam' : 'camOff'} /></button>
          </div>
        </div>
        {micErr && <p className="err small" role="alert">{micErr}</p>}
        {mic && <Meter level={level} />}
        <DeviceSettings {...lists} v={dev} set={(p) => setDev({ ...dev, ...p })} />
      </section>
      <section className="prejoin">
        <h1>Pronto para entrar?</h1>
        <p className="muted">{room.name}</p>
        <div className="linkbox"><code data-testid="room-link">{link}</code>
          <button className="ib" aria-label="Copiar link" onClick={() => navigator.clipboard.writeText(link).then(() => toast('Link copiado!', 'ok'), () => toast('Copie o link acima.'))}><I n="copy" s={18} /></button>
          {'share' in navigator && <button className="ib" aria-label="Compartilhar convite" onClick={() => navigator.share({ title: room.name, text: `Entre na reunião "${room.name}"`, url: link }).catch(() => {})}><I n="share" s={18} /></button>}
        </div>
        {needName && <label className="namef">Seu nome<input className="in" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="Como vão te chamar" data-testid="pre-name" autoFocus={!name} /></label>}
        {!me && <p className="muted small">Você vai entrar como convidado. <button className="link" onClick={onLogin}>Entrar na conta</button></p>}
        <div className="prebtns">
          <button className="btn primary big" onClick={() => join(false)} disabled={joining} data-testid="join-room">{joining ? 'Preparando câmera e microfone…' : 'Entrar na reunião'}</button>
          <button className="btn" onClick={() => join(true)} disabled={joining} data-testid="join-audio">Entrar só com áudio</button>
        </div>
        {isOwner && <p className="muted small">Você é o organizador: pode silenciar, remover, trancar e encerrar.</p>}
      </section>
    </main>
  );
}

function Msg({ title, text, onBack }: { title: string; text: string; onBack: () => void }) {
  return <div className="center"><div className="card msg" data-testid="room-msg"><h2>{title}</h2><p className="muted">{text}</p><button className="btn primary" onClick={onBack}>Voltar ao início</button></div></div>;
}
