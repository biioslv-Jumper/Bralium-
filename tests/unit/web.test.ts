import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handle, HttpError } from '../../supabase/functions/web/logic.ts';

const ok = (status: number, body: unknown) => async () => new Response(JSON.stringify(body), { status });
const deps = (o: Record<string, unknown> = {}) => ({ key: 'k', allowed: async (j: string) => j === 'a.b.c', fetch: ok(200, { results: [{ title: 'T', url: 'https://x.com', content: 'c'.repeat(5000) }, { title: 'mau', url: 'file:///etc/passwd', content: '' }] }) as unknown as typeof fetch, ...o });
const code = async (p: Promise<unknown>) => { try { await p; return 0; } catch (e) { return (e as HttpError).status; } };

test('pesquisa: filtra links não-http e corta o conteúdo', async () => {
  const r = await handle(deps(), { query: 'oi' }, 'a.b.c') as { results: { url: string; content: string }[] };
  assert.equal(r.results.length, 1); assert.equal(r.results[0].url, 'https://x.com'); assert.equal(r.results[0].content.length, 1500);
});
test('recusas: sem chave, sem login, consulta vazia, endereço inválido, chave recusada, limite', async () => {
  assert.equal(await code(handle(deps({ key: '' }), { query: 'oi' }, 'a.b.c')), 503);
  assert.equal(await code(handle(deps(), { query: 'oi' }, null)), 401);
  assert.equal(await code(handle(deps(), { query: 'oi' }, 'x.y.z')), 401);
  assert.equal(await code(handle(deps(), { query: '' }, 'a.b.c')), 400);
  assert.equal(await code(handle(deps(), { action: 'fetch', url: 'javascript:alert(1)' }, 'a.b.c')), 400);
  assert.equal(await code(handle(deps({ fetch: ok(401, {}) }), { query: 'oi' }, 'a.b.c')), 502);
  assert.equal(await code(handle(deps({ fetch: ok(429, {}) }), { query: 'oi' }, 'a.b.c')), 429);
});
test('ler página: devolve título, conteúdo e links seguros', async () => {
  const r = await handle(deps({ fetch: ok(200, { title: 'P', content: 'abc', links: ['https://a.com', 'ftp://b'] }) }), { action: 'fetch', url: 'https://p.com' }, 'a.b.c') as { title: string; links: string[] };
  assert.equal(r.title, 'P'); assert.deepEqual(r.links, ['https://a.com']);
});
