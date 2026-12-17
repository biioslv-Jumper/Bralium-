import { test } from 'node:test';
import assert from 'node:assert/strict';
import { check } from '../../cerebro-pc/porteiro.js';

test('porteiro: só conversar/listar modelos e só com a senha certa', () => {
  const s = 'a'.repeat(64);
  assert.equal(check('POST', '/v1/chat/completions', s, s).ok, true);
  assert.equal(check('GET', '/v1/models', s, s).ok, true);
  assert.equal(check('POST', '/v1/chat/completions', 'errada', s).status, 401);
  assert.equal(check('POST', '/v1/chat/completions', undefined, s).status, 401);
  for (const [m, u] of [['POST', '/api/pull'], ['DELETE', '/api/delete'], ['POST', '/api/create'], ['GET', '/api/tags'], ['GET', '/v1/chat/completions'], ['POST', '/v1/chat/completions/../../api/pull']]) assert.equal(check(m, u, s, s).status, 404, `${m} ${u}`);
});
