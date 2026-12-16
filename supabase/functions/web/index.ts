// Edge Function "web": pesquisa e leitura de páginas para o Rafa AI (segredo: OLLAMA_API_KEY).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle, HttpError, type Deps } from './logic.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const deps: Deps = {
  key: Deno.env.get('OLLAMA_API_KEY'),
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
  const json = (status: number, obj: unknown) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'content-type': 'application/json' } });
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });
  try {
    const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    return json(200, await handle(deps, await req.json().catch(() => ({})), auth.split('.').length === 3 ? auth : null));
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    console.error(e);
    return json(500, { error: 'Erro interno na pesquisa.' });
  }
});
