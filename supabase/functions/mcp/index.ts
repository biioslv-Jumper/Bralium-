// Edge Function "mcp": conector MCP do Rafa AI para o Claude. A chave de serviço só existe aqui dentro.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { httpHandler, type McpStore, type KeyRow } from './logic.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const ok = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };

const store: McpStore = {
  async keyByHash(hash) { return ok(await sb.from('mcp_keys').select('id, created_by, revoked, label').eq('key_hash', hash).maybeSingle()) as KeyRow | null; },
  async touchKey(id) { ok(await sb.from('mcp_keys').update({ last_used_at: new Date().toISOString() }).eq('id', id)); },
  async devices() { return ok(await sb.from('devices').select('id, name, kind, roles, specs, status, last_seen').order('last_seen', { ascending: false, nullsFirst: false })) as Record<string, any>[]; },
  async jobs(limit, status) { let q = sb.from('jobs').select('id, kind, status, progress, device_id, claimed_by, payload, created_at').order('created_at', { ascending: false }).limit(limit); if (status) q = q.eq('status', status); return ok(await q) as Record<string, any>[]; },
  async jobById(id) { return ok(await sb.from('jobs').select('*').eq('id', id).maybeSingle()) as Record<string, any> | null; },
  async createJob(row) { return ok(await sb.from('jobs').insert(row).select('id').single()) as { id: string }; },
  async signedUrl(path) { const d = ok(await sb.storage.from('resultados').createSignedUrl(path, 3600)) as { signedUrl: string }; return d.signedUrl; },
  async rules() { return ok(await sb.from('learned_rules').select('key, label, value, n, explicit').eq('active', true).order('n', { ascending: false })) as Record<string, any>[]; },
  async events(limit) { return ok(await sb.from('learning_events').select('app, mode, prompt, rating, tags, note, at').order('at', { ascending: false }).limit(limit)) as Record<string, any>[]; },
  async runs(limit) { return ok(await sb.from('training_runs').select('*').order('started_at', { ascending: false }).limit(limit)) as Record<string, any>[]; },
  async addSuggestion(row) { ok(await sb.from('suggestions').upsert(row, { onConflict: 'fingerprint', ignoreDuplicates: true })); },
  async addChange(row) { ok(await sb.from('changes').insert(row)); },
};

Deno.serve(async (req) => {
  const u = new URL(req.url);
  try {
    const r = await httpHandler(store, { method: req.method, path: u.pathname, headers: Object.fromEntries(req.headers), body: req.method === 'POST' ? await req.text() : '' });
    return new Response(r.body ?? null, { status: r.status, headers: r.headers });
  } catch (e) {
    console.error(e);
    return new Response(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32603, message: 'Erro interno' } }), { status: 500, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  }
});
