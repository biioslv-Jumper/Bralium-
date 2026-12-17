// Edge Function "cerebro": cérebro universal do Rafa AI — 1º o PC (segredos PC_BRAIN_URL + PC_BRAIN_TOKEN), 2º a nuvem do Ollama
// (OLLAMA_API_KEY; modelo CLOUD_MODEL, padrão gpt-oss:120b). Endereço para o chat:
//   https://<projeto>.supabase.co/functions/v1/cerebro   (o chat chama /v1/models e /v1/chat/completions por baixo)
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle, HttpError, pcFrom, type Deps } from './logic.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-expose-headers': 'x-rafa-cerebro' };
const deps: Deps = {
  key: Deno.env.get('OLLAMA_API_KEY'),
  pc: pcFrom(Deno.env.get('PC_BRAIN_URL'), Deno.env.get('PC_BRAIN_TOKEN')),
  cloudModel: Deno.env.get('CLOUD_MODEL') || undefined,
  async allowed(jwt) {
    const u = await sb.auth.getUser(jwt);
    const email = u.data.user?.email;
    if (u.error || !email) return false;
    const r = await sb.from('allowed_emails').select('email').ilike('email', email.replace(/[%_\\]/g, (c) => '\\' + c)).maybeSingle();
    return !r.error && !!r.data;
  },
  fetch: (...a) => fetch(...a),
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  try {
    const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const r = await handle(deps, req.method, new URL(req.url).pathname, req.method === 'POST' ? await req.text() : null, auth.split('.').length === 3 ? auth : null);
    const h = new Headers(r.headers); for (const [k, v] of Object.entries(cors)) h.set(k, v);
    return new Response(r.body, { status: r.status, headers: h });
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    if (!(e instanceof HttpError)) console.error(e);
    return new Response(JSON.stringify({ error: { message: e instanceof HttpError ? e.message : 'Erro interno no cérebro.' } }), { status, headers: { ...cors, 'content-type': 'application/json' } });
  }
});
