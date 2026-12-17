import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, HttpError } from '../../supabase/functions/cerebro/logic.ts';

const calls: { url: string; init?: RequestInit }[] = [];
const up = (status: number, body: string, type = 'text/event-stream') => (async (url: string, init?: RequestInit) => { calls.push({ url, init }); return new Response(body, { status, headers: { 'content-type': type } }); }) as unknown as typeof fetch;
const deps = (o: Record<string, unknown> = {}) => ({ key: 'k-secreta', allowed: async (j: string) => j === 'a.b.c', fetch: up(200, 'data: {"choices":[{"delta":{"content":"oi"}}]}\n\n'), ...o });
const code = async (p: Promise<unknown>) => { try { await p; return 0; } catch (e) { return (e as HttpError).status; } };
const chat = JSON.stringify({ model: 'gpt-oss:120b', stream: true, messages: [{ role: 'user', content: 'oi' }] });

test('repassa o streaming para a nuvem do Ollama com a chave do servidor', async () => {
  calls.length = 0;
  const r = await handle(deps(), 'POST', '/cerebro/v1/chat/completions', chat, 'a.b.c');
  assert.equal(r.status, 200); assert.match(await r.text(), /"oi"/);
  assert.equal(calls[0].url, 'https://ollama.com/v1/chat/completions');
  assert.equal((calls[0].init!.headers as Record<string, string>).authorization, 'Bearer k-secreta');
});
test('lista os modelos da nuvem', async () => {
  const r = await handle(deps({ fetch: up(200, '{"data":[{"id":"gpt-oss:120b"}]}', 'application/json') }), 'GET', '/cerebro/v1/models', null, 'a.b.c');
  assert.match(await r.text(), /gpt-oss:120b/);
});
test('recusas: sem chave, sem login, não liberado, modelo inválido, limite, modelo inexistente, caminho', async () => {
  assert.equal(await code(handle(deps({ key: '' }), 'POST', '/v1/chat/completions', chat, 'a.b.c')), 503);
  assert.equal(await code(handle(deps(), 'POST', '/v1/chat/completions', chat, null)), 401);
  assert.equal(await code(handle(deps(), 'POST', '/v1/chat/completions', chat, 'x.y.z')), 401);
  assert.equal(await code(handle(deps(), 'POST', '/v1/chat/completions', JSON.stringify({ model: 'a b;rm', messages: [{}] }), 'a.b.c')), 400);
  assert.equal(await code(handle(deps({ fetch: up(429, '') }), 'POST', '/v1/chat/completions', chat, 'a.b.c')), 429);
  assert.equal(await code(handle(deps({ fetch: up(404, '') }), 'POST', '/v1/chat/completions', chat, 'a.b.c')), 404);
  assert.equal(await code(handle(deps(), 'GET', '/cerebro/qualquer', null, 'a.b.c')), 404);
});
