// "cerebro": a reserva do Rafa AI na NUVEM DO OLLAMA, para quando o PC estiver desligado.
// Fala a mesma língua do Ollama do PC (API compatível com a OpenAI) e repassa para https://ollama.com/v1
// com a chave OLLAMA_API_KEY, que fica só no servidor. Só quem está logado e liberado pode usar.
export class HttpError extends Error { status: number; constructor(status: number, msg: string) { super(msg); this.status = status; } }
export interface Deps { key?: string; allowed(jwt: string): Promise<boolean>; fetch: typeof fetch }
const UP = 'https://ollama.com/v1';

export async function handle(d: Deps, method: string, path: string, body: string | null, bearer: string | null): Promise<Response> {
  if (!d.key) throw new HttpError(503, 'A reserva na nuvem ainda não foi configurada: falta OLLAMA_API_KEY nos segredos do Supabase.');
  if (!bearer || !(await d.allowed(bearer))) throw new HttpError(401, 'Entre na sua conta (botão "Entrar") para usar o cérebro reserva na nuvem.');
  const auth = { authorization: `Bearer ${d.key}` };
  if (/\/v1\/models\/?$/.test(path)) {
    const r = await d.fetch(`${UP}/models`, { headers: auth });
    if (!r.ok) throw new HttpError(502, `A nuvem do Ollama respondeu ${r.status}.`);
    return new Response(await r.text(), { status: 200, headers: { 'content-type': 'application/json' } });
  }
  if (/\/v1\/chat\/completions\/?$/.test(path) && method === 'POST') {
    let j: Record<string, unknown>;
    try { j = JSON.parse(body || '{}'); } catch { throw new HttpError(400, 'Pedido inválido.'); }
    if (typeof j.model !== 'string' || !/^[\w.:/-]{1,80}$/.test(j.model)) throw new HttpError(400, 'Modelo inválido.');
    if (!Array.isArray(j.messages) || !j.messages.length || j.messages.length > 200) throw new HttpError(400, 'Conversa inválida.');
    if ((body || '').length > 900_000) throw new HttpError(413, 'Conversa grande demais para a reserva.');
    const r = await d.fetch(`${UP}/chat/completions`, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(j) });
    if (r.status === 401 || r.status === 403) throw new HttpError(502, 'A chave do Ollama (OLLAMA_API_KEY) foi recusada.');
    if (r.status === 404) throw new HttpError(404, `O modelo "${j.model}" não existe na nuvem do Ollama. Use "Testar reserva" para ver a lista.`);
    if (r.status === 429) throw new HttpError(429, 'Limite de uso da nuvem do Ollama atingido por agora (plano grátis). Tente mais tarde ou ligue o PC.');
    if (!r.ok || !r.body) throw new HttpError(502, `A nuvem do Ollama respondeu ${r.status}.`);
    return new Response(r.body, { status: 200, headers: { 'content-type': r.headers.get('content-type') || 'text/event-stream', 'cache-control': 'no-cache' } });
  }
  throw new HttpError(404, 'Caminho desconhecido.');
}
