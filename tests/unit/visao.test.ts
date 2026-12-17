import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analisarImagem, configFrom, handle, HttpError, normalizar } from '../../supabase/functions/visao/logic.ts';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const calls: { url: string; init?: RequestInit }[] = [];
const up = (status: number, body: unknown) => (async (url: string, init?: RequestInit) => { calls.push({ url, init }); return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }); }) as unknown as typeof fetch;
const ok = up(200, { choices: [{ message: { content: 'Um quadrado vermelho. Texto: "OI"' } }] });
const cfg = configFrom({ OLLAMA_API_KEY: 'k-ollama' })!;
const deps = (o: Record<string, unknown> = {}) => ({ cfg, allowed: async (j: string) => j === 'a.b.c', fetch: ok, ...o });
const code = async (p: Promise<unknown>) => { try { await p; return 0; } catch (e) { return (e as HttpError).status; } };

test('configuração: VISION_* tem prioridade; senão usa a nuvem do Ollama; sem nada, nulo', () => {
  const c = configFrom({ VISION_BASE_URL: 'https://api.x.com/v1/', VISION_API_KEY: 'k', VISION_MODEL: 'm', OLLAMA_API_KEY: 'o' })!;
  assert.deepEqual([c.baseUrl, c.apiKey, c.model, c.provider], ['https://api.x.com/v1', 'k', 'm', 'personalizado']);
  assert.deepEqual([cfg.baseUrl, cfg.model, cfg.provider], ['https://ollama.com/v1', 'qwen3-vl:235b', 'ollama']);
  assert.equal(configFrom({ VISION_MODEL: 'qwen3-vl:235b-instruct', OLLAMA_API_KEY: 'o' })!.model, 'qwen3-vl:235b-instruct');
  assert.equal(configFrom({ VISION_BASE_URL: 'https://x', VISION_API_KEY: 'k' }), null);
  assert.equal(configFrom({ VISION_TIMEOUT_MS: '999999', OLLAMA_API_KEY: 'o' })!.timeoutMs, 120000);
});

test('aceita Data URL e Base64 puro; recusa formato, tamanho e lixo', () => {
  assert.equal(normalizar({ imageBase64: PNG }).mime, 'image/png');
  assert.equal(normalizar({ imageBase64: PNG.split(',')[1], mimeType: 'IMAGE/PNG' }).mime, 'image/png');
  assert.throws(() => normalizar({ imageBase64: PNG.split(',')[1] }), /não suportado/);
  assert.throws(() => normalizar({ imageBase64: 'data:image/bmp;base64,AAAA' }), /não suportado/);
  assert.throws(() => normalizar({ imageBase64: 'data:image/png;base64,' + 'A'.repeat(7_000_004) }), /muito grande/);
  assert.throws(() => normalizar({ imageBase64: 'data:image/png;base64,<script>' }), /Base64/);
  assert.throws(() => normalizar({}), /Nenhuma imagem/);
});

test('manda a imagem no formato OpenAI com a chave do servidor e devolve a descrição', async () => {
  calls.length = 0;
  const r = await analisarImagem(cfg, ok, { imageBase64: PNG, prompt: 'o que é isso?' });
  assert.equal(r.description, 'Um quadrado vermelho. Texto: "OI"');
  assert.equal(calls[0].url, 'https://ollama.com/v1/chat/completions');
  assert.equal((calls[0].init!.headers as Record<string, string>).authorization, 'Bearer k-ollama');
  const b = JSON.parse(String(calls[0].init!.body));
  assert.equal(b.model, 'qwen3-vl:235b');
  assert.equal(b.messages[0].content[0].text, 'o que é isso?');
  assert.equal(b.messages[0].content[1].image_url.url, PNG);
});

test('lê resposta em partes e tira o <think>', async () => {
  const r = await analisarImagem(cfg, up(200, { choices: [{ message: { content: [{ type: 'text', text: '<think>hm</think>Gato' }, { type: 'text', text: 'preto' }] } }] }), { imageBase64: PNG });
  assert.equal(r.description, 'Gato\npreto');
});

test('recusas: sem config, sem login, não liberado, método, chave recusada, limite, vazio, tempo', async () => {
  assert.equal(await code(handle(deps({ cfg: null }), 'POST', '{}', 'a.b.c')), 503);
  assert.equal(await code(handle(deps(), 'POST', JSON.stringify({ imageBase64: PNG }), null)), 401);
  assert.equal(await code(handle(deps(), 'POST', JSON.stringify({ imageBase64: PNG }), 'x.y.z')), 401);
  assert.equal(await code(handle(deps(), 'GET', null, 'a.b.c')), 405);
  assert.equal(await code(handle(deps(), 'POST', 'não é json', 'a.b.c')), 400);
  assert.equal(await code(handle(deps({ fetch: up(401, 'x') }), 'POST', JSON.stringify({ imageBase64: PNG }), 'a.b.c')), 502);
  assert.equal(await code(handle(deps({ fetch: up(429, 'x') }), 'POST', JSON.stringify({ imageBase64: PNG }), 'a.b.c')), 429);
  assert.equal(await code(handle(deps({ fetch: up(200, { choices: [{ message: { content: '' } }] }) }), 'POST', JSON.stringify({ imageBase64: PNG }), 'a.b.c')), 502);
  const lento = (async (_u: string, i?: RequestInit) => new Promise((_, rej) => i!.signal!.addEventListener('abort', () => rej(Object.assign(new Error('x'), { name: 'AbortError' }))))) as unknown as typeof fetch;
  assert.equal(await code(analisarImagem({ ...cfg, timeoutMs: 20 }, lento, { imageBase64: PNG })), 504);
  const r = await handle(deps(), 'POST', JSON.stringify({ imageBase64: PNG }), 'a.b.c');
  assert.equal(r.status, 200);
});
