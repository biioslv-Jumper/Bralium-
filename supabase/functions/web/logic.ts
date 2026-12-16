// Pesquisa na web do Rafa AI: usa a API de busca do Ollama (conta grátis) com a chave guardada só no servidor.
// Só quem está logado e liberado (allowed_emails) pode usar — a cota da chave é sua.
export class HttpError extends Error { status: number; constructor(status: number, msg: string) { super(msg); this.status = status; } }
export interface Deps {
  key?: string;
  allowed(jwt: string): Promise<boolean>;
  fetch: typeof fetch;
}
export interface Result { title: string; url: string; content: string }

const clean = (s: unknown, n: number) => (typeof s === 'string' ? s.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n) : '');
const isHttp = (u: string) => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:'; } catch { return false; } };

async function call(d: Deps, path: string, body: Record<string, unknown>) {
  const r = await d.fetch(`https://ollama.com/api/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${d.key}` }, body: JSON.stringify(body) });
  const t = await r.text();
  if (r.status === 401 || r.status === 403) throw new HttpError(502, 'A chave do Ollama (OLLAMA_API_KEY) foi recusada. Gere outra em ollama.com/settings/keys.');
  if (r.status === 429) throw new HttpError(429, 'Limite de pesquisas do Ollama atingido por agora. Tente de novo mais tarde.');
  if (!r.ok) throw new HttpError(502, `A pesquisa falhou (${r.status}).`);
  try { return JSON.parse(t); } catch { throw new HttpError(502, 'Resposta inválida da pesquisa.'); }
}

export async function handle(d: Deps, body: Record<string, unknown>, bearer: string | null) {
  if (!d.key) throw new HttpError(503, 'A pesquisa na web ainda não foi configurada: falta OLLAMA_API_KEY nos segredos do Supabase.');
  if (!bearer || !(await d.allowed(bearer))) throw new HttpError(401, 'Entre na sua conta (botão "Entrar") para pesquisar na web.');
  const action = clean(body.action, 10) || 'search';
  if (action === 'search') {
    const query = clean(body.query, 300);
    if (!query) throw new HttpError(400, 'Faltou o que pesquisar.');
    const max = Math.max(1, Math.min(8, Number(body.max) || 5));
    const j = await call(d, 'web_search', { query, max_results: max }) as { results?: Result[] };
    const results = (j.results || []).filter((x) => isHttp(x.url)).slice(0, max).map((x) => ({ title: clean(x.title, 200) || x.url, url: x.url, content: clean(x.content, 1500) }));
    return { query, results };
  }
  if (action === 'fetch') {
    const url = clean(body.url, 2000);
    if (!isHttp(url)) throw new HttpError(400, 'Endereço inválido.');
    const j = await call(d, 'web_fetch', { url }) as { title?: string; content?: string; links?: string[] };
    return { url, title: clean(j.title, 200) || url, content: clean(j.content, 8000), links: (j.links || []).filter(isHttp).slice(0, 15) };
  }
  throw new HttpError(400, 'Ação desconhecida.');
}
