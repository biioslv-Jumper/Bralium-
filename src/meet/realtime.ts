// Cliente do Supabase Realtime (protocolo Phoenix v1, JSON): canal com BROADCAST (sinalização WebRTC + chat)
// e PRESENCE (quem está na sala). Reconecta sozinho com espera progressiva.
type Msg = { topic: string; event: string; payload: any; ref: string | null; join_ref?: string | null }; // eslint-disable-line @typescript-eslint/no-explicit-any

export interface PresenceMeta { id: string; name: string; [k: string]: unknown }
export type ConnState = 'conectando' | 'conectado' | 'reconectando' | 'offline';

export class RealtimeRoom {
  private ws: WebSocket | null = null;
  private ref = 0;
  private joinRef = '';
  private hb: ReturnType<typeof setInterval> | null = null;
  private retry = 0;
  private closedByUser = false;
  private pendingHb: string | null = null;
  private presenceRaw: Record<string, { metas: (PresenceMeta & { phx_ref?: string })[] }> = {};
  private myMeta: PresenceMeta | null = null;
  private queue: Msg[] = [];
  private joined = false;
  state: ConnState = 'conectando';

  onBroadcast: (event: string, payload: any) => void = () => {}; // eslint-disable-line @typescript-eslint/no-explicit-any
  onPresence: (people: PresenceMeta[]) => void = () => {};
  onState: (s: ConnState) => void = () => {};
  onJoinError: (reason: string) => void = () => {};

  constructor(private url: string, private apiKey: string, private room: string, private token: () => string | null) {}

  private get topic() { return `realtime:meet:${this.room}`; }

  connect() {
    this.closedByUser = false;
    const u = this.url.replace(/^http/, 'ws').replace(/\/$/, '') + `/realtime/v1/websocket?apikey=${encodeURIComponent(this.apiKey)}&vsn=1.0.0`;
    const ws = new WebSocket(u);
    this.ws = ws;
    this.setState(this.retry ? 'reconectando' : 'conectando');
    ws.onopen = () => {
      this.retry = 0;
      this.join();
      this.hb = setInterval(() => {
        if (this.pendingHb) { ws.close(); return; } // sem resposta ao último batimento: conexão morta
        this.pendingHb = this.nextRef();
        this.raw({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: this.pendingHb });
      }, 20000);
    };
    ws.onmessage = (e) => this.handle(JSON.parse(e.data));
    ws.onclose = () => this.dropped();
    ws.onerror = () => { /* o onclose cuida */ };
  }

  private dropped() {
    if (this.hb) clearInterval(this.hb);
    this.hb = null; this.pendingHb = null; this.joined = false;
    if (this.closedByUser) { this.setState('offline'); return; }
    this.setState('reconectando');
    const wait = Math.min(10000, 500 * 2 ** this.retry++) + Math.random() * 300;
    setTimeout(() => { if (!this.closedByUser) this.connect(); }, wait);
  }

  private setState(s: ConnState) { if (this.state !== s) { this.state = s; this.onState(s); } }
  private nextRef() { return String(++this.ref); }
  private raw(m: Msg) { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }

  private join() {
    this.joinRef = this.nextRef();
    const tk = this.token();
    this.raw({
      topic: this.topic, event: 'phx_join', ref: this.joinRef, join_ref: this.joinRef,
      payload: { config: { broadcast: { self: false, ack: false }, presence: { key: this.myMeta?.id || '' }, postgres_changes: [], private: false }, ...(tk ? { access_token: tk } : {}) },
    });
  }

  private handle(m: Msg) {
    if (m.topic === 'phoenix' && m.ref === this.pendingHb) { this.pendingHb = null; return; }
    if (m.topic !== this.topic) return;
    switch (m.event) {
      case 'phx_reply':
        if (m.ref === this.joinRef) {
          if (m.payload?.status === 'ok') {
            this.joined = true;
            this.setState('conectado');
            if (this.myMeta) this.sendTrack();
            for (const q of this.queue.splice(0)) this.raw({ ...q, join_ref: this.joinRef });
          } else this.onJoinError(JSON.stringify(m.payload?.response || m.payload));
        }
        break;
      case 'broadcast':
        this.onBroadcast(m.payload?.event, m.payload?.payload);
        break;
      case 'presence_state':
        this.presenceRaw = m.payload || {};
        this.emitPresence();
        break;
      case 'presence_diff': {
        const { joins = {}, leaves = {} } = m.payload || {};
        for (const [k, v] of Object.entries(leaves) as [string, { metas: { phx_ref?: string }[] }][]) {
          const cur = this.presenceRaw[k];
          if (!cur) continue;
          const gone = new Set(v.metas.map((x) => x.phx_ref));
          cur.metas = cur.metas.filter((x) => !gone.has(x.phx_ref));
          if (!cur.metas.length) delete this.presenceRaw[k];
        }
        for (const [k, v] of Object.entries(joins) as [string, { metas: PresenceMeta[] }][]) {
          const cur = this.presenceRaw[k] || (this.presenceRaw[k] = { metas: [] });
          cur.metas = [...cur.metas.filter((x) => !v.metas.some((n) => (n as { phx_ref?: string }).phx_ref === x.phx_ref)), ...v.metas];
        }
        this.emitPresence();
        break;
      }
      case 'phx_error':
      case 'phx_close':
        if (!this.closedByUser) this.ws?.close();
        break;
      case 'system':
        if (m.payload?.status === 'error') this.onJoinError(m.payload?.message || 'erro do servidor');
        break;
    }
  }

  private emitPresence() {
    const people: PresenceMeta[] = [];
    for (const v of Object.values(this.presenceRaw)) { const meta = v.metas[v.metas.length - 1]; if (meta) people.push(meta); }
    this.onPresence(people);
  }

  /** Envia para todos da sala (sinalização, chat, comandos). */
  send(event: string, payload: unknown) {
    const m: Msg = { topic: this.topic, event: 'broadcast', ref: this.nextRef(), join_ref: this.joinRef, payload: { type: 'broadcast', event, payload } };
    if (this.joined) this.raw(m); else this.queue.push(m);
  }

  /** Publica/atualiza o meu estado (nome, mic, câmera, tela…). */
  track(meta: PresenceMeta) { this.myMeta = meta; if (this.joined) this.sendTrack(); }
  private sendTrack() { this.raw({ topic: this.topic, event: 'presence', ref: this.nextRef(), join_ref: this.joinRef, payload: { type: 'presence', event: 'track', payload: this.myMeta } }); }

  close() {
    this.closedByUser = true;
    if (this.joined) this.raw({ topic: this.topic, event: 'phx_leave', ref: this.nextRef(), join_ref: this.joinRef, payload: {} });
    if (this.hb) clearInterval(this.hb);
    setTimeout(() => this.ws?.close(), 50);
  }

  /** Força reconexão (ex.: a rede mudou). */
  reconnect() { this.ws?.close(); }
}
