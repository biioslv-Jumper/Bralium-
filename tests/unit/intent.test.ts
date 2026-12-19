import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wantsCode } from '../../src/chat/intent.ts';
import { runnable, toPage } from '../../src/chat/run.ts';

test('reconhece pedido de programa x pedido de conta', () => {
  for (const t of ['faça uma calculadora', 'cria um site de receitas', 'me faz um jogo da velha', 'programe uma calculadora de IMC', 'quero um app de lista de tarefas', 'cria um site para minha barbearia']) assert.ok(wantsCode(t), t);
  for (const t of ['quanto é 15% de 230', 'calcule 2^10', 'resolva x^2-5x+6=0', 'bom dia', 'o que é uma calculadora?', 'escreve um post no blog do meu site sobre cortes']) assert.ok(!wantsCode(t), t);
});
test('bloco html/js vira programa rodável; código Node não', () => {
  assert.equal(runnable('html', '<!DOCTYPE html><title>Calc</title>')!.title, 'Calc');
  assert.equal(runnable('', '<!doctype html><p>x')!.kind, 'html');
  assert.equal(runnable('js', 'console.log(1)')!.kind, 'js');
  assert.equal(runnable('js', "const fs = require('fs')"), null);
  assert.equal(runnable('python', 'print(1)'), null);
  assert.match(toPage({ kind: 'js', title: 's' }, 'console.log("oi")</script>'), /console\.log\("oi"\)<\\\/script>/);
});
