// Servidor que imita o Supabase (Auth por código + REST com upsert + RLS por e-mail liberado), em HTTPS local.
import https from 'https';
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

export async function startMockSupabase(port, allowed) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mocksb-'));
  execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${dir}/k.pem -out ${dir}/c.pem -days 1 -subj /CN=127.0.0.1 2>/dev/null`);
  const db = { sites: [], site_pages: [], site_posts: [], memories: [], mcp_keys: [], device_pairings: [], device_tokens: [], files: {}, meet_rooms: [], devices: [], learning_events: [], learned_rules: [], rule_history: [], training_runs: [], changes: [], suggestions: [], jobs: [], allowed_emails: allowed.map((email) => ({ email })) };
  const log = [];
  let seq = 1;
  const tok = (email) => 'h.' + Buffer.from(JSON.stringify({ email })).toString('base64url') + '.s';
  const emailOf = (req) => { const a = req.headers.authorization || ''; try { return JSON.parse(Buffer.from(a.split('.')[1], 'base64url').toString()).email; } catch { return null; } };
  const keys = { devices: ['id'], learning_events: ['local_key'], learned_rules: ['user_email', 'key'], suggestions: ['fingerprint'] };
  const srv = https.createServer({ key: fs.readFileSync(`${dir}/k.pem`), cert: fs.readFileSync(`${dir}/c.pem`) }, (req, res) => {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', 'apikey, authorization, content-type, prefer, x-agent-token, x-upsert');
    res.setHeader('access-control-allow-methods', 'GET, POST, PATCH, PUT, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.end();
    const parts = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', async () => {
      const raw = Buffer.concat(parts);
      const u = new URL(req.url, 'https://x');
      // Storage (bucket privado "resultados")
      const up = u.pathname.match(/^\/storage\/v1\/object\/upload\/sign\/resultados\/(.+)$/);
      if (up && req.method === 'PUT') { db.files[decodeURIComponent(up[1])] = { type: req.headers['content-type'], data: raw }; res.setHeader('content-type', 'application/json'); return res.end('{}'); }
      const dl = u.pathname.match(/^\/storage\/v1\/object\/sign\/resultados\/(.+)$/);
      if (dl && req.method === 'GET') { const f = db.files[decodeURIComponent(dl[1])]; if (!f || u.searchParams.get('token') !== 'ok') { res.statusCode = 404; return res.end(); } res.setHeader('content-type', f.type); return res.end(f.data); }
      const body = raw.toString();
      const j = body ? JSON.parse(body) : null;
      log.push({ method: req.method, path: u.pathname, body: j });
      const send = (code, obj) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
      if (u.pathname.startsWith('/functions/v1/mcp')) {
        const { httpHandler } = await import('../supabase/functions/mcp/logic.ts');
        const r = await httpHandler(mcpStore(db), { method: req.method, path: u.pathname, headers: req.headers, body });
        res.writeHead(r.status, r.headers || {}); return res.end(r.body ?? '');
      }
      if (req.headers.apikey !== 'pk_test') return send(401, { message: 'Invalid API key' });
      if (u.pathname === '/functions/v1/agent') {
        const { handle, HttpError } = await import('../supabase/functions/agent/logic.ts');
        try { return send(200, await handle(agentStore(db), j || {}, req.headers['x-agent-token'] || null)); }
        catch (e) { return e instanceof HttpError ? send(e.status, { error: e.message }) : (console.error(e), send(500, { error: 'x' })); }
      }
      if (u.pathname.startsWith('/functions/v1/cerebro')) {
        const ok = !!(emailOf(req) && allowed.includes(emailOf(req)));
        if (!db.cerebroOn) return send(503, { error: { message: 'cérebro universal não configurado' } });
        if (!ok) return send(401, { error: { message: 'Entre na sua conta' } });
        if (/\/v1\/models$/.test(u.pathname)) return send(200, { data: [{ id: 'qwen2.5:7b' }], rafa: { online: ['pc'] } });
        log.push({ method: 'POST', path: 'cerebro-chat', body: JSON.parse(body || '{}') });
        res.writeHead(200, { 'content-type': 'text/event-stream', 'access-control-allow-origin': '*', 'access-control-expose-headers': 'x-rafa-cerebro', 'x-rafa-cerebro': 'pc' });
        res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: 'Olá! Respondi pelo cérebro universal do PC do Rafa.' } }] }) + '\n\n');
        res.write('data: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n');
        return res.end();
      }
      if (u.pathname === '/functions/v1/visao') {
        const { handle, HttpError, configFrom } = await import('../supabase/functions/visao/logic.ts');
        const fakeFetch = async (url, init) => { const b = JSON.parse(init.body); const img = b.messages[0].content[1].image_url.url; log.push({ method: 'POST', path: 'visao-upstream', body: { url, model: b.model } }); return new Response(JSON.stringify({ choices: [{ message: { content: /^data:image\/jpeg;base64,/.test(img) ? `Um quadrado vermelho (nuvem ${b.model}).` : 'sem imagem' } }] }), { status: 200 }); };
        try { return send(200, (await handle({ cfg: db.visionOff ? null : configFrom({ OLLAMA_API_KEY: 'k' }), allowed: async () => !!(emailOf(req) && allowed.includes(emailOf(req))), fetch: fakeFetch }, req.method, body, (req.headers.authorization || '').replace(/^Bearer /, '') || null)).json); }
        catch (e) { return e instanceof HttpError ? send(e.status, { error: e.message }) : (console.error(e), send(500, { error: 'x' })); }
      }
      if (u.pathname === '/functions/v1/web') {
        const { handle, HttpError } = await import('../supabase/functions/web/logic.ts');
        const fakeFetch = async (url, init) => {
          const b = JSON.parse(init.body);
          if (/cota/.test(b.query || '')) return new Response('{}', { status: 429 });
          const out = url.endsWith('web_search')
            ? { results: [{ title: 'Ollama', url: 'https://ollama.com/', content: 'Ollama roda modelos de IA no seu computador. Consulta: ' + b.query }, { title: 'Docs', url: 'https://docs.ollama.com/', content: 'Documentação' }, { title: 'ruim', url: 'javascript:alert(1)', content: 'x' }] }
            : { title: 'Página', content: 'Conteúdo da página ' + b.url, links: ['https://a.com'] };
          return new Response(JSON.stringify(out), { status: 200 });
        };
        try { return send(200, await handle({ key: 'k', allowed: async () => !!(emailOf(req) && allowed.includes(emailOf(req))), fetch: fakeFetch }, j || {}, (req.headers.authorization || '').replace(/^Bearer /, '') || null)); }
        catch (e) { return e instanceof HttpError ? send(e.status, { error: e.message }) : (console.error(e), send(500, { error: 'x' })); }
      }
      if (dl && req.method === 'POST') {
        if (!(emailOf(req) && allowed.includes(emailOf(req)))) return send(400, { message: 'not allowed' });
        return send(200, { signedURL: `/object/sign/resultados/${dl[1]}?token=ok` });
      }
      if (u.pathname === '/auth/v1/otp') return send(200, {});
      if (u.pathname === '/auth/v1/verify') return j.token === '123456' ? send(200, { access_token: tok(j.email), refresh_token: 'r', expires_in: 3600, user: { email: j.email } }) : send(400, { msg: 'Token has expired or is invalid' });
      if (u.pathname === '/auth/v1/token') return send(200, { access_token: tok('?'), refresh_token: 'r', expires_in: 3600 });
      if (u.pathname === '/rest/v1/rpc/memory_search') { // igual à função do banco: qualquer palavra (>=3 letras), só do dono
        const email = emailOf(req); if (!(email && allowed.includes(email))) return send(403, { message: 'permission denied' });
        const ws = String(j?.q || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);
        const hits = db.memories.filter((r) => r.owner === email && ws.some((w) => r.content.toLowerCase().includes(w.slice(0, Math.max(3, w.length - 2)))));
        return send(200, hits.slice(0, j?.n || 6));
      }
      // construtor de sites: regras iguais às da migração 007 (público vê o publicado; qualquer conta mexe só no que é dela)
      const st = u.pathname.match(/^\/rest\/v1\/(sites|site_pages|site_posts)$/);
      if (st) {
        const t = st[1], me = (emailOf(req) || '').toLowerCase();
        const site = (id) => db.sites.find((x) => x.id === id);
        const mine = (r) => !!me && (t === 'sites' ? r.owner === me : site(r.site_id)?.owner === me);
        const visible = (r) => mine(r) || (t === 'sites' ? r.published : t === 'site_pages' ? !!site(r.site_id)?.published : (r.status === 'publicado' && r.publish_at <= new Date().toISOString() && !!site(r.site_id)?.published));
        const filt = (r) => [...u.searchParams].every(([k, v]) => {
          if (['select', 'order', 'limit', 'on_conflict'].includes(k)) return true;
          const [op, ...rest] = v.split('.'); const val = decodeURIComponent(rest.join('.'));
          if (op === 'eq') return String(r[k]).toLowerCase() === val.toLowerCase();
          if (op === 'lte') return String(r[k]) <= val;
          return true;
        });
        if (req.method === 'GET') {
          let rows = db[t].filter((r) => visible(r) && filt(r));
          const order = u.searchParams.get('order'); if (order) { const [col, dir] = order.split('.'); rows.sort((a, b) => String(a[col] ?? '').localeCompare(String(b[col] ?? '')) * (dir === 'desc' ? -1 : 1)); }
          return send(200, rows.slice(0, Number(u.searchParams.get('limit') || 1e9)));
        }
        if (!me) return send(401, { message: 'JWT required' });
        if (req.method === 'POST') {
          const out = []; const keys2 = (u.searchParams.get('on_conflict') || '').split(',').filter(Boolean);
          for (const r0 of [].concat(j)) {
            const r = { ...r0 };
            if (t === 'sites') { if (db.sites.some((x) => x.slug === r.slug)) return send(409, { message: 'duplicate key value violates unique constraint "sites_slug_key"' }); Object.assign(r, { id: 'site' + seq++, owner: me, published: true, created_at: new Date().toISOString() }); }
            else if (!mine(r)) return send(403, { message: 'new row violates row-level security policy for table "' + t + '"' });
            if (t === 'site_posts') { r.status = r.status || 'publicado'; r.publish_at = r.publish_at || new Date().toISOString(); }
            const prev = keys2.length && db[t].find((x) => keys2.every((k) => x[k] === r[k]));
            if (prev) Object.assign(prev, r); else { r.id = r.id || 'r' + seq++; db[t].push(r); out.push(r); }
          }
          return /return=representation/.test(req.headers.prefer || '') ? send(201, out) : send(201);
        }
        if (req.method === 'PATCH') { db[t].filter((r) => mine(r) && filt(r)).forEach((r) => Object.assign(r, j)); return send(204); }
        if (req.method === 'DELETE') { db[t] = db[t].filter((r) => !(mine(r) && filt(r))); return send(204); }
      }
      const m = u.pathname.match(/^\/rest\/v1\/(\w+)$/);
      if (!m || !db[m[1]]) return send(404, { message: 'not found' });
      const t = m[1], email = emailOf(req), ok = email && allowed.includes(email);
      if (req.method === 'GET') {
        let rows = ok ? [...db[t]].filter((r) => t !== 'memories' || r.owner === email) : [];
        const order = u.searchParams.get('order');
        if (order) { const [col, dir] = order.split('.'); rows.sort((a, b) => String(a[col] ?? '').localeCompare(String(b[col] ?? '')) * (dir === 'desc' ? -1 : 1)); }
        return send(200, rows.slice(0, Number(u.searchParams.get('limit') || 1e9)));
      }
      if (!ok) return send(403, { message: 'new row violates row-level security policy for table "' + t + '"' });
      if (req.method === 'POST') {
        const created = [];
        for (const r0 of [].concat(j)) {
          const r = { ...r0 };
          if (['learning_events', 'learned_rules', 'changes', 'jobs'].includes(t) && !r.user_email) r.user_email = email;
          if (t === 'changes') { r.id = seq++; r.at = r.at || new Date().toISOString(); }
          if (t === 'suggestions') { r.id = r.id || 's' + seq++; r.at = new Date().toISOString(); }
          if (t === 'jobs') { r.id = r.id || 'job' + seq++; r.created_at = new Date().toISOString(); r.created_by = email; }
          if (t === 'memories') { r.owner = email; r.created_at = r.updated_at = new Date().toISOString(); if (db.memories.some((x) => x.owner === email && x.content.toLowerCase() === r.content.toLowerCase())) continue; }
          if (t === 'mcp_keys') { r.id = 'key' + seq++; r.created_by = email; r.created_at = new Date().toISOString(); r.revoked = false; r.last_used_at = null; }
          if (t === 'device_pairings') { r.id = 'pair' + seq++; r.created_by = email; r.created_at = new Date().toISOString(); r.expires_at = new Date(Date.now() + 900000).toISOString(); r.used_at = null; }
          if (t === 'meet_rooms') { r.owner_id = 'u-' + email; r.locked = false; r.ended = false; r.blocked = []; r.created_at = new Date().toISOString(); }
          const k = keys[t];
          const prev = k && db[t].find((x) => k.every((c) => x[c] === r[c]));
          if (prev) { if (t === 'learned_rules' && (prev.label !== r.label || prev.active !== r.active)) db.rule_history.push({ id: seq++, user_email: email, key: r.key, label: r.label, active: r.active, at: new Date().toISOString() }); Object.assign(prev, r); }
          else { const row = { id: r.id || 'id' + seq++, ...r }; db[t].push(row); created.push(row); if (t === 'learned_rules') db.rule_history.push({ id: seq++, user_email: email, key: r.key, label: r.label, active: r.active, at: new Date().toISOString() }); }
        }
        return /return=representation/.test(req.headers.prefer || '') ? send(201, created) : send(201);
      }
      if (req.method === 'DELETE') {
        const [col, cond] = [...u.searchParams][0]; const val = decodeURIComponent(cond.replace(/^eq\./, ''));
        db[t] = db[t].filter((r) => String(r[col]) !== val);
        return send(204);
      }
      if (req.method === 'PATCH') {
        const f = [...u.searchParams].find(([k2]) => k2 !== 'select');
        const [col, cond] = f; const val = cond.replace(/^eq\./, '');
        for (const r of db[t]) if (String(r[col]) === val) Object.assign(r, j);
        return send(204);
      }
      send(405, {});
    });
  });
  await new Promise((r) => srv.listen(port, '127.0.0.1', r));
  return { db, log, url: `https://127.0.0.1:${port}`, close: () => srv.close() };
}

// Mesmo "banco" visto pela Edge Function do agente (chave de serviço)
function agentStore(db) {
  let n = 1000;
  return {
    async pairingByHash(h) { return db.device_pairings.find((p) => p.code_hash === h) || null; },
    async usePairing(id, dev) { const p = db.device_pairings.find((x) => x.id === id); if (!p || p.used_at) return false; p.used_at = new Date().toISOString(); p.device_id = dev; return true; },
    async deviceById(id) { return db.devices.find((d) => d.id === id) || null; },
    async upsertDevice(d) { const i = db.devices.findIndex((x) => x.id === d.id); if (i >= 0) Object.assign(db.devices[i], d); else db.devices.push(d); },
    async setToken(dev, h) { db.device_tokens = db.device_tokens.filter((t) => t.device_id !== dev); db.device_tokens.push({ device_id: dev, token_hash: h, created_at: new Date().toISOString() }); },
    async deviceByTokenHash(h) { const t = db.device_tokens.find((x) => x.token_hash === h); return t ? db.devices.find((d) => d.id === t.device_id) || null : null; },
    async touchDevice(id, patch) { Object.assign(db.devices.find((d) => d.id === id), patch); },
    async candidateJobs() { return db.jobs.filter((j) => j.status === 'pendente').map((j) => ({ needs_confirmation: false, confirmed_at: null, device_id: null, claimed_by: null, ...j })); },
    async claimJob(id, dev, now) { const j = db.jobs.find((x) => x.id === id); if (!j || j.status !== 'pendente') return null; Object.assign(j, { status: 'executando', claimed_by: dev, started_at: now, progress: 0 }); return { ...j }; },
    async jobById(id) { const j = db.jobs.find((x) => x.id === id); return j ? { ...j } : null; },
    async updateJob(id, patch) { Object.assign(db.jobs.find((x) => x.id === id), patch); },
    async signedUpload(p) { return { url: `/object/upload/sign/resultados/${p}?token=t${n++}`, path: p }; },
    async addChange(r) { db.changes.push({ id: n++, at: new Date().toISOString(), ...r }); },
    async insertTraining(r) { const row = { id: 'tr' + n++, ...r }; db.training_runs.push(row); return { id: row.id }; },
    async dataset(limit) { return { events: db.learning_events.slice(-limit), rules: db.learned_rules.filter((r) => r.active !== false) }; },
    async updateTraining(id, dev, patch) { const r = db.training_runs.find((x) => x.id === id && x.device_id === dev); if (!r) return false; Object.assign(r, patch); return true; },
  };
}

function mcpStore(db) {
  let n = 5000;
  return {
    async keyByHash(h) { return db.mcp_keys.find((k) => k.key_hash === h) || null; },
    async touchKey(id) { db.mcp_keys.find((k) => k.id === id).last_used_at = new Date().toISOString(); },
    async devices() { return db.devices; },
    async jobs(limit, status) { return db.jobs.filter((j) => !status || j.status === status).slice(-limit).reverse(); },
    async jobById(id) { return db.jobs.find((j) => j.id === id) || null; },
    async createJob(row) { const j = { id: 'job' + n++, created_at: new Date().toISOString(), ...row }; db.jobs.push(j); return { id: j.id }; },
    async signedUrl(p) { return `/object/sign/resultados/${p}?token=ok`; },
    async rules() { return db.learned_rules; },
    async events(l) { return db.learning_events.slice(-l); },
    async runs(l) { return db.training_runs.slice(-l); },
    async addSuggestion(r) { db.suggestions.push({ id: 's' + n++, at: new Date().toISOString(), status: 'aberta', ...r }); },
    async addChange(r) { db.changes.push({ id: n++, at: new Date().toISOString(), ...r }); },
  };
}
