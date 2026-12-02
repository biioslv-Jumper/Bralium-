import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calc, looksLikeMath, solve } from '../../src/chat/mathx';
import { routeOffline } from '../../src/chat/offline';

const r = (q: string) => calc(q).split('= ').pop();
test('contas básicas, decimais com vírgula e precedência', () => {
  assert.equal(r('2+2*3'), '8'); assert.equal(r('1,5 + 2,25'), '3,75'); assert.equal(r('1.234,56 * 2'), '2.469,12');
  assert.equal(r('0.1+0.2'), '0,3'); assert.equal(r('3x4'), '12'); assert.equal(r('2^10'), '1.024'); assert.equal(r('3(4+1)'), '15');
  assert.throws(() => calc('1/0'), /divisão por zero/);
});
test('porcentagem', () => { assert.equal(r('15% de 230'), '34,5'); assert.equal(r('100 - 10%'), '90'); assert.equal(r('200 + 5%'), '210'); });
test('inteiros gigantes exatos', () => {
  assert.equal(r('25!'), '15511210043330985984000000');
  assert.match(calc('2^200'), /1606938044258990275541962092341162602522202993782792835301376/);
  assert.equal(r('99999999999999999 + 1'), '100000000000000000');
});
test('funções, trigonometria em graus, estatística, teoria dos números', () => {
  assert.equal(r('sen(30 graus)'), '0,5'); assert.equal(r('cos(pi)'), '-1'); assert.equal(r('log(1000)'), '3'); assert.equal(r('raiz(27, 3)'), '3');
  assert.equal(r('mdc(12, 18)'), '6'); assert.equal(r('mmc(4,6,10)'), '60'); assert.equal(r('comb(60,6)'), '50.063.860'); assert.equal(r('perm(10,3)'), '720');
  assert.equal(r('media(1,2,3,4,10)'), '4'); assert.equal(r('mediana(3,1,2,10)'), '2,5'); assert.equal(r('desvio(2,4,4,4,5,5,7,9)'), '2'); assert.equal(r('primo(97)'), '1');
});
test('equações', () => {
  assert.deepEqual(solve('2x+3=7').roots, [2]);
  assert.deepEqual(solve('x^2-5x+6=0').roots, [2, 3]);
  assert.match(solve('x^2+1=0').exact!, /complexas x = 0 ± 1i/);
  assert.deepEqual(solve('x^3 - 6x^2 + 11x - 6 = 0').roots, [1, 2, 3]);
  assert.deepEqual(solve('2^x = 1024').roots, [10]);
});
test('modo sem cérebro reconhece contas', () => {
  assert.ok(looksLikeMath('quanto é 7 * 8?')); assert.ok(looksLikeMath('15% de 230')); assert.ok(looksLikeMath('mdc(12, 18)'));
  assert.ok(!looksLikeMath('oi tudo bem')); assert.ok(!looksLikeMath('faz um vídeo de 15 segundos'));
  assert.deepEqual(routeOffline('quanto é 2^10?'), { tool: 'calcular', args: { expressao: 'quanto é 2^10?' } });
  assert.equal(routeOffline('resolver x^2-5x+6=0')?.tool, 'calcular');
});
