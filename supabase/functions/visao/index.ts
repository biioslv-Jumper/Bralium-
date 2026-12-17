// Edge Function "visao": descreve imagens pela nuvem. POST { imageBase64, mimeType?, prompt? } → { description, model }
import { createClient } from 'npm:@supabase/supabase-js@2';
import { configFrom, handle, HttpError, type Deps } from './logic.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type', 'access-control-allow-methods': 'POST, OPTIONS' };
const deps: Deps = {
  cfg: configFrom({
    VISION_BASE_URL: Deno.env.get('VISION_BASE_URL'), VISION_API_KEY: Deno.env.get('VISION_API_KEY'), VISION_MODEL: Deno.env.get('VISION_MODEL'),
    VISION_TIMEOUT_MS: Deno.env.get('VISION_TIMEOUT_MS'), OLLAMA_API_KEY: Deno.env.get('OLLAMA_API_KEY'),
  }),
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
  const json = (status: number, x: unknown) => new Response(JSON.stringify(x), { status, headers: { ...cors, 'content-type': 'application/json' } });
  try {
    const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const r = await handle(deps, req.method, req.method === 'POST' ? await req.text() : null, auth.split('.').length === 3 ? auth : null);
    return json(r.status, r.json);
  } catch (e) {
    if (!(e instanceof HttpError)) console.error(e);
    return json(e instanceof HttpError ? e.status : 500, { error: e instanceof HttpError ? e.message : 'Erro interno na visão.' });
  }
});
