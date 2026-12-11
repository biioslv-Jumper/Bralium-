// Edge Function "livekit-token": ingresso para as chamadas do Meet Flare + moderação.
// Segredos (Supabase → Edge Functions → Secrets): LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { handle, HttpError, lkCall, type Deps, type RoomRow } from './logic.ts';

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-user-token', 'access-control-allow-methods': 'POST, OPTIONS' };
const env = { url: Deno.env.get('LIVEKIT_URL'), key: Deno.env.get('LIVEKIT_API_KEY'), secret: Deno.env.get('LIVEKIT_API_SECRET') };

const deps: Deps = {
  env,
  async room(id) { const r = await sb.from('meet_rooms').select('id, name, owner_id, locked, ended, blocked, settings').eq('id', id).maybeSingle(); if (r.error) throw r.error; return r.data as RoomRow | null; },
  async user(jwt) {
    const r = await sb.auth.getUser(jwt);
    if (r.error || !r.data.user) return null;
    const u = r.data.user, m = (u.user_metadata || {}) as Record<string, unknown>;
    return { id: u.id, email: u.email || '', name: typeof m.name === 'string' ? m.name : (u.email || '').split('@')[0], avatar: typeof m.avatar === 'string' && m.avatar.length < 200 ? m.avatar : null };
  },
  async setRoom(id, patch) { const r = await sb.from('meet_rooms').update(patch).eq('id', id); if (r.error) throw r.error; },
  lk: (method, body, token) => lkCall(env.url!, method, body, token),
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const json = (status: number, obj: unknown) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'content-type': 'application/json' } });
  if (req.method !== 'POST') return json(405, { error: 'Use POST.' });
  try {
    const body = await req.json().catch(() => ({}));
    // o token do usuário (quando logado) vem no Authorization
    const auth = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const bearer = auth.split('.').length === 3 ? auth : null; // só JWT de usuário (a chave pública não é JWT)
    return json(200, await handle(deps, body, bearer));
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { error: e.message });
    console.error(e);
    return json(500, { error: 'Erro interno no servidor de vídeo.' });
  }
});
