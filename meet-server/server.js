// Servidor local do Meet Flare — implementa a mesma API que o app usa no Supabase:
//   Auth (cadastro/login com senha, sessão, recuperação), REST (salas), RPC (meet_get_room),
//   Edge Function livekit-token (a MESMA lógica da nuvem) e, para testes, uma sala LiveKit falsa
//   (/rtc + /twirp) — com LIVEKIT_URL/API_KEY/API_SECRET no .env ele usa o LiveKit de verdade.
//   node --import tsx meet-server/server.js            → http://localhost:5180
//   node --import tsx meet-server/server.js --https    → https na rede local (certificado próprio)
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');
const { WebSocketServer } = require('ws');

const ROOT = path.join(__dirname, '..');
loadEnv(path.join(ROOT, '.env'));
const PORT = Number(process.env.MEET_PORT || 5180);
const HOST = process.env.MEET_HOST || (process.argv.includes('--lan') || process.argv.includes('--https') ? '0.0.0.0' : '127.0.0.1');
const DIST = fs.existsSync(path.join(ROOT, 'dist-web/meet.html')) ? path.join(ROOT, 'dist-web') : path.join(ROOT, 'dist');
const DB_FILE = process.env.MEET_DB || path.join(ROOT, 'meet-server/data/db.json');
const SECRET = process.env.MEET_JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.MEET_JWT_SECRET) console.warn('[meet] MEET_JWT_SECRET não definido: sessões valem só até reiniciar o servidor.');

function loadEnv(f) {
  if (!fs.existsSync(f)) return;
  for (const line of fs.readFileSync(f, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

// ---------------- dados ----------------
let db = { users: [], rooms: [] };
try { db = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); } catch { /* novo */ }
let saveT = null;
const persist = () => { clearTimeout(saveT); saveT = setTimeout(() => { fs.mkdirSync(path.dirname(DB_FILE), { recursive: true }); fs.writeFileSync(DB_FILE, JSON.stringify(db)); }, 200); };

// ---------------- tokens (JWT HS256) ----------------
const b64u = (b) => Buffer.from(b).toString('base64url');
function sign(payload, ttl = 3600) {
  const now = Math.floor(Date.now() / 1000);
  const body = b64u(JSON.stringify({ ...payload, iat: now, exp: now + ttl }));
  const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  return `${head}.${body}.${b64u(crypto.createHmac('sha256', SECRET).update(`${head}.${body}`).digest())}`;
}
function verify(tok) {
  if (!tok) return null;
  const [h, b, s] = tok.split('.');
  if (!s) return null;
  const good = b64u(crypto.createHmac('sha256', SECRET).update(`${h}.${b}`).digest());
  if (good.length !== s.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(s))) return null;
  const p = JSON.parse(Buffer.from(b, 'base64url').toString());
  return p.exp > Date.now() / 1000 ? p : null;
}
const hashPw = (pw, salt = crypto.randomBytes(16).toString('hex')) => `${salt}:${crypto.scryptSync(pw, salt, 32).toString('hex')}`;
const checkPw = (pw, h) => { const [salt, k] = h.split(':'); const x = crypto.scryptSync(pw, salt, 32); return crypto.timingSafeEqual(x, Buffer.from(k, 'hex')); };
const pubUser = (u) => ({ id: u.id, email: u.email, user_metadata: u.meta || {} });
function session(u) {
  const refresh = crypto.randomBytes(24).toString('hex');
  u.refresh = [...(u.refresh || []).slice(-9), refresh]; persist();
  return { access_token: sign({ sub: u.id, email: u.email, role: 'authenticated' }), refresh_token: refresh, expires_in: 3600, token_type: 'bearer', user: pubUser(u) };
}

// ---------------- validação ----------------
const ROOM_RE = /^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
function cleanSettings(s) {
  s = s && typeof s === 'object' ? s : {};
  return { maxParticipants: Math.max(2, Math.min(100, Number(s.maxParticipants) || 8)), requireName: s.requireName !== false, allowScreen: s.allowScreen !== false, allowMic: s.allowMic !== false, allowCam: s.allowCam !== false };
}
const publicRoom = (r) => r && ({ id: r.id, name: r.name, owner_id: r.owner_id, settings: r.settings, locked: r.locked, ended: r.ended, blocked: r.blocked, created_at: r.created_at });

// tentativas de login (anti força bruta simples)
const tries = new Map();
function limited(key) { const t = (tries.get(key) || []).filter((x) => Date.now() - x < 60000); t.push(Date.now()); tries.set(key, t); return t.length > 10; }

// ---------------- HTTP ----------------
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const VENDOR_FAKE = process.env.MEET_FAKE_LIVEKIT ? path.join(ROOT, 'tests/fake-livekit.js') : null;
function handler(req, res) {
  const u = new URL(req.url, 'http://x');
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'apikey, authorization, content-type, prefer, x-client-info');
  res.setHeader('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  if (req.method === 'OPTIONS') return res.end();
  if (!/^\/(auth|rest|functions)\//.test(u.pathname)) return serveStatic(u.pathname, res);
  let body = '';
  req.on('data', (d) => { body += d; if (body.length > 1e6) req.destroy(); });
  req.on('end', () => {
    let j = null;
    try { j = body ? JSON.parse(body) : null; } catch { return send(res, 400, { message: 'JSON inválido' }); }
    try { api(req, u, j, res); } catch (e) { console.error(e); send(res, 500, { message: 'erro interno' }); }
  });
}
function send(res, code, obj) { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(obj === undefined ? '' : JSON.stringify(obj)); }
function serveStatic(p, res) {
  if (VENDOR_FAKE && p === '/vendor/livekit-client.umd.js') { res.setHeader('content-type', 'text/javascript'); return fs.createReadStream(VENDOR_FAKE).pipe(res); }
  let f = p === '/' || p === '/meet' || p.startsWith('/meet/') || p.startsWith('/room/') ? 'meet.html' : p === '/chat' ? 'chat.html' : decodeURIComponent(p).replace(/^\/+/, '');
  const full = path.join(DIST, f);
  if (!full.startsWith(DIST) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) { res.statusCode = 404; return res.end('não encontrado'); }
  res.setHeader('content-type', MIME[path.extname(full)] || 'application/octet-stream');
  res.setHeader('permissions-policy', 'camera=(self), microphone=(self), display-capture=(self), fullscreen=(self)');
  fs.createReadStream(full).pipe(res);
}

function api(req, u, j, res) {
  const auth = verify((req.headers.authorization || '').replace(/^Bearer /, ''));
  const me = auth && db.users.find((x) => x.id === auth.sub);
  const p = u.pathname;
  // ---- Auth ----
  if (p === '/auth/v1/signup' && req.method === 'POST') {
    const email = String(j?.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return send(res, 400, { msg: 'E-mail inválido' });
    if (String(j?.password || '').length < 8) return send(res, 422, { msg: 'A senha precisa de pelo menos 8 caracteres' });
    if (db.users.some((x) => x.email === email)) return send(res, 422, { msg: 'User already registered' });
    const user = { id: crypto.randomUUID(), email, pw: hashPw(j.password), meta: { name: String(j?.data?.name || '').slice(0, 40) } };
    db.users.push(user); persist();
    return send(res, 200, session(user));
  }
  if (p === '/auth/v1/token' && req.method === 'POST') {
    if (u.searchParams.get('grant_type') === 'password') {
      const email = String(j?.email || '').trim().toLowerCase();
      if (limited(req.socket.remoteAddress + email)) return send(res, 429, { msg: 'Muitas tentativas (rate limit)' });
      const user = db.users.find((x) => x.email === email);
      if (!user || !checkPw(String(j?.password || ''), user.pw)) return send(res, 400, { error: 'invalid_grant', error_description: 'Invalid login credentials' });
      return send(res, 200, session(user));
    }
    const user = db.users.find((x) => (x.refresh || []).includes(j?.refresh_token));
    if (!user) return send(res, 400, { error: 'invalid_grant', error_description: 'Invalid Refresh Token' });
    user.refresh = user.refresh.filter((t) => t !== j.refresh_token);
    return send(res, 200, session(user));
  }
  if (p === '/auth/v1/recover' && req.method === 'POST') {
    const user = db.users.find((x) => x.email === String(j?.email || '').trim().toLowerCase());
    if (user) {
      const s = session(user);
      const to = u.searchParams.get('redirect_to') || `http://localhost:${PORT}/meet`;
      console.log(`[meet] link de nova senha para ${user.email}: ${to}#access_token=${s.access_token}&refresh_token=${s.refresh_token}&expires_in=3600&type=recovery`);
    }
    return send(res, 200, {});
  }
  if (p === '/auth/v1/user') {
    if (!me) return send(res, 401, { msg: 'Não autenticado' });
    if (req.method === 'PUT') {
      if (j?.password) { if (String(j.password).length < 8) return send(res, 422, { msg: 'Senha curta' }); me.pw = hashPw(j.password); }
      if (j?.data) {
        const avatar = j.data.avatar === null ? null : typeof j.data.avatar === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(j.data.avatar) && j.data.avatar.length < 120000 ? j.data.avatar : me.meta?.avatar;
        me.meta = { ...me.meta, name: String(j.data.name ?? me.meta?.name ?? '').slice(0, 40), avatar };
      }
      persist();
    }
    return send(res, 200, pubUser(me));
  }
  // ---- Edge Function livekit-token: mesma lógica da nuvem (supabase/functions/livekit-token/logic.ts) ----
  if (p === '/functions/v1/livekit-token') {
    const bearer = (req.headers.authorization || '').replace(/^Bearer /, '');
    import('../supabase/functions/livekit-token/logic.ts').then(async ({ handle, lkCall, HttpError }) => {
      const env = lkEnv();
      const deps = {
        env,
        room: async (id) => db.rooms.find((r) => r.id === id) || null,
        user: async (t) => { const a = verify(t); const u = a && db.users.find((x) => x.id === a.sub); return u ? { id: u.id, email: u.email, name: u.meta?.name, avatar: u.meta?.avatar || null } : null; },
        setRoom: async (id, patch) => { const r = db.rooms.find((x) => x.id === id); if (r) Object.assign(r, patch); persist(); },
        lk: (m, b, t) => (process.env.LIVEKIT_URL ? lkCall(env.url, m, b, t) : fakeTwirp(m, b, t)),
      };
      try { send(res, 200, await handle(deps, j || {}, bearer.split('.').length === 3 ? bearer : null)); }
      catch (e) { send(res, e instanceof HttpError ? e.status : 500, { error: e.message }); }
    }).catch((e) => { console.error(e); send(res, 500, { error: 'rode com: node --import tsx meet-server/server.js' }); });
    return;
  }
  // ---- RPC: sala por ID (sem listar as outras) ----
  if (p === '/rest/v1/rpc/meet_get_room') {
    const id = String(j?.p_id || '').toUpperCase();
    return send(res, 200, ROOM_RE.test(id) ? [publicRoom(db.rooms.find((r) => r.id === id))].filter(Boolean) : []);
  }
  // ---- REST: salas ----
  if (p === '/rest/v1/meet_rooms') {
    if (!me) return send(res, 401, { message: 'Entre na sua conta para criar reuniões' });
    if (req.method === 'POST') {
      const r0 = Array.isArray(j) ? j[0] : j;
      const id = String(r0?.id || '');
      if (!ROOM_RE.test(id)) return send(res, 400, { message: 'ID de sala inválido' });
      if (db.rooms.some((r) => r.id === id)) return send(res, 409, { code: '23505', message: 'duplicate key' });
      const name = String(r0?.name || '').trim().slice(0, 80);
      if (!name) return send(res, 400, { message: 'Nome obrigatório' });
      const room = { id, name, owner_id: me.id, settings: cleanSettings(r0.settings), locked: false, ended: false, blocked: [], created_at: new Date().toISOString() };
      db.rooms.push(room); persist();
      return send(res, 201, [publicRoom(room)]);
    }
    if (req.method === 'PATCH') {
      const id = (u.searchParams.get('id') || '').replace(/^eq\./, '');
      const room = db.rooms.find((r) => r.id === id);
      if (!room || room.owner_id !== me.id) return send(res, 204); // RLS: sem permissão = nada muda
      if (j.name !== undefined) room.name = String(j.name).slice(0, 80) || room.name;
      if (j.settings !== undefined) room.settings = cleanSettings(j.settings);
      if (j.locked !== undefined) room.locked = !!j.locked;
      if (j.ended !== undefined) room.ended = !!j.ended;
      if (Array.isArray(j.blocked)) room.blocked = j.blocked.map(String).slice(0, 500);
      persist();
      return send(res, 204);
    }
    if (req.method === 'GET') return send(res, 200, db.rooms.filter((r) => r.owner_id === me.id).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(publicRoom));
    if (req.method === 'DELETE') {
      const id = (u.searchParams.get('id') || '').replace(/^eq\./, '');
      db.rooms = db.rooms.filter((r) => !(r.id === id && r.owner_id === me.id)); persist();
      return send(res, 204);
    }
  }
  send(res, 404, { message: 'rota desconhecida' });
}

// ---------------- Realtime (Phoenix v1 JSON: broadcast + presence) ----------------
const topics = new Map(); // topic -> Map(ws -> { joinRef, key, metas: [{...meta, phx_ref}] })
function attachRealtime(server) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  server.on('upgrade', (req, sock, head) => { if (req.url.startsWith('/realtime/v1/websocket')) wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req)); });
  wss.on('connection', (ws) => {
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('message', (raw) => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      const reply = (status, response = {}) => ws.send(JSON.stringify({ topic: m.topic, event: 'phx_reply', payload: { status, response }, ref: m.ref, join_ref: m.join_ref }));
      if (m.topic === 'phoenix' && m.event === 'heartbeat') return reply('ok');
      if (typeof m.topic !== 'string' || !/^realtime:meet:[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(m.topic)) return reply('error', { reason: 'topic inválido' });
      const members = topics.get(m.topic) || new Map();
      topics.set(m.topic, members);
      if (m.event === 'phx_join') {
        const room = db.rooms.find((r) => `realtime:meet:${r.id}` === m.topic);
        if (!room || room.ended) return reply('error', { reason: 'sala inexistente ou encerrada' });
        members.set(ws, { joinRef: m.join_ref, key: m.payload?.config?.presence?.key || crypto.randomUUID(), metas: [] });
        reply('ok', { postgres_changes: [] });
        const state = {};
        for (const v of members.values()) if (v.metas.length) state[v.key] = { metas: v.metas };
        ws.send(JSON.stringify({ topic: m.topic, event: 'presence_state', payload: state, ref: null }));
        return;
      }
      const me = members.get(ws);
      if (!me) return reply('error', { reason: 'entre no canal primeiro' });
      if (m.event === 'broadcast') {
        const out = JSON.stringify({ topic: m.topic, event: 'broadcast', payload: m.payload, ref: null });
        for (const [w] of members) if (w !== ws && w.readyState === 1) w.send(out);
        return;
      }
      if (m.event === 'presence' && m.payload?.event === 'track') {
        const meta = { ...m.payload.payload, phx_ref: crypto.randomBytes(6).toString('hex') };
        const leaves = me.metas.length ? { [me.key]: { metas: me.metas } } : {};
        me.metas = [meta];
        diff(m.topic, { [me.key]: { metas: [meta] } }, leaves);
        return reply('ok');
      }
      if (m.event === 'phx_leave') { leave(ws, m.topic); return reply('ok'); }
    });
    ws.on('close', () => { for (const t of topics.keys()) leave(ws, t); });
  });
  setInterval(() => { for (const ws of wss.clients) { if (!ws.isAlive) { ws.terminate(); continue; } ws.isAlive = false; ws.ping(); } }, 15000);
}
function diff(topic, joins, leaves) {
  const members = topics.get(topic); if (!members) return;
  const out = JSON.stringify({ topic, event: 'presence_diff', payload: { joins, leaves }, ref: null });
  for (const [w] of members) if (w.readyState === 1) w.send(out);
}
function leave(ws, topic) {
  const members = topics.get(topic); const me = members?.get(ws);
  if (!me) return;
  members.delete(ws);
  if (me.metas.length) diff(topic, {}, { [me.key]: { metas: me.metas } });
  if (!members.size) topics.delete(topic);
}

// ---------------- LiveKit falso (só sem LIVEKIT_URL no .env): sala com sinalização, sem mídia ----------------
// Usado pelos testes com tests/fake-livekit.js. Confere o token igual ao LiveKit (HS256, sala, fontes permitidas).
const LK_SECRET = process.env.LIVEKIT_API_SECRET || crypto.createHash('sha256').update('lk:' + SECRET).digest('hex');
function lkEnv() {
  if (process.env.LIVEKIT_URL) return { url: process.env.LIVEKIT_URL, key: process.env.LIVEKIT_API_KEY, secret: process.env.LIVEKIT_API_SECRET };
  const proto = process.argv.includes('--https') ? 'wss' : 'ws';
  return { url: `${proto}://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}`, key: 'local', secret: LK_SECRET };
}
function lkVerify(tok) {
  const [h, b, s] = String(tok || '').split('.');
  if (!s) return null;
  const good = b64u(crypto.createHmac('sha256', LK_SECRET).update(`${h}.${b}`).digest());
  if (good.length !== s.length || !crypto.timingSafeEqual(Buffer.from(good), Buffer.from(s))) return null;
  const p = JSON.parse(Buffer.from(b, 'base64url').toString());
  return p.exp > Date.now() / 1000 ? p : null;
}
const lkRooms = new Map(); // nome -> { max, members: Map(identity -> { ws, info }) }
const lkSend = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
const lkCast = (room, m, except) => { for (const [id, x] of room.members) if (id !== except) lkSend(x.ws, m); };
async function fakeTwirp(method, body, token) {
  const g = lkVerify(token);
  if (!g?.video?.roomAdmin && !g?.video?.roomCreate) throw new Error('LiveKit falso: token sem permissão');
  const name = body.name || body.room;
  const room = lkRooms.get(name);
  if (method === 'CreateRoom') { if (!room) lkRooms.set(name, { max: body.max_participants || 0, members: new Map() }); else room.max = body.max_participants || room.max; return { name }; }
  if (!room) return method === 'ListParticipants' ? { participants: [] } : {};
  if (method === 'ListParticipants') return { participants: [...room.members.values()].map((x) => ({ identity: x.info.identity, tracks: x.info.tracks.map((t) => ({ sid: t.sid, type: t.kind === 'audio' ? 'AUDIO' : 'VIDEO', source: t.source.toUpperCase(), muted: t.muted })) })) };
  if (method === 'MutePublishedTrack') {
    const x = room.members.get(body.identity); const t = x?.info.tracks.find((y) => y.sid === body.track_sid);
    if (t) { t.muted = true; lkSend(x.ws, { t: 'forcemute', sid: t.sid }); lkCast(room, { t: 'mute', identity: body.identity, sid: t.sid, muted: true }, body.identity); }
    return {};
  }
  if (method === 'RemoveParticipant') { const x = room.members.get(body.identity); if (x) { lkSend(x.ws, { t: 'bye', reason: 4 }); x.ws.close(); } return {}; }
  if (method === 'DeleteRoom') { for (const x of room.members.values()) { lkSend(x.ws, { t: 'bye', reason: 5 }); x.ws.close(); } lkRooms.delete(name); return {}; }
  throw new Error('LiveKit falso: método ' + method);
}
function attachFakeLiveKit(server, wssRealtime) {
  if (process.env.LIVEKIT_URL) return;
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  server.on('upgrade', (req, sock, head) => {
    if (!req.url.startsWith('/rtc')) return;
    wss.handleUpgrade(req, sock, head, (ws) => wss.emit('connection', ws, req));
  });
  wss.on('connection', (ws, req) => {
    const g = lkVerify(new URL(req.url, 'http://x').searchParams.get('access_token'));
    const name = g?.video?.room; const room = name && lkRooms.get(name);
    if (!g || !g.video.roomJoin || !room) { lkSend(ws, { t: 'error', message: 'token inválido ou sala inexistente' }); return ws.close(); }
    if (room.max && room.members.size >= room.max) { lkSend(ws, { t: 'error', message: 'sala cheia' }); return ws.close(); }
    const old = room.members.get(g.sub); if (old) { lkSend(old.ws, { t: 'bye', reason: 2 }); old.ws.close(); }
    const info = { identity: g.sub, name: g.name || g.sub, metadata: g.metadata || '', attributes: {}, tracks: [] };
    const sources = g.video.canPublish ? g.video.canPublishSources || ['camera', 'microphone', 'screen_share', 'screen_share_audio'] : [];
    lkSend(ws, { t: 'joined', room: name, you: { ...info, sources }, participants: [...room.members.values()].map((x) => x.info) });
    room.members.set(g.sub, { ws, info });
    lkCast(room, { t: 'pjoin', p: info }, g.sub);
    ws.on('message', (raw) => {
      let m; try { m = JSON.parse(raw); } catch { return; }
      const id = g.sub;
      if (m.t === 'pub' && m.track && sources.includes(m.track.source)) { info.tracks.push(m.track); lkCast(room, { t: 'pub', identity: id, track: m.track }, id); }
      else if (m.t === 'unpub') { info.tracks = info.tracks.filter((t) => t.sid !== m.sid); lkCast(room, { t: 'unpub', identity: id, sid: m.sid }, id); }
      else if (m.t === 'mute') { const t = info.tracks.find((x) => x.sid === m.sid); if (t) { t.muted = !!m.muted; lkCast(room, { t: 'mute', identity: id, sid: m.sid, muted: t.muted }, id); } }
      else if (m.t === 'attrs' && m.attrs && typeof m.attrs === 'object') { info.attributes = m.attrs; lkCast(room, { t: 'attrs', identity: id, attrs: m.attrs }, id); }
      else if (m.t === 'data' && typeof m.payload === 'string' && m.payload.length < 100000) {
        const out = { t: 'data', from: id, topic: m.topic, payload: m.payload };
        if (Array.isArray(m.to) && m.to.length) for (const to of m.to) { const x = room.members.get(to); if (x) lkSend(x.ws, out); } else lkCast(room, out, id);
      } else if (m.t === 'speaking') {
        room.speaking ||= new Set(); if (m.on) room.speaking.add(id); else room.speaking.delete(id);
        lkCast(room, { t: 'speakers', ids: [...room.speaking] });
      }
    });
    ws.on('close', () => {
      if (room.members.get(g.sub)?.ws !== ws) return;
      room.members.delete(g.sub); room.speaking?.delete(g.sub);
      lkCast(room, { t: 'pleave', identity: g.sub });
    });
  });
}

// ---------------- início ----------------
let server;
if (process.argv.includes('--https')) {
  const dir = path.join(ROOT, 'meet-server/data');
  fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(path.join(dir, 'cert.pem'))) execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout "${dir}/key.pem" -out "${dir}/cert.pem" -days 365 -subj /CN=rafa-meet`, { stdio: 'ignore' });
  server = https.createServer({ key: fs.readFileSync(path.join(dir, 'key.pem')), cert: fs.readFileSync(path.join(dir, 'cert.pem')) }, handler);
} else server = http.createServer(handler);
attachRealtime(server);
attachFakeLiveKit(server);
server.listen(PORT, HOST, () => {
  const proto = process.argv.includes('--https') ? 'https' : 'http';
  console.log(`[meet] Meet Flare local em ${proto}://${HOST === '0.0.0.0' ? 'SEU-IP' : HOST}:${PORT}/meet`);
});
module.exports = { server };
