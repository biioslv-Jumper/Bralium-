// Edge Function "agent": porta de entrada dos PCs (parear, pegar tarefa, mandar progresso e arquivos, treinos).
// A chave de serviço fica só aqui dentro do Supabase. O PC usa o próprio token (guardado só como hash).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle, HttpError, type Store, type Job, type Device } from './logic.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-agent-token', 'access-control-allow-methods': 'POST, OPTIONS' };
const ok = <T>(r: { data: T; error: unknown }) => { if (r.error) throw r.error; return r.data; };

const store: Store = {
  async pairingByHash(hash) { return ok(await sb.from('device_pairings').select('id, expires_at, used_at, created_by').eq('code_hash', hash).maybeSingle()); },
  async usePairing(id, deviceId) { const d = ok(await sb.from('device_pairings').update({ used_at: new Date().toISOString(), device_id: deviceId }).eq('id', id).is('used_at', null).select('id')); return (d || []).length === 1; },
  async deviceById(id) { return ok(await sb.from('devices').select('id, name, roles, specs').eq('id', id).maybeSingle()) as Device | null; },
  async upsertDevice(d) { ok(await sb.from('devices').upsert(d)); },
  async setToken(deviceId, hash) { ok(await sb.from('device_tokens').upsert({ device_id: deviceId, token_hash: hash, created_at: new Date().toISOString() })); },
  async deviceByTokenHash(hash) {
    const t = ok(await sb.from('device_tokens').select('device_id').eq('token_hash', hash).maybeSingle()) as { device_id: string } | null;
    return t ? (ok(await sb.from('devices').select('id, name, roles, specs').eq('id', t.device_id).maybeSingle()) as Device | null) : null;
  },
  async touchDevice(id, patch) { ok(await sb.from('devices').update(patch).eq('id', id)); },
  async candidateJobs() { return ok(await sb.from('jobs').select('*').eq('status', 'pendente').order('created_at').limit(50)) as Job[]; },
  async claimJob(id, deviceId, now) {
    const d = ok(await sb.from('jobs').update({ status: 'executando', claimed_by: deviceId, started_at: now, updated_at: now, progress: 0 }).eq('id', id).eq('status', 'pendente').select('*')) as Job[];
    return d?.[0] || null;
  },
  async jobById(id) { return ok(await sb.from('jobs').select('*').eq('id', id).maybeSingle()) as Job | null; },
  async updateJob(id, patch) { ok(await sb.from('jobs').update(patch).eq('id', id)); },
  async signedUpload(path) { const d = ok(await sb.storage.from('resultados').createSignedUploadUrl(path, { upsert: true })) as { signedUrl: string; path: string }; return { url: d.signedUrl, path: d.path }; },
  async addChange(row) { ok(await sb.from('changes').insert(row)); },
  async insertTraining(row) { return ok(await sb.from('training_runs').insert(row).select('id').single()) as { id: string }; },
  async dataset(limit) {
    const events = ok(await sb.from('learning_events').select('app, mode, prompt, summary, rating, tags, note, corrections, at').order('at', { ascending: false }).limit(limit)) as Record<string, unknown>[];
    const rules = ok(await sb.from('learned_rules').select('key, label, value, n, explicit').eq('active', true)) as Record<string, unknown>[];
    return { events, rules };
  },
  async updateTraining(id, deviceId, patch) { const d = ok(await sb.from('training_runs').update(patch).eq('id', id).eq('device_id', deviceId).select('id')); return (d || []).length === 1; },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const json = (status: number, obj: unknown) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'content-type': 'application/json' } });
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });
  try {
    const body = await req.json().catch(() => ({}));
    return json(200, await handle(store, body, req.headers.get('x-agent-token')));
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    console.error(e);
    return json(500, { error: 'Erro interno.' });
  }
});
