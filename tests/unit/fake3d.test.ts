import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fakeModel3d } from '../../src/chat/llm.ts';

test('detecta o 3D "fingido" e tira o link falso', () => {
  const t = 'Aqui está o modelo 3D:\n\n![Modelo 3D do Cabelo de Goku](cabelo_do_goku_3d.glb)\n\nVocê pode girar.';
  const f = fakeModel3d(t)!;
  assert.equal(f.pedido, 'Cabelo de Goku');
  assert.ok(!/\.glb/.test(f.text) && /Você pode girar/.test(f.text));
  assert.equal(fakeModel3d('[](dragao_vermelho.glb)')!.pedido, 'dragao vermelho');
  assert.equal(fakeModel3d('texto normal com [link](https://a.com)'), null);
});
