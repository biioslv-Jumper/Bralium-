// Edge Function: devolve os servidores ICE (STUN + TURN) para o Rafa Meet.
// As credenciais do TURN ficam nos SECRETS do Supabase, nunca no código nem no app.
// Opções (defina só uma):
//   CLOUDFLARE_TURN_KEY_ID + CLOUDFLARE_TURN_API_TOKEN  → credenciais temporárias (recomendado)
//   METERED_DOMAIN + METERED_API_KEY                     → credenciais do Metered
//   TURN_URLS + TURN_USERNAME + TURN_CREDENTIAL          → servidor próprio (ex.: coturn)
const STUN = { urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info', 'content-type': 'application/json' };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  const servers: unknown[] = [STUN];
  try {
    const cfId = Deno.env.get('CLOUDFLARE_TURN_KEY_ID'), cfTok = Deno.env.get('CLOUDFLARE_TURN_API_TOKEN');
    const mDom = Deno.env.get('METERED_DOMAIN'), mKey = Deno.env.get('METERED_API_KEY');
    if (cfId && cfTok) {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${cfId}/credentials/generate-ice-servers`, {
        method: 'POST', headers: { authorization: `Bearer ${cfTok}`, 'content-type': 'application/json' }, body: JSON.stringify({ ttl: 6 * 3600 }),
      });
      const j = await r.json();
      const list = Array.isArray(j.iceServers) ? j.iceServers : j.iceServers ? [j.iceServers] : [];
      servers.push(...list);
    } else if (mDom && mKey) {
      const r = await fetch(`https://${mDom}/api/v1/turn/credentials?apiKey=${encodeURIComponent(mKey)}`);
      servers.push(...(await r.json()));
    } else if (Deno.env.get('TURN_URLS')) {
      servers.push({ urls: Deno.env.get('TURN_URLS')!.split(','), username: Deno.env.get('TURN_USERNAME'), credential: Deno.env.get('TURN_CREDENTIAL') });
    }
  } catch (e) {
    console.error('TURN indisponível', e);
  }
  return new Response(JSON.stringify({ iceServers: servers }), { headers: { ...cors, 'cache-control': 'no-store' } });
});
