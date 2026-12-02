// Servidor que imita o Supabase (Auth por código + REST com upsert + RLS por e-mail liberado), em HTTPS local.
import https from 'https';
import { execSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

export async function startMockSupabase(port, allowed) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mocksb-'));
  execSync(`openssl req -x509 -newkey rsa:2048 -nodes -keyout ${dir}/k.pem -out ${dir}/c.pem -days 1 -subj /CN=127.0.0.1 2>/dev/null`);
  const db = { meet_rooms: [], devices: [], learning_events: [], learned_rules: [], rule_history: [], training_runs: [], changes: [], suggestions: [], jobs: [], allowed_emails: allowed.map((email) => ({ email })) };
  const log = [];
  let seq = 1;
  const tok = (email) => 'h.' + Buffer.from(JSON.stringify({ email })).toString('base64url') + '.s';
  const emailOf = (req) => { const a = req.headers.authorization || ''; try { return JSON.parse(Buffer.from(a.split('.')[1], 'base64url').toString()).email; } catch { return null; } };
  const keys = { devices: ['id'], learning_events: ['local_key'], learned_rules: ['user_email', 'key'], suggestions: ['fingerprint'] };
  const srv = https.createServer({ key: fs.readFileSync(`${dir}/k.pem`), cert: fs.readFileSync(`${dir}/c.pem`) }, (req, res) => {
    res.setHeader('access-control-allow-origin', '*');
    res.setHeader('access-control-allow-headers', 'apikey, authorization, content-type, prefer');
    res.setHeader('access-control-allow-methods', 'GET, POST, PATCH, OPTIONS');
    if (req.method === 'OPTIONS') return res.end();
    let body = '';
    req.on('data', (d) => { body += d; });
    req.on('end', () => {
      const u = new URL(req.url, 'https://x');
      const j = body ? JSON.parse(body) : null;
      log.push({ method: req.method, path: u.pathname, body: j });
      const send = (code, obj) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.end(obj === undefined ? '' : JSON.stringify(obj)); };
      if (req.headers.apikey !== 'pk_test') return send(401, { message: 'Invalid API key' });
      if (u.pathname === '/auth/v1/otp') return send(200, {});
      if (u.pathname === '/auth/v1/verify') return j.token === '123456' ? send(200, { access_token: tok(j.email), refresh_token: 'r', expires_in: 3600, user: { email: j.email } }) : send(400, { msg: 'Token has expired or is invalid' });
      if (u.pathname === '/auth/v1/token') return send(200, { access_token: tok('?'), refresh_token: 'r', expires_in: 3600 });
      const m = u.pathname.match(/^\/rest\/v1\/(\w+)$/);
      if (!m || !db[m[1]]) return send(404, { message: 'not found' });
      const t = m[1], email = emailOf(req), ok = email && allowed.includes(email);
      if (req.method === 'GET') {
        let rows = ok ? [...db[t]] : [];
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
          if (t === 'meet_rooms') { r.owner_id = 'u-' + email; r.locked = false; r.ended = false; r.blocked = []; r.created_at = new Date().toISOString(); }
          const k = keys[t];
          const prev = k && db[t].find((x) => k.every((c) => x[c] === r[c]));
          if (prev) { if (t === 'learned_rules' && (prev.label !== r.label || prev.active !== r.active)) db.rule_history.push({ id: seq++, user_email: email, key: r.key, label: r.label, active: r.active, at: new Date().toISOString() }); Object.assign(prev, r); }
          else { const row = { id: r.id || 'id' + seq++, ...r }; db[t].push(row); created.push(row); if (t === 'learned_rules') db.rule_history.push({ id: seq++, user_email: email, key: r.key, label: r.label, active: r.active, at: new Date().toISOString() }); }
        }
        return /return=representation/.test(req.headers.prefer || '') ? send(201, created) : send(201);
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
