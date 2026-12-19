// "cerebro": o cérebro UNIVERSAL do Rafa AI. Quem usa o site não precisa configurar nada:
//   1º o PC do Rafa (placa de vídeo), pelo "porteiro" do PC exposto no Tailscale Funnel (PC_BRAIN_URL + PC_BRAIN_TOKEN);
//   2º se o PC estiver desligado/ocupado/fora do ar, a nuvem do Ollama (OLLAMA_API_KEY, modelo CLOUD_MODEL).
// Fala a língua do Ollama (API compatível com a OpenAI). Só quem está logado e liberado pode usar.
// As chaves ficam só no servidor. A resposta diz quem respondeu no cabeçalho x-rafa-cerebro: "pc" ou "nuvem".
export class HttpError extends Error { status: number; constructor(status: number, msg: string) { super(msg); this.status = status; } }
export interface Deps {
  key?: string;                         // OLLAMA_API_KEY (nuvem)
  pc?: { url: string; token: string };  // porteiro do PC
  cloudModel?: string;                  // modelo da nuvem quando o PC não responde (padrão gpt-oss:120b)
  pcTimeoutMs?: number;                 // quanto esperar o PC começar a responder (padrão 25 s: o modelo pode estar carregando)
  allowed(jwt: string): Promise<boolean>;
  /** Quem é (para o limite diário). Sem isso, só entra quem está liberado. */
  who?(jwt: string): Promise<{ email: string; liberado: boolean } | null>;
  /** Conta 1 uso de hoje e devolve quantos ainda restam (-1 = acabou). */
  useQuota?(email: string, limit: number): Promise<number>;
  freeLimit?: number;                   // mensagens por dia para quem não está liberado (padrão 30)
  fetch: typeof fetch;
}
const UP = 'https://ollama.com/v1';

export function pcFrom(url?: string, token?: string): Deps['pc'] {
  const u = (url || '').trim().replace(/\/+$/, '');
  if (!u || !token || !/^https:\/\//.test(u)) return undefined;
  return { url: u, token };
}

async function withTimeout(f: typeof fetch, url: string, init: RequestInit, ms: number): Promise<Response> {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try { return await f(url, { ...init, signal: ac.signal }); } finally { clearTimeout(t); }
}

const sse = (r: Response, who: 'pc' | 'nuvem', restam: number | null = null) => new Response(r.body, { status: 200, headers: { 'content-type': r.headers.get('content-type') || 'text/event-stream', 'cache-control': 'no-cache', 'x-rafa-cerebro': who, ...(restam != null ? { 'x-rafa-restam': String(restam) } : {}) } });

export async function handle(d: Deps, method: string, path: string, body: string | null, bearer: string | null): Promise<Response> {
  if (!d.key && !d.pc) throw new HttpError(503, 'O cérebro universal ainda não foi configurado: falta PC_BRAIN_URL/PC_BRAIN_TOKEN (PC) ou OLLAMA_API_KEY (nuvem) nos segredos do Supabase.');
  if (!bearer) throw new HttpError(401, 'Entre na sua conta (botão "Entrar") para usar a IA.');
  let quem: { email: string; liberado: boolean } | null;
  if (d.who) quem = await d.who(bearer);
  else quem = (await d.allowed(bearer)) ? { email: '', liberado: true } : null;
  if (!quem || (!quem.liberado && !d.useQuota)) throw new HttpError(401, 'Entre na sua conta (botão "Entrar") com um e-mail liberado para usar a IA.');
  let restam: number | null = null;
  const cloudAuth = { authorization: `Bearer ${d.key}` };
  const pcAuth = d.pc ? { 'x-rafa-token': d.pc.token } : {};
  const pcMs = d.pcTimeoutMs ?? 25000;

  if (/\/v1\/models\/?$/.test(path)) {
    const ids = new Set<string>(); const quem: string[] = [];
    if (d.pc) {
      try { const r = await withTimeout(d.fetch, `${d.pc.url}/v1/models`, { headers: pcAuth }, 5000); if (r.ok) { for (const m of ((await r.json()).data || [])) ids.add(m.id); quem.push('pc'); } } catch { /* PC desligado */ }
    }
    if (d.key) {
      try { const r = await d.fetch(`${UP}/models`, { headers: cloudAuth }); if (r.ok) { for (const m of ((await r.json()).data || [])) ids.add(m.id); quem.push('nuvem'); } } catch { /* nuvem fora */ }
    }
    if (!quem.length) throw new HttpError(502, 'Nem o PC nem a nuvem do Ollama responderam agora.');
    return new Response(JSON.stringify({ object: 'list', data: [...ids].map((id) => ({ id, object: 'model' })), rafa: { online: quem } }), { status: 200, headers: { 'content-type': 'application/json', 'x-rafa-cerebro': quem.join(',') } });
  }

  if (/\/v1\/chat\/completions\/?$/.test(path) && method === 'POST') {
    let j: Record<string, unknown>;
    try { j = JSON.parse(body || '{}'); } catch { throw new HttpError(400, 'Pedido inválido.'); }
    if (typeof j.model !== 'string' || !/^[\w.:/-]{1,80}$/.test(j.model)) throw new HttpError(400, 'Modelo inválido.');
    if (!Array.isArray(j.messages) || !j.messages.length || j.messages.length > 200) throw new HttpError(400, 'Conversa inválida.');
    if ((body || '').length > 900_000) throw new HttpError(413, 'Conversa grande demais.');
    if (!quem.liberado) {
      const limit = d.freeLimit ?? 30;
      restam = await d.useQuota!(quem.email, limit);
      if (restam < 0) throw new HttpError(429, `Você usou as ${limit} mensagens grátis de hoje. Volte amanhã — ou peça ao dono da IA para liberar o seu e-mail.`);
    }
    let pcErr = '';
    // 1º o PC
    if (d.pc) {
      try {
        const r = await withTimeout(d.fetch, `${d.pc.url}/v1/chat/completions`, { method: 'POST', headers: { ...pcAuth, 'content-type': 'application/json' }, body: JSON.stringify(j) }, pcMs);
        if (r.ok && r.body) return sse(r, 'pc', restam);
        pcErr = r.status === 404 ? `o PC não tem o modelo "${j.model}"` : `o PC respondeu ${r.status}`;
      } catch (e) { pcErr = (e as Error).name === 'AbortError' ? 'o PC demorou demais' : 'o PC está desligado ou fora do ar'; }
    }
    // 2º a nuvem
    if (!d.key) throw new HttpError(502, `Não deu para usar o PC (${pcErr}) e a nuvem não está configurada.`);
    const cj = d.pc ? { ...j, model: d.cloudModel || 'gpt-oss:120b' } : j; // modelo do PC (ex.: qwen2.5:7b) não existe na nuvem
    const r = await d.fetch(`${UP}/chat/completions`, { method: 'POST', headers: { ...cloudAuth, 'content-type': 'application/json' }, body: JSON.stringify(cj) });
    if (r.status === 401 || r.status === 403) throw new HttpError(502, 'A chave do Ollama (OLLAMA_API_KEY) foi recusada.');
    if (r.status === 404) throw new HttpError(404, `O modelo "${cj.model}" não existe na nuvem do Ollama.`);
    if (r.status === 429) throw new HttpError(429, `Limite de uso da nuvem do Ollama atingido por agora${pcErr ? ` (e ${pcErr})` : ''}. Tente mais tarde ou ligue o PC.`);
    if (!r.ok || !r.body) throw new HttpError(502, `A nuvem do Ollama respondeu ${r.status}.`);
    return sse(r, 'nuvem', restam);
  }
  throw new HttpError(404, 'Caminho desconhecido.');
}
