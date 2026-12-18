import { test } from 'node:test';
import assert from 'node:assert/strict';
import { routeOffline } from '../../src/chat/offline';

test('sem cérebro: qualquer jeito de pedir 3D gera o modelo', () => {
  for (const t of ['desenvolve um modelo 3D de um castelo medieval', 'modelo 3d de uma espada', 'um dragão azul em 3D por favor', 'pode fazer um boneco 3d?', 'eu queria um carro vermelho tridimensional', 'constrói um cenário de floresta', 'gera um personagem low poly pro roblox']) {
    assert.equal(routeOffline(t)?.tool, 'criar_3d', t);
  }
  assert.equal(routeOffline('o que é um modelo 3d?'), null, 'pergunta não gera');
});
test('sem cérebro: imagem anexada + 3D vira imagem_para_3d', () => {
  assert.equal(routeOffline('use esse cabelo como referência e faça um modelo 3d dele', true)?.tool, 'imagem_para_3d');
  assert.equal(routeOffline('transforma em 3d', true)?.tool, 'imagem_para_3d');
  assert.equal(routeOffline('faça um modelo 3d de um castelo', false)?.tool, 'criar_3d');
});
