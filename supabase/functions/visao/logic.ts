// "visao": o Rafa AI enxerga imagens pela NUVEM, sem precisar do modelo de visão (gemma3:4b) no PC.
// Baseado no visionService.js do Rafa. Fala com qualquer API de visão compatível com a OpenAI.
// Configuração (segredos do Supabase, nunca no navegador):
//   VISION_BASE_URL + VISION_API_KEY + VISION_MODEL  → usa esse serviço (têm prioridade)
//   senão, OLLAMA_API_KEY                            → nuvem do Ollama (https://ollama.com/v1), modelo VISION_MODEL ou qwen3-vl:235b
//   VISION_TIMEOUT_MS (opcional, padrão 30000)
export class HttpError extends Error { status: number; constructor(status: number, msg: string) { super(msg); this.status = status; } }

export interface VisionEnv { VISION_BASE_URL?: string; VISION_API_KEY?: string; VISION_MODEL?: string; VISION_TIMEOUT_MS?: string; OLLAMA_API_KEY?: string }
export interface VisionCfg { baseUrl: string; apiKey: string; model: string; timeoutMs: number; provider: 'personalizado' | 'ollama' }
export interface Deps { cfg: VisionCfg | null; allowed(jwt: string): Promise<boolean>; fetch: typeof fetch }

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif']);
const MAX_BASE64_LENGTH = 7_000_000; // ~5 MB de imagem
const DEFAULT_PROMPT = 'Descreva o que aparece nesta imagem em português e transcreva qualquer texto visível.';
export const OLLAMA_VISION = { baseUrl: 'https://ollama.com/v1', model: 'qwen3-vl:235b' };

export function configFrom(env: VisionEnv): VisionCfg | null {
  const timeoutMs = Math.min(Math.max(Number(env.VISION_TIMEOUT_MS || 30000) || 30000, 5000), 120000);
  const baseUrl = (env.VISION_BASE_URL || '').replace(/\/+$/, '');
  if (baseUrl && env.VISION_API_KEY && env.VISION_MODEL) return { baseUrl, apiKey: env.VISION_API_KEY, model: env.VISION_MODEL, timeoutMs, provider: 'personalizado' };
  if (env.OLLAMA_API_KEY) return { baseUrl: OLLAMA_VISION.baseUrl, apiKey: env.OLLAMA_API_KEY, model: env.VISION_MODEL || OLLAMA_VISION.model, timeoutMs, provider: 'ollama' };
  return null;
}

export interface Pedido { imageBase64?: unknown; mimeType?: unknown; prompt?: unknown }

/** Valida e normaliza a imagem (Base64 puro ou Data URL). Lança HttpError 400/413. */
export function normalizar(p: Pedido): { mime: string; b64: string; prompt: string } {
  if (!p.imageBase64 || typeof p.imageBase64 !== 'string') throw new HttpError(400, 'Nenhuma imagem válida foi enviada.');
  let mime = (typeof p.mimeType === 'string' ? p.mimeType : '').toLowerCase().trim();
  let b64 = p.imageBase64.trim();
  const m = b64.match(/^data:([a-zA-Z0-9/+.-]+);base64,([\s\S]*)$/);
  if (m) { mime = mime || m[1].toLowerCase(); b64 = m[2]; }
  b64 = b64.replace(/\s+/g, '');
  if (!ALLOWED_MIME_TYPES.has(mime)) throw new HttpError(400, `Formato de imagem não suportado (${mime || 'desconhecido'}). Use PNG, JPEG, WEBP ou GIF.`);
  if (b64.length > MAX_BASE64_LENGTH) throw new HttpError(413, 'A imagem é muito grande. Envie uma imagem de até 5 MB.');
  if (!b64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) throw new HttpError(400, 'A imagem não está em Base64 válido.');
  const prompt = typeof p.prompt === 'string' && p.prompt.trim() ? p.prompt.trim().slice(0, 2000) : DEFAULT_PROMPT;
  return { mime, b64, prompt };
}

/** Port do analisarImagem() do visionService.js. */
export async function analisarImagem(cfg: VisionCfg, f: typeof fetch, p: Pedido): Promise<{ description: string; model: string }> {
  const { mime, b64, prompt } = normalizar(p);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), cfg.timeoutMs);
  try {
    const response = await f(`${cfg.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({
        model: cfg.model, stream: false, max_tokens: 800, temperature: 0.2,
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: `data:${mime};base64,${b64}` } }] }],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      console.error('Erro na API de visão:', response.status, errBody.slice(0, 300));
      if (response.status === 401 || response.status === 403) throw new HttpError(502, 'A chave do serviço de visão foi recusada. Confira o segredo no Supabase.');
      if (response.status === 404) throw new HttpError(502, `O modelo de visão "${cfg.model}" não existe nesse serviço. Confira VISION_MODEL.`);
      if (response.status === 429) throw new HttpError(429, 'Limite de uso do serviço de visão atingido por agora. Tente mais tarde.');
      throw new HttpError(502, `O serviço de visão retornou erro (${response.status}). Verifique a chave e o modelo configurados.`);
    }
    const data = await response.json();
    const raw = data?.choices?.[0]?.message?.content;
    const description = (Array.isArray(raw)
      ? raw.filter((x: { type?: string; text?: string }) => x?.type === 'text' && x?.text).map((x: { text: string }) => x.text).join('\n')
      : String(raw || '')).replace(/<think>[\s\S]*?<\/think>/g, '').trim();
    if (!description) throw new HttpError(502, 'O serviço de visão respondeu sem descrição.');
    return { description: description.slice(0, 4000), model: cfg.model };
  } catch (err) {
    if ((err as Error).name === 'AbortError') throw new HttpError(504, 'Tempo esgotado ao analisar a imagem. Tente novamente.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function handle(d: Deps, method: string, body: string | null, bearer: string | null): Promise<{ status: number; json: unknown }> {
  if (method !== 'POST') throw new HttpError(405, 'Use POST.');
  if (!d.cfg) throw new HttpError(503, 'Configuração de visão incompleta. Defina VISION_BASE_URL, VISION_API_KEY e VISION_MODEL (ou OLLAMA_API_KEY) nos segredos do Supabase.');
  if (!bearer || !(await d.allowed(bearer))) throw new HttpError(401, 'Entre na sua conta (botão "Entrar") para usar a visão na nuvem.');
  if ((body || '').length > MAX_BASE64_LENGTH + 10_000) throw new HttpError(413, 'A imagem é muito grande. Envie uma imagem de até 5 MB.');
  let p: Pedido;
  try { p = JSON.parse(body || '{}'); } catch { throw new HttpError(400, 'Pedido inválido.'); }
  const r = await analisarImagem(d.cfg, d.fetch, p);
  return { status: 200, json: r };
}
