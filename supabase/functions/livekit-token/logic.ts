// Meet Flare — porta de entrada das chamadas no LiveKit (SFU).
// Gera o "ingresso" (token JWT assinado com a chave secreta, que nunca sai do servidor) e faz a moderação
// (remover, silenciar, encerrar) chamando a API do LiveKit. Separado do Supabase para ser testado.

export interface RoomRow { id: string; name: string; owner_id: string; locked: boolean; ended: boolean; blocked: string[] | null; settings: { maxParticipants?: number; allowScreen?: boolean; allowMic?: boolean; allowCam?: boolean } }
export interface Deps {
  env: { url?: string; key?: string; secret?: string };
  room(id: string): Promise<RoomRow | null>;
  user(jwt: string): Promise<{ id: string; email: string; name?: string; avatar?: string | null } | null>;
  setRoom(id: string, patch: Partial<RoomRow>): Promise<void>;
  lk(method: string, body: Record<string, unknown>, token: string): Promise<unknown>; // chamada HTTP ao LiveKit
  now?: () => number;
  rand?: () => string;
}
export class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }

const ROOM_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const enc = (o: unknown) => b64u(new TextEncoder().encode(JSON.stringify(o)));

/** JWT HS256 (formato que o LiveKit aceita). */
export async function signJwt(payload: Record<string, unknown>, secret: string): Promise<string> {
  const head = enc({ alg: 'HS256', typ: 'JWT' }) + '.' + enc(payload);
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(head)));
  return head + '.' + b64u(sig);
}

const clean = (s: unknown, n: number) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) : '');
const httpUrl = (u: string) => u.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/$/, '');

function configured(d: Deps) {
  const { url, key, secret } = d.env;
  if (!url || !key || !secret) throw new HttpError(503, 'O servidor de vídeo (LiveKit) ainda não foi configurado. Falta cadastrar LIVEKIT_URL, LIVEKIT_API_KEY e LIVEKIT_API_SECRET no Supabase.');
  return { url, key, secret };
}
async function adminToken(d: Deps, room: string) {
  const { key, secret } = configured(d);
  const now = Math.floor((d.now?.() ?? Date.now()) / 1000);
  return signJwt({ iss: key, sub: 'meet-flare-server', nbf: now - 10, exp: now + 120, video: { room, roomCreate: true, roomList: true, roomAdmin: true } }, secret);
}

export async function handle(d: Deps, body: Record<string, unknown>, bearer: string | null) {
  const cfg = configured(d);
  const roomId = clean(body.room, 20).toUpperCase();
  if (!ROOM_RE.test(roomId)) throw new HttpError(400, 'Código de reunião inválido.');
  const room = await d.room(roomId);
  if (!room) throw new HttpError(404, 'Esta reunião não existe.');
  const user = bearer ? await d.user(bearer) : null;
  const owner = !!user && user.id === room.owner_id;
  const action = clean(body.action, 20) || 'join';

  if (action === 'join') {
    if (room.ended) throw new HttpError(410, 'Esta reunião foi encerrada.');
    if (room.locked && !owner) throw new HttpError(423, 'A reunião está trancada pelo organizador.');
    if (user && (room.blocked || []).includes(user.id)) throw new HttpError(403, 'Você foi removido desta reunião.');
    const name = clean(body.name, 40) || user?.name || '';
    if (!name) throw new HttpError(400, 'Digite seu nome para entrar.');
    const rand = d.rand?.() ?? crypto.randomUUID().replace(/-/g, '').slice(0, 10);
    const identity = user ? `u_${user.id}_${rand.slice(0, 4)}` : `g_${rand}`;
    const s = room.settings || {};
    const sources = owner ? ['camera', 'microphone', 'screen_share', 'screen_share_audio']
      : [s.allowCam !== false && 'camera', s.allowMic !== false && 'microphone', s.allowScreen !== false && 'screen_share', s.allowScreen !== false && 'screen_share_audio'].filter(Boolean);
    // cria a sala no LiveKit com o limite de pessoas (se já existir, nada muda)
    await d.lk('CreateRoom', { name: roomId, max_participants: Math.max(2, Math.min(100, Number(s.maxParticipants) || 8)), empty_timeout: 300 }, await adminToken(d, roomId));
    const now = Math.floor((d.now?.() ?? Date.now()) / 1000);
    const token = await signJwt({
      iss: cfg.key, sub: identity, name, nbf: now - 10, exp: now + 6 * 3600,
      metadata: JSON.stringify({ owner, userId: user?.id || null, avatar: user?.avatar || null, guest: !user }),
      video: { room: roomId, roomJoin: true, canSubscribe: true, canPublish: sources.length > 0, canPublishData: true, canPublishSources: sources, canUpdateOwnMetadata: true, roomAdmin: owner },
    }, cfg.secret);
    return { token, url: cfg.url, identity, owner, room: { id: room.id, name: room.name, settings: room.settings, locked: room.locked } };
  }

  // moderação: só o organizador da sala
  if (!owner) throw new HttpError(403, 'Só o organizador pode fazer isso.');
  const tok = await adminToken(d, roomId);
  const ident = clean(body.identity, 80);
  switch (action) {
    case 'remove':
      if (!ident) throw new HttpError(400, 'Faltou quem remover.');
      await d.lk('RemoveParticipant', { room: roomId, identity: ident }, tok);
      if (ident.startsWith('u_')) { const uid = ident.slice(2).replace(/_[a-z0-9]{4}$/, ''); await d.setRoom(roomId, { blocked: [...new Set([...(room.blocked || []), uid])] }); }
      return { ok: true };
    case 'mute': {
      if (!ident || !clean(body.track, 40)) throw new HttpError(400, 'Faltou o participante ou a faixa.');
      await d.lk('MutePublishedTrack', { room: roomId, identity: ident, track_sid: clean(body.track, 40), muted: true }, tok);
      return { ok: true };
    }
    case 'mute_all': {
      const list = (await d.lk('ListParticipants', { room: roomId }, tok)) as { participants?: { identity: string; tracks?: { sid: string; type?: string | number; source?: string | number; muted?: boolean }[] }[] };
      let n = 0;
      for (const p of list?.participants || []) {
        if (p.identity === clean(body.except, 80)) continue;
        for (const t of p.tracks || []) {
          const audio = t.type === 'AUDIO' || t.type === 0 || t.source === 'MICROPHONE' || t.source === 2;
          if (audio && !t.muted) { await d.lk('MutePublishedTrack', { room: roomId, identity: p.identity, track_sid: t.sid, muted: true }, tok); n++; }
        }
      }
      return { ok: true, muted: n };
    }
    case 'lock': case 'unlock':
      await d.setRoom(roomId, { locked: action === 'lock' });
      return { ok: true, locked: action === 'lock' };
    case 'end':
      await d.setRoom(roomId, { ended: true });
      try { await d.lk('DeleteRoom', { room: roomId }, tok); } catch { /* sala já vazia */ }
      return { ok: true };
    default:
      throw new HttpError(400, 'Ação desconhecida.');
  }
}

/** Chamada à API do LiveKit (Twirp/JSON). */
export async function lkCall(url: string, method: string, body: Record<string, unknown>, token: string) {
  const r = await fetch(`${httpUrl(url)}/twirp/livekit.RoomService/${method}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  const t = await r.text();
  if (!r.ok) throw new HttpError(502, `LiveKit ${method}: ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
}
