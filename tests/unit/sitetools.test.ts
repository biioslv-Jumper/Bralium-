import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastHtmlBlock, makeSiteTools, whenToPublish } from '../../src/chat/sitetools.ts';

test('pega o ÚLTIMO bloco html da conversa', () => {
  assert.equal(lastHtmlBlock('```html\n<!DOCTYPE html><p>velho</p>\n```\ntexto\n```html\n<!DOCTYPE html><p>novo</p>\n```'), '<!DOCTYPE html><p>novo</p>');
  assert.equal(lastHtmlBlock('sem código'), null);
});
test('data de publicação', () => {
  const now = new Date('2026-12-19T12:00:00Z');
  assert.equal(whenToPublish('agora', now), now);
  assert.equal(whenToPublish('25/12/2026 10:30', now).getDate(), 25);
  assert.equal(whenToPublish('2026-12-31T08:00:00Z', now).toISOString(), '2026-12-31T08:00:00.000Z');
  assert.equal(whenToPublish('amanhã de tarde', now), now);
});

// "banco" de mentira com as regras de dono
function fakeCloud(email: string, db: Record<string, any[]>) {
  const match = (row: any, q: string) => q.split('&').filter((p) => /=eq\./.test(p)).every((p) => { const [k, v] = p.split('=eq.'); return String(row[k]).toLowerCase() === decodeURIComponent(v).toLowerCase(); });
  return {
    signedIn: true, session: { email },
    async select(t: string, q: string) { return db[t].filter((r) => match(r, q)); },
    async insert(t: string, rows: any[], o: any = {}) {
      const out = [];
      for (const r0 of rows) {
        const r = { ...r0 };
        if (t === 'sites') { r.id = 'site' + db.sites.length; r.owner = email; r.published = true; }
        const keys = o.onConflict ? o.onConflict.split(',') : null;
        const prev = keys && db[t].find((x) => keys.every((k: string) => x[k] === r[k]));
        if (prev) Object.assign(prev, r); else { db[t].push(r); out.push(r); }
      }
      return o.returning ? out : null;
    },
    async update(t: string, q: string, patch: any) { db[t].filter((r) => match(r, q)).forEach((r) => Object.assign(r, patch)); },
    async remove(t: string, q: string) { db[t] = db[t].filter((r) => !match(r, q)); },
  };
}

test('publicar site, página, post; nome de outra pessoa é recusado', async () => {
  const db: Record<string, any[]> = { sites: [], site_pages: [], site_posts: [] };
  let html: string | null = '<!DOCTYPE html><title>Zé</title><h1>Barbearia</h1><a href="sobre">Sobre</a>';
  const tools = makeSiteTools(() => fakeCloud('ze@x.com', db) as any, () => html, () => 'https://rafa.app');
  const run = (n: string, a: any) => tools.find((t) => t.name === n)!.run(a);
  const r = await run('publicar_site', { site: 'Barbearia do Zé', descricao: 'Cortes' });
  assert.match(r.text, /https:\/\/rafa\.app\/s\/barbearia-do-ze/); assert.equal(db.sites[0].slug, 'barbearia-do-ze'); assert.equal(db.site_pages[0].path, '');
  html = '<!DOCTYPE html><h1>Sobre nós</h1>';
  await run('publicar_site', { site: 'barbearia do ze', pagina: 'Sobre' });
  assert.equal(db.sites.length, 1); assert.deepEqual(db.site_pages.map((p) => p.path), ['', 'sobre']);
  html = '<!DOCTYPE html><h1>Sobre nós v2</h1>';
  await run('publicar_site', { site: 'barbearia do ze', pagina: 'sobre' });
  assert.equal(db.site_pages.length, 2); assert.match(db.site_pages[1].html, /v2/);
  await assert.rejects(run('publicar_site', { site: 'barbearia do ze', pagina: 'blog' }), /reservado/);
  const p = await run('escrever_post', { site: 'barbearia do ze', titulo: 'Como cuidar da barba', conteudo: '## Dicas\n\nLave todo dia e use óleo.', categoria: 'Barba', publicar_em: '25/12/2099 10:00' });
  assert.match(p.text, /agendado/); assert.equal(db.site_posts[0].slug, 'como-cuidar-da-barba'); assert.equal(db.site_posts[0].status, 'publicado');
  await run('escrever_post', { site: 'barbearia do ze', titulo: 'Rascunho', conteudo: 'texto ainda sendo escrito aqui', rascunho: true });
  assert.equal(db.site_posts[1].status, 'rascunho');
  const outro = makeSiteTools(() => fakeCloud('ana@x.com', db) as any, () => html, () => 'https://rafa.app');
  await assert.rejects(outro.find((t) => t.name === 'publicar_site')!.run({ site: 'barbearia do zé' }), /já é de outro site/);
  await run('gerenciar_site', { site: 'barbearia do ze', acao: 'despublicar' }); assert.equal(db.sites[0].published, false);
  await run('gerenciar_site', { site: 'barbearia do ze', acao: 'apagar_post', alvo: 'Rascunho' }); assert.equal(db.site_posts.length, 1);
  html = null; await assert.rejects(run('publicar_site', { site: 'x site' }), /escreva primeiro/);
  const none = makeSiteTools(() => null, () => html, () => 'x');
  await assert.rejects(none[0].run({ site: 'abc' }), /entrar na conta/);
});
