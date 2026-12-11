// LiveKit FALSO para os testes automáticos do Meet Flare (sem servidor LiveKit de verdade na máquina de teste).
// Implementa a parte da API do livekit-client que o app usa e conversa com a sala falsa do meet-server (/rtc).
// Câmera, microfone e tela locais são reais (dispositivos falsos do Chrome); o vídeo/áudio REMOTO é sintetizado
// aqui (quadro animado com o nome + bipe), porque a mídia de verdade é trabalho do LiveKit, não do app.
(() => {
  const RoomEvent = {
    ParticipantConnected: 'participantConnected', ParticipantDisconnected: 'participantDisconnected',
    TrackSubscribed: 'trackSubscribed', TrackUnsubscribed: 'trackUnsubscribed', TrackMuted: 'trackMuted', TrackUnmuted: 'trackUnmuted',
    TrackPublished: 'trackPublished', TrackUnpublished: 'trackUnpublished', LocalTrackPublished: 'localTrackPublished', LocalTrackUnpublished: 'localTrackUnpublished',
    ActiveSpeakersChanged: 'activeSpeakersChanged', ConnectionQualityChanged: 'connectionQualityChanged',
    ParticipantAttributesChanged: 'participantAttributesChanged', ParticipantMetadataChanged: 'participantMetadataChanged',
    Reconnecting: 'reconnecting', SignalReconnecting: 'signalReconnecting', Reconnected: 'reconnected', Disconnected: 'disconnected',
    DataReceived: 'dataReceived', AudioPlaybackStatusChanged: 'audioPlaybackChanged',
  };
  const Source = { Camera: 'camera', Microphone: 'microphone', ScreenShare: 'screen_share', ScreenShareAudio: 'screen_share_audio', Unknown: 'unknown' };
  const DisconnectReason = { UNKNOWN_REASON: 0, CLIENT_INITIATED: 1, DUPLICATE_IDENTITY: 2, SERVER_SHUTDOWN: 3, PARTICIPANT_REMOVED: 4, ROOM_DELETED: 5 };
  const VideoQuality = { LOW: 0, MEDIUM: 1, HIGH: 2 };
  const b64 = (u8) => btoa(String.fromCharCode(...u8));
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  let ac = null; const actx = () => (ac ||= new AudioContext());

  class Emitter { constructor() { this.l = {}; } on(e, f) { (this.l[e] ||= []).push(f); return this; } off(e, f) { this.l[e] = (this.l[e] || []).filter((x) => x !== f); return this; } emit(e, ...a) { for (const f of this.l[e] || []) { try { f(...a); } catch (er) { console.error(er); } } } }

  class Track {
    constructor(kind, source, mst) { this.kind = kind; this.source = source; this.mediaStreamTrack = mst; this.attachedElements = []; this.isMuted = false; }
    attach(el) {
      el ||= document.createElement(this.kind === 'video' ? 'video' : 'audio');
      el.autoplay = true; el.playsInline = true; el.srcObject = new MediaStream([this.mediaStreamTrack]);
      el.play?.().catch(() => {}); this.attachedElements.push(el); return el;
    }
    detach(el) { const els = el ? [el] : this.attachedElements.slice(); for (const e of els) e.srcObject = null; this.attachedElements = this.attachedElements.filter((x) => !els.includes(x)); return els; }
    async replaceTrack(t) { this.mediaStreamTrack.stop(); this.mediaStreamTrack = t; for (const e of this.attachedElements) e.srcObject = new MediaStream([t]); this.pub?.room?.send({ t: 'replace', sid: this.sid }); }
    stop() { this.mediaStreamTrack.stop(); }
  }
  class Pub { constructor(o) { Object.assign(this, o); this.dimensions = o.kind === 'video' ? { width: 640, height: 360 } : undefined; } setVideoQuality(q) { this.quality = q; } setSubscribed() {} }

  class Participant {
    constructor(info, room) { this.identity = info.identity; this.name = info.name; this.metadata = info.metadata || ''; this.attributes = info.attributes || {}; this.isSpeaking = false; this.connectionQuality = 'excellent'; this.trackPublications = new Map(); this.room = room; }
    getTrackPublication(source) { for (const p of this.trackPublications.values()) if (p.source === source) return p; return undefined; }
  }

  // vídeo remoto sintetizado: quadro animado (prova que os quadros chegam e se mexem)
  function synthVideo(label, hueSeed) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 360;
    const x = c.getContext('2d'); let f = 0;
    const draw = () => {
      f++; x.fillStyle = `hsl(${(hueSeed + f) % 360} 55% 30%)`; x.fillRect(0, 0, 640, 360);
      x.fillStyle = '#FF4D2E'; x.fillRect((f * 7) % 640, 150, 60, 60);
      x.fillStyle = '#fff'; x.font = 'bold 30px sans-serif'; x.fillText(label, 24, 330);
    };
    draw(); const iv = setInterval(draw, 66);
    const t = c.captureStream(15).getVideoTracks()[0];
    t.addEventListener('ended', () => clearInterval(iv));
    const st = t.stop.bind(t); t.stop = () => { clearInterval(iv); st(); };
    return t;
  }
  function synthAudio(freq) {
    const ctx = actx(); const o = ctx.createOscillator(); const g = ctx.createGain(); const d = ctx.createMediaStreamDestination();
    o.frequency.value = freq; g.gain.value = 0.3; o.connect(g).connect(d); o.start();
    const t = d.stream.getAudioTracks()[0]; t._gain = g; const st = t.stop.bind(t); t.stop = () => { try { o.stop(); } catch { /* */ } st(); };
    return t;
  }

  class LocalParticipant extends Participant {
    async publishTrack(track, opts = {}) {
      const mst = track instanceof MediaStreamTrack ? track : track.mediaStreamTrack;
      const source = opts.source || (mst.kind === 'audio' ? Source.Microphone : Source.Camera);
      if (!this.room.allowed(source)) throw new Error('permissão negada para publicar ' + source);
      const old = this.getTrackPublication(source); if (old) await this.unpublishTrack(old.track, true);
      const t = new Track(mst.kind, source, mst); t.sid = 'TR_' + Math.random().toString(36).slice(2, 10);
      const pub = new Pub({ trackSid: t.sid, source, kind: mst.kind, isMuted: false, track: t, room: this.room }); t.pub = pub;
      this.trackPublications.set(t.sid, pub);
      if (source === Source.Microphone) this.room.watchSpeaking(mst);
      this.room.send({ t: 'pub', track: { sid: t.sid, source, kind: mst.kind, muted: false } });
      this.room.emit(RoomEvent.LocalTrackPublished, pub, this);
      return pub;
    }
    async unpublishTrack(track, stop = true) {
      for (const [sid, p] of this.trackPublications) if (p.track === track || p.track?.mediaStreamTrack === track) {
        this.trackPublications.delete(sid); if (stop) p.track.stop();
        this.room.send({ t: 'unpub', sid }); this.room.emit(RoomEvent.LocalTrackUnpublished, p, this);
      }
    }
    async setMicrophoneEnabled(on) {
      const pub = this.getTrackPublication(Source.Microphone);
      if (pub) { this.room.setMute(pub, !on); return pub; }
      if (!on) return undefined;
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      return this.publishTrack(s.getAudioTracks()[0], { source: Source.Microphone });
    }
    async setAttributes(a) { this.attributes = { ...this.attributes, ...a }; for (const k of Object.keys(this.attributes)) if (this.attributes[k] === '') delete this.attributes[k]; this.room.send({ t: 'attrs', attrs: this.attributes }); this.room.emit(RoomEvent.ParticipantAttributesChanged, a, this); }
    async publishData(bytes, o = {}) { this.room.send({ t: 'data', topic: o.topic, payload: b64(bytes), to: o.destinationIdentities }); }
  }

  class Room extends Emitter {
    constructor(opts) { super(); this.opts = opts; this.remoteParticipants = new Map(); this.state = 'disconnected'; this.canPlaybackAudio = true; this.serverInfo = { region: 'local', version: 'fake' }; window.__lkRooms = [...(window.__lkRooms || []), this]; }
    allowed(src) { return !this.perm || this.perm.includes(src); }
    send(m) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
    connect(url, token) {
      this.localParticipant = new LocalParticipant({ identity: '', name: '' }, this);
      return new Promise((res, rej) => {
        const ws = new WebSocket(url.replace(/\/$/, '') + '/rtc?access_token=' + encodeURIComponent(token)); this.ws = ws;
        ws.onerror = () => rej(new Error('could not establish signal connection'));
        ws.onclose = () => { if (this.state === 'connected') { this.state = 'disconnected'; this.emit(RoomEvent.Disconnected, this.reason ?? DisconnectReason.UNKNOWN_REASON); } };
        ws.onmessage = (ev) => {
          const m = JSON.parse(ev.data);
          if (m.t === 'error') { rej(new Error(m.message)); return; }
          if (m.t === 'joined') {
            Object.assign(this.localParticipant, { identity: m.you.identity, name: m.you.name, metadata: m.you.metadata });
            this.perm = m.you.sources; this.name = m.room;
            for (const p of m.participants) this.addRemote(p, false);
            this.state = 'connected'; res(); return;
          }
          this.handle(m);
        };
      });
    }
    addRemote(info, announce = true) {
      const p = new Participant(info, this); this.remoteParticipants.set(p.identity, p);
      if (announce) this.emit(RoomEvent.ParticipantConnected, p);
      for (const t of info.tracks || []) this.addRemoteTrack(p, t);
      return p;
    }
    addRemoteTrack(p, t) {
      const seed = [...p.identity].reduce((a, c) => a + c.charCodeAt(0), 0);
      const mst = t.kind === 'video' ? synthVideo(`${p.name} · ${t.source === Source.ScreenShare ? 'tela' : 'câmera'}`, seed) : synthAudio(t.source === Source.ScreenShareAudio ? 660 : 440 + (seed % 200));
      const track = new Track(t.kind, t.source, mst); track.sid = t.sid; track.isMuted = t.muted;
      if (t.muted && mst._gain) mst._gain.gain.value = 0;
      const pub = new Pub({ trackSid: t.sid, source: t.source, kind: t.kind, isMuted: t.muted, track }); track.pub = pub;
      p.trackPublications.set(t.sid, pub);
      this.emit(RoomEvent.TrackPublished, pub, p);
      this.emit(RoomEvent.TrackSubscribed, track, pub, p);
    }
    setMute(pub, muted) { pub.isMuted = muted; pub.track.isMuted = muted; pub.track.mediaStreamTrack.enabled = !muted; this.send({ t: 'mute', sid: pub.trackSid, muted }); this.emit(muted ? RoomEvent.TrackMuted : RoomEvent.TrackUnmuted, pub, this.localParticipant); }
    handle(m) {
      const p = this.remoteParticipants.get(m.identity);
      if (m.t === 'pjoin') this.addRemote(m.p);
      else if (m.t === 'pleave' && p) {
        for (const pub of p.trackPublications.values()) { pub.track.stop(); this.emit(RoomEvent.TrackUnsubscribed, pub.track, pub, p); }
        this.remoteParticipants.delete(p.identity); this.emit(RoomEvent.ParticipantDisconnected, p);
      } else if (m.t === 'pub' && p) this.addRemoteTrack(p, m.track);
      else if (m.t === 'unpub' && p) {
        const pub = p.trackPublications.get(m.sid); if (!pub) return;
        p.trackPublications.delete(m.sid); pub.track.stop();
        this.emit(RoomEvent.TrackUnsubscribed, pub.track, pub, p); this.emit(RoomEvent.TrackUnpublished, pub, p);
      } else if (m.t === 'mute' && p) {
        const pub = p.trackPublications.get(m.sid); if (!pub) return;
        pub.isMuted = m.muted; pub.track.isMuted = m.muted; if (pub.track.mediaStreamTrack._gain) pub.track.mediaStreamTrack._gain.gain.value = m.muted ? 0 : 0.3;
        this.emit(m.muted ? RoomEvent.TrackMuted : RoomEvent.TrackUnmuted, pub, p);
      } else if (m.t === 'forcemute') { // o organizador silenciou você
        const pub = this.localParticipant.trackPublications.get(m.sid); if (pub) this.setMute(pub, true);
      } else if (m.t === 'attrs' && p) { p.attributes = m.attrs; this.emit(RoomEvent.ParticipantAttributesChanged, m.attrs, p); }
      else if (m.t === 'data') { const from = this.remoteParticipants.get(m.from); this.emit(RoomEvent.DataReceived, unb64(m.payload), from, 0, m.topic); }
      else if (m.t === 'speakers') {
        const all = [this.localParticipant, ...this.remoteParticipants.values()];
        for (const x of all) x.isSpeaking = m.ids.includes(x.identity);
        this.emit(RoomEvent.ActiveSpeakersChanged, all.filter((x) => x.isSpeaking));
      } else if (m.t === 'bye') { this.reason = m.reason; }
    }
    watchSpeaking(mst) { // volume do microfone local → avisa a sala quem está falando
      clearInterval(this.spk);
      const ctx = actx(); const an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(new MediaStream([mst])).connect(an);
      const buf = new Float32Array(512); let last = false;
      this.spk = setInterval(() => {
        an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v;
        const on = mst.enabled && mst.readyState === 'live' && Math.sqrt(s / buf.length) > 0.02;
        if (on !== last) { last = on; this.send({ t: 'speaking', on }); }
      }, 250);
    }
    async startAudio() { this.canPlaybackAudio = true; await actx().resume(); }
    async switchActiveDevice() { return true; }
    async disconnect() { clearInterval(this.spk); for (const p of this.localParticipant?.trackPublications.values() || []) p.track.stop(); this.state = 'disconnected'; this.ws?.close(); this.emit(RoomEvent.Disconnected, DisconnectReason.CLIENT_INITIATED); }
  }
  window.LivekitClient = { Room, RoomEvent, Track: { Source }, DisconnectReason, VideoQuality, version: 'fake' };
})();
