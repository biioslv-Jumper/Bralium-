import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blogIndex, md, parsePath, postPage, slugify, withBase } from '../../src/site/render.ts';

const site = { id: '1', slug: 'barbearia-do-ze', title: 'Barbearia do Zé', description: 'Corte <top>' };
const post = { slug: 'dicas', title: 'Dicas <b>', content: '# Título\n\nTexto **forte** e [link](https://a.com) e [ruim](javascript:alert(1))\n\n- um\n- dois\n\n<script>alert(1)</script>', category: 'Cabelo', publish_at: '2026-12-19T12:00:00Z' };

test('endereços /s/<nome>/...', () => {
  assert.deepEqual(parsePath('/s/barbearia-do-ze'), { slug: 'barbearia-do-ze', rest: '' });
  assert.deepEqual(parsePath('/s/barbearia-do-ze/blog/dicas/'), { slug: 'barbearia-do-ze', rest: 'blog/dicas' });
  assert.equal(parsePath('/s/A'), null); assert.equal(parsePath('/chat'), null);
});
test('links relativos da página vão para o site e abrem na janela principal', () => {
  const h = withBase('<html><head><base href="https://mal.com"><title>x</title></head><body><a href="sobre">Sobre</a></body></html>', 'https://site/s/ze/');
  assert.match(h, /<head><base href="https:\/\/site\/s\/ze\/" target="_top"><title>/); assert.ok(!/mal\.com/.test(h));
  assert.match(withBase('<p>oi</p>', 'https://site/s/ze/'), /<!DOCTYPE html>.*<base href=.*<body><p>oi<\/p>/s);
});
test('markdown do blog é seguro (sem script nem javascript:)', () => {
  const h = md(post.content);
  assert.match(h, /<h2>Título<\/h2>/); assert.match(h, /<strong>forte<\/strong>/); assert.match(h, /<a href="https:\/\/a.com">link<\/a>/);
  assert.match(h, /<ul><li>um<\/li><li>dois<\/li><\/ul>/);
  assert.ok(!/<script>/.test(h) && !/javascript:/.test(h));
  const page = postPage(site, post); assert.ok(!/Dicas <b>/.test(page) && /Dicas &lt;b&gt;/.test(page) && /Corte &lt;top&gt;/.test(page));
});
test('lista do blog com resumo, categoria e filtro', () => {
  const h = blogIndex(site, [post, { ...post, slug: 'outro', title: 'Outro', category: 'Barba' }]);
  assert.match(h, /href="blog\/dicas"/); assert.match(h, /class="tag">Cabelo/);
  assert.ok(!/Outro/.test(blogIndex(site, [post, { ...post, slug: 'outro', title: 'Outro', category: 'Barba' }], 'cabelo')));
  assert.match(blogIndex(site, []), /Ainda não tem posts/);
});
test('slug a partir do nome', () => {
  assert.equal(slugify('Barbearia do Zé!'), 'barbearia-do-ze'); assert.equal(slugify('  Ótimo   Post #1 '), 'otimo-post-1');
});
