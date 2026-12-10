// Malha WebRTC (P2P): uma conexão por participante, "perfect negotiation" (sem colisão de ofertas),
// reinício de ICE quando a rede cai/muda, e banda ajustada pelo número de pessoas e pela qualidade.
import { QUALITY, Quality } from './media';

export interface RemotePeer {
  id: string;
  pc: RTCPeerConnection;
  cam: MediaStream | null;
  screen: MediaStream | null;
  audio: MediaStream | null;
  state: RTCPeerConnectionState;
  slow: boolean;
}
type Signal = { to: string; from: string; description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit | null };

export class Mesh {
  peers = new Map<string, RemotePeer & { polite: boolean; makingOffer: boolean; ignoreOffer: boolean; senders: Map<string, RTCRtpSender>; discTimer?: ReturnType<typeof setTimeout>; streamIds: { cam?: string; screen?: string }; pendingIce: (RTCIceCandidateInit | null)[]; tracksAdded: boolean; waitTimer?: ReturnType<typeof setTimeout>; watchdog?: ReturnType<typeof setTimeout>; restarts: number; chain: Promise<void>; answerPending: boolean; offerTimer?: ReturnType<typeof setTimeout> }>();
  private local = { audio: null as MediaStreamTrack | null, cam: null as MediaStreamTrack | null, screen: null as MediaStreamTrack | null, screenAudio: null as MediaStreamTrack | null };
  readonly camStream = new MediaStream();
  readonly screenStream = new MediaStream();
  quality: Quality = 'alta';
  onChange: () => void = () => {};
  private statsTimer: ReturnType<typeof setInterval>;

  constructor(public selfId: string, private send: (s: Signal) => void, public iceServers: RTCIceServer[]) {
    this.statsTimer = setInterval(() => this.checkStats(), 3000);
  }

  // ---------- participantes ----------
  ensurePeer(id: string, streamIds: { cam?: string; screen?: string } = {}) {
    let p = this.peers.get(id);
    if (p) { p.streamIds = { ...p.streamIds, ...streamIds }; this.classify(p); return p; }
    const pc = new RTCPeerConnection({ iceServers: this.iceServers, bundlePolicy: 'max-bundle' });
    p = { id, pc, cam: null, screen: null, audio: null, state: 'new', slow: false, polite: this.selfId > id, makingOffer: false, ignoreOffer: false, senders: new Map(), streamIds, pendingIce: [], tracksAdded: false, restarts: 0, chain: Promise.resolve(), answerPending: false };
    const peer = p;
    this.peers.set(id, peer);
    pc.onnegotiationneeded = async () => {
      try {
        peer.makingOffer = true;
        await pc.setLocalDescription();
        this.send({ to: id, from: this.selfId, description: pc.localDescription!.toJSON() });
        this.resendOffer(peer, 0);
      } catch (e) { console.warn('negociação', e); } finally { peer.makingOffer = false; }
    };
    pc.onicecandidate = ({ candidate }) => this.send({ to: id, from: this.selfId, candidate: candidate ? candidate.toJSON() : null });
    pc.ontrack = (ev) => {
      const s = ev.streams[0] || new MediaStream([ev.track]);
      (ev.track as MediaStreamTrack & { _sid?: string })._sid = s.id;
      if (ev.track.kind === 'audio' && s.id !== peer.streamIds.screen) peer.audio = s;
      (peer as unknown as { _streams: Map<string, MediaStream> })._streams ??= new Map();
      (peer as unknown as { _streams: Map<string, MediaStream> })._streams.set(s.id, s);
      s.onremovetrack = () => { this.classify(peer); this.onChange(); };
      ev.track.onunmute = () => this.onChange();
      ev.track.onended = () => { this.classify(peer); this.onChange(); };
      this.classify(peer);
      this.onChange();
    };
    pc.onconnectionstatechange = () => {
      peer.state = pc.connectionState;
      if (pc.connectionState === 'failed') pc.restartIce();
      if (pc.connectionState !== 'connected') this.arm(peer); else peer.restarts = 0;
      if (pc.connectionState === 'disconnected') {
        clearTimeout(peer.discTimer);
        peer.discTimer = setTimeout(() => { if (pc.connectionState === 'disconnected') pc.restartIce(); }, 4000);
      }
      this.onChange();
    };
    // Evita colisão de ofertas: o lado "não educado" começa; o "educado" espera a oferta (ou 1,5 s).
    if (!peer.polite) this.addLocalTracks(peer);
    else peer.waitTimer = setTimeout(() => this.addLocalTracks(peer), 1500);
    this.arm(peer);
    this.onChange();
    return peer;
  }

  private addLocalTracks(peer: ReturnType<Mesh['peers']['get']> & object) {
    if (peer.tracksAdded || peer.pc.signalingState === 'closed') return;
    clearTimeout(peer.waitTimer);
    peer.tracksAdded = true;
    for (const kind of ['audio', 'cam', 'screen', 'screenAudio'] as const) {
      const t = this.local[kind];
      if (t && !peer.senders.has(kind)) { const snd = peer.pc.addTrack(t, kind === 'screen' || kind === 'screenAudio' ? this.screenStream : this.camStream); peer.senders.set(kind, snd); preferVp8(peer.pc, snd); }
    }
    this.applyBitrates();
  }

  /** Oferta sem resposta (perdida ou descartada): reenvia a mesma oferta algumas vezes. */
  private resendOffer(peer: ReturnType<Mesh['peers']['get']> & object, n: number) {
    clearTimeout(peer.offerTimer);
    if (n >= 4) return;
    peer.offerTimer = setTimeout(() => {
      const pc = peer.pc;
      if (pc.signalingState === 'have-local-offer' && pc.localDescription && this.peers.has(peer.id)) {
        this.send({ to: peer.id, from: this.selfId, description: pc.localDescription.toJSON() });
        this.resendOffer(peer, n + 1);
      }
    }, 2500 + n * 1500);
  }

  /** Vigia: se a conexão não fechar em alguns segundos, reinicia o ICE (resolve travas e troca de rede). */
  private arm(peer: ReturnType<Mesh['peers']['get']> & object) {
    clearTimeout(peer.watchdog);
    peer.watchdog = setTimeout(() => {
      if (!this.peers.has(peer.id) || peer.pc.signalingState === 'closed') return;
      const st = peer.pc.connectionState;
      if (st !== 'connected') {
        if (!peer.tracksAdded) this.addLocalTracks(peer);
        if (peer.pc.signalingState === 'stable') { peer.restarts++; peer.pc.restartIce(); }
        this.arm(peer);
      }
    }, Math.min(15000, 6000 + peer.restarts * 3000));
  }

  /** Decide qual stream remoto é câmera e qual é tela (os IDs chegam pela presença). */
  private classify(p: RemotePeer & { streamIds: { cam?: string; screen?: string } }) {
    const all = (p as unknown as { _streams?: Map<string, MediaStream> })._streams;
    if (!all) return;
    const live = (s: MediaStream) => s.getVideoTracks().some((t) => t.readyState === 'live');
    p.screen = null; p.cam = null;
    for (const s of all.values()) {
      if (s.id === p.streamIds.screen) { if (live(s)) p.screen = s; }
      else if (s.getVideoTracks().length && live(s)) p.cam = s;
    }
  }

  removePeer(id: string) {
    const p = this.peers.get(id);
    if (!p) return;
    clearTimeout(p.waitTimer); clearTimeout(p.watchdog); clearTimeout(p.discTimer); clearTimeout(p.offerTimer);
    p.pc.close(); this.peers.delete(id);
    this.applyBitrates(); this.onChange();
  }

  onSignal(s: Signal) {
    if (s.to !== this.selfId) return;
    const p = this.ensurePeer(s.from);
    // mensagens da mesma pessoa são processadas uma de cada vez, na ordem em que chegaram
    p.chain = p.chain.then(() => this.handleSignal(p, s)).catch(() => {});
    return p.chain;
  }

  private async handleSignal(p: ReturnType<Mesh['peers']['get']> & object, s: Signal) {
    const pc = p.pc;
    try {
      if (s.description) {
        // "perfect negotiation": pronto para oferta se não estou ofertando e estou estável (ou aplicando uma resposta)
        const readyForOffer = !p.makingOffer && (pc.signalingState === 'stable' || p.answerPending);
        const collision = s.description.type === 'offer' && !readyForOffer;
        p.ignoreOffer = !p.polite && collision;
        if (p.ignoreOffer) return;
        if (s.description.type === 'offer' && pc.signalingState === 'have-local-offer' && pc.localDescription?.sdp === s.description.sdp) return;
        if (s.description.type === 'answer' && pc.signalingState !== 'have-local-offer') return; // resposta repetida (reenvio)
        p.answerPending = s.description.type === 'answer';
        await pc.setRemoteDescription(s.description);
        p.answerPending = false;
        if (s.description.type === 'answer') clearTimeout(p.offerTimer);
        // candidatos que chegaram antes da descrição
        for (const c of p.pendingIce.splice(0)) { try { await pc.addIceCandidate(c || undefined); } catch { /* candidato velho */ } }
        if (s.description.type === 'offer') {
          await pc.setLocalDescription();
          this.send({ to: s.from, from: this.selfId, description: pc.localDescription!.toJSON() });
          if (!p.tracksAdded) this.addLocalTracks(p); // agora sim manda a minha mídia (renegocia)
        }
      } else if (s.candidate !== undefined) {
        if (!pc.remoteDescription) { p.pendingIce.push(s.candidate); return; }
        try { await pc.addIceCandidate(s.candidate || undefined); } catch (e) { if (!p.ignoreOffer) throw e; }
      }
    } catch (e) { p.answerPending = false; console.warn('sinal', e); }
  }

  // ---------- mídia local ----------
  private setTrack(kind: 'audio' | 'cam' | 'screen' | 'screenAudio', t: MediaStreamTrack | null) {
    const stream = kind === 'screen' || kind === 'screenAudio' ? this.screenStream : this.camStream;
    const old = this.local[kind];
    if (old) { stream.removeTrack(old); if (old !== t) old.stop(); }
    this.local[kind] = t;
    if (t) stream.addTrack(t);
    for (const p of this.peers.values()) {
      if (!p.tracksAdded) continue; // vai receber tudo quando a conexão começar
      const sender = p.senders.get(kind);
      if (t && sender) { sender.replaceTrack(t).catch(() => {}); continue; }
      if (t && !sender) { const snd = p.pc.addTrack(t, stream); p.senders.set(kind, snd); preferVp8(p.pc, snd); }
      if (!t && sender) {
        if (kind === 'cam' || kind === 'audio') sender.replaceTrack(null).catch(() => {}); // mantém o canal (religar é instantâneo)
        else { try { p.pc.removeTrack(sender); } catch { /* já removido */ } p.senders.delete(kind); }
      }
    }
    this.applyBitrates();
    this.onChange();
  }
  setAudio(t: MediaStreamTrack | null) { this.setTrack('audio', t); }
  setCam(t: MediaStreamTrack | null) { this.setTrack('cam', t); }
  setScreen(s: MediaStream | null) {
    this.setTrack('screen', s?.getVideoTracks()[0] || null);
    this.setTrack('screenAudio', s?.getAudioTracks()[0] || null);
  }
  get localTracks() { return this.local; }

  /** Banda por conexão: o orçamento da qualidade escolhida dividido entre os participantes. */
  applyBitrates() {
    const n = Math.max(1, this.peers.size);
    const budget = QUALITY[this.quality].kbps * 1000;
    for (const p of this.peers.values()) {
      for (const [kind, sender] of p.senders) {
        if (!sender.track || sender.track.kind !== 'video') continue;
        const params = sender.getParameters();
        if (!params.encodings?.length) continue;
        const screen = kind === 'screen';
        const max = screen ? Math.max(400_000, 2_500_000 / Math.sqrt(n)) : Math.max(150_000, budget / Math.sqrt(n) / (p.slow ? 2 : 1));
        params.encodings[0].maxBitrate = Math.round(max);
        params.encodings[0].scaleResolutionDownBy = screen ? 1 : n > 4 || p.slow ? 2 : 1;
        // 'balanced': com pouca banda no começo ele reduz um pouco a nitidez em vez de parar de mandar quadros (tela preta)
        if (screen) (params as RTCRtpSendParameters & { degradationPreference?: string }).degradationPreference = 'balanced';
        sender.setParameters(params).catch(() => {});
      }
    }
  }

  /** Detecta conexão lenta (perda de pacotes / pouca banda) e reduz a qualidade enviada. */
  private async checkStats() {
    for (const p of this.peers.values()) {
      if (p.pc.connectionState !== 'connected') continue;
      try {
        const st = await p.pc.getStats();
        let lost = 0, recv = 0, avail = Infinity, rtt = 0;
        st.forEach((r) => {
          if (r.type === 'inbound-rtp' && r.kind === 'video') { lost += r.packetsLost || 0; recv += r.packetsReceived || 0; }
          if (r.type === 'candidate-pair' && r.nominated && r.state === 'succeeded') { if (r.availableOutgoingBitrate) avail = r.availableOutgoingBitrate; rtt = r.currentRoundTripTime || 0; }
        });
        const loss = recv + lost ? lost / (recv + lost) : 0;
        const slow = loss > 0.05 || avail < 250_000 || rtt > 0.6;
        if (slow !== p.slow) { p.slow = slow; this.applyBitrates(); this.onChange(); }
      } catch { /* conexão fechando */ }
    }
  }

  /** Números da transmissão (para descobrir por que uma tela chega preta). */
  async diagnose() {
    const out: Record<string, unknown>[] = [];
    for (const [id, p] of this.peers) {
      const row: Record<string, unknown> = { peer: id, estado: p.pc.connectionState };
      try {
        const st = await p.pc.getStats();
        const codecs: Record<string, string> = {};
        st.forEach((r) => { if (r.type === 'codec') codecs[r.id] = r.mimeType; });
        const enviados: unknown[] = [], recebidos: unknown[] = [];
        st.forEach((r) => {
          if (r.kind !== 'video') return;
          if (r.type === 'outbound-rtp') enviados.push({ codec: codecs[r.codecId], w: r.frameWidth, h: r.frameHeight, fps: r.framesPerSecond, codificados: r.framesEncoded, enviados: r.framesSent, kbps: r.targetBitrate ? Math.round(r.targetBitrate / 1000) : undefined, limite: r.qualityLimitationReason, encoder: r.encoderImplementation, conteudo: r.contentType });
          if (r.type === 'inbound-rtp') recebidos.push({ codec: codecs[r.codecId], w: r.frameWidth, h: r.frameHeight, fps: r.framesPerSecond, decodificados: r.framesDecoded, perdidos: r.packetsLost, travadas: r.freezeCount, decoder: r.decoderImplementation, keyframes: r.keyFramesDecoded });
        });
        Object.assign(row, { enviados, recebidos });
      } catch (e) { row.erro = (e as Error).message; }
      out.push(row);
    }
    const scr = this.local.screen;
    return { tela: scr ? { estado: scr.readyState, mudo: scr.muted, ...scr.getSettings() } : null, conexoes: out };
  }

  /** Rede mudou (wi-fi ↔ 4G): reinicia o ICE de todos. */
  restartAll() { for (const p of this.peers.values()) p.pc.restartIce(); }

  close() {
    clearInterval(this.statsTimer);
    for (const p of this.peers.values()) p.pc.close();
    this.peers.clear();
    for (const t of Object.values(this.local)) t?.stop();
  }
}

/** Prefere VP8 no vídeo: é codificado por software em todo lugar. Algumas placas no Windows geram
 *  quadros pretos ao codificar a tela em H.264 por hardware; o VP8 evita isso e todo navegador decodifica. */
function preferVp8(pc: RTCPeerConnection, sender: RTCRtpSender) {
  try {
    if (sender.track?.kind !== 'video') return;
    const tr = pc.getTransceivers().find((t) => t.sender === sender);
    const caps = RTCRtpReceiver.getCapabilities?.('video')?.codecs;
    if (!tr || !caps || typeof tr.setCodecPreferences !== 'function') return;
    const vp8 = caps.filter((c) => /vp8/i.test(c.mimeType));
    if (!vp8.length) return;
    tr.setCodecPreferences([...vp8, ...caps.filter((c) => !/vp8/i.test(c.mimeType))]);
  } catch { /* navegador sem suporte: usa o padrão */ }
}
