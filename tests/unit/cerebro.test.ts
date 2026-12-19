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

// ---- cérebro universal: PC primeiro, nuvem se o PC cair ----
const route = (pc: (init?: RequestInit) => Response | Promise<Response>, cloud = () => new Response('data: {"choices":[{"delta":{"content":"nuvem"}}]}\n\n', { status: 200 })) =>
  (async (url: string, init?: RequestInit) => { calls.push({ url, init }); return url.startsWith('https://pc.exemplo') ? pc(init) : cloud(); }) as unknown as typeof fetch;
const pcDeps = (f: typeof fetch, o: Record<string, unknown> = {}) => deps({ pc: { url: 'https://pc.exemplo', token: 'tok-pc' }, fetch: f, pcTimeoutMs: 50, ...o });
const pcChat = JSON.stringify({ model: 'qwen2.5:7b', stream: true, messages: [{ role: 'user', content: 'oi' }] });

test('PC ligado: responde pelo PC com o token do porteiro', async () => {
  calls.length = 0;
  const r = await handle(pcDeps(route(() => new Response('data: {"choices":[{"delta":{"content":"pc"}}]}\n\n', { status: 200 }))), 'POST', '/v1/chat/completions', pcChat, 'a.b.c');
  assert.equal(r.headers.get('x-rafa-cerebro'), 'pc'); assert.match(await r.text(), /"pc"/);
  assert.equal(calls[0].url, 'https://pc.exemplo/v1/chat/completions');
  assert.equal((calls[0].init!.headers as Record<string, string>)['x-rafa-token'], 'tok-pc');
  assert.equal(calls.length, 1);
});
test('PC desligado, lento ou com erro: cai para a nuvem com o modelo da nuvem', async () => {
  for (const pc of [() => { throw new TypeError('fetch failed'); }, () => new Response('x', { status: 502 }), (i?: RequestInit) => new Promise<Response>((_, rej) => i!.signal!.addEventListener('abort', () => rej(Object.assign(new Error('a'), { name: 'AbortError' }))))]) {
    calls.length = 0;
    const r = await handle(pcDeps(route(pc as never), { cloudModel: 'gpt-oss:20b' }), 'POST', '/v1/chat/completions', pcChat, 'a.b.c');
    assert.equal(r.headers.get('x-rafa-cerebro'), 'nuvem'); assert.match(await r.text(), /nuvem/);
    assert.equal(JSON.parse(String(calls.at(-1)!.init!.body)).model, 'gpt-oss:20b');
  }
});
test('só PC configurado: sem nuvem, erro claro; sem nada: 503; login continua obrigatório', async () => {
  assert.equal(await code(handle(pcDeps(route(() => new Response('', { status: 502 })), { key: '' }), 'POST', '/v1/chat/completions', pcChat, 'a.b.c')), 502);
  assert.equal(await code(handle(deps({ key: '', pc: undefined }), 'POST', '/v1/chat/completions', pcChat, 'a.b.c')), 503);
  assert.equal(await code(handle(pcDeps(route(() => new Response(''))), 'POST', '/v1/chat/completions', pcChat, null)), 401);
});
test('modelos: junta os do PC e da nuvem e diz quem está online', async () => {
  const f = (async (url: string) => new Response(JSON.stringify({ data: [{ id: url.startsWith('https://pc') ? 'qwen3:8b' : 'gpt-oss:120b' }] }), { status: 200 })) as unknown as typeof fetch;
  const r = await handle(pcDeps(f), 'GET', '/cerebro/v1/models', null, 'a.b.c');
  const j = await r.json(); assert.deepEqual(j.data.map((m: { id: string }) => m.id).sort(), ['gpt-oss:120b', 'qwen3:8b']); assert.deepEqual(j.rafa.online, ['pc', 'nuvem']);
});
test('pcFrom só aceita https com token', async () => {
  const { pcFrom } = await import('../../supabase/functions/cerebro/logic.ts');
  assert.equal(pcFrom('http://x', 't'), undefined); assert.equal(pcFrom('https://x/', ''), undefined); assert.deepEqual(pcFrom('https://x:10000/', 't'), { url: 'https://x:10000', token: 't' });
});

test('qualquer pessoa com conta: usa com limite diário; liberado não conta', async () => {
  const used: Record<string, number> = {};
  const quota = async (email: string, limit: number) => { used[email] = (used[email] || 0) + 1; return used[email] > limit ? -1 : limit - used[email]; };
  const ok = (async () => new Response('data: {}\n\n', { status: 200 })) as unknown as typeof fetch;
  const base = { key: 'k', fetch: ok, useQuota: quota, freeLimit: 2, allowed: async () => false };
  const visitante = { ...base, who: async () => ({ email: 'ana@x.com', liberado: false }) };
  const r1 = await handle(visitante, 'POST', '/v1/chat/completions', chat, 'a.b.c');
  assert.equal(r1.headers.get('x-rafa-restam'), '1');
  await handle(visitante, 'POST', '/v1/chat/completions', chat, 'a.b.c');
  assert.equal(await code(handle(visitante, 'POST', '/v1/chat/completions', chat, 'a.b.c')), 429);
  const dono = { ...base, who: async () => ({ email: 'rafa@x.com', liberado: true }) };
  for (let i = 0; i < 5; i++) assert.equal((await handle(dono, 'POST', '/v1/chat/completions', chat, 'a.b.c')).headers.get('x-rafa-restam'), null);
  assert.equal(used['rafa@x.com'], undefined);
  assert.equal(await code(handle({ ...base, who: async () => null }, 'POST', '/v1/chat/completions', chat, 'a.b.c')), 401);
  const models = (async () => new Response('{"data":[{"id":"m"}]}', { status: 200 })) as unknown as typeof fetch;
  assert.equal((await handle({ ...visitante, fetch: models }, 'GET', '/v1/models', null, 'a.b.c')).status, 200, 'listar modelos não gasta o limite');
  assert.equal(used['ana@x.com'], 3);
});
