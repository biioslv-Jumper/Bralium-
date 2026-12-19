// Ferramentas do construtor de sites ("WordPress" do Rafa AI): a IA cria, publica e mantém sites, páginas e posts.
import type { Cloud } from '../cloud/cloud';
import type { ToolDef } from './llm';
import { slugify } from '../site/render';

const str = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);
type SiteRow = { id: string; slug: string; title: string; owner: string; published: boolean };

/** Último bloco ```html de um texto (o que a IA acabou de escrever). */
export function lastHtmlBlock(text: string): string | null {
  const all = [...text.matchAll(/```html?[ \t]*\n([\s\S]*?)\n```/gi)].map((m) => m[1].trim()).filter((h) => h.length > 20);
  return all.length ? all[all.length - 1] : null;
}

/** Data de publicação: "agora", ISO, "2026-12-25 10:00", "25/12/2026 10:00". */
export function whenToPublish(v: unknown, now = new Date()): Date {
  const s = str(v, 40).toLowerCase();
  if (!s || s === 'agora') return now;
  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2})(?::(\d{2}))?)?$/);
  const d = br ? new Date(Number(br[3]), Number(br[2]) - 1, Number(br[1]), Number(br[4] || 9), Number(br[5] || 0)) : new Date(s.replace(' ', 'T'));
  return isNaN(d.getTime()) ? now : d;
}

export function makeSiteTools(cloud: () => Cloud | null, lastHtml: () => string | null, origin: () => string = () => location.origin): ToolDef[] {
  const need = () => {
    const c = cloud();
    if (!c?.signedIn) throw new Error('É preciso entrar na conta (botão "Entrar") para criar e publicar sites.');
    return c;
  };
  const me = (c: Cloud) => (c.session?.email || '').toLowerCase();
  const url = (slug: string, rest = '') => `${origin()}/s/${slug}${rest ? '/' + rest : ''}`;

  async function mySite(c: Cloud, nome: string, opts: { create?: boolean; descricao?: string } = {}): Promise<SiteRow> {
    const slug = slugify(nome);
    if (slug.length < 3) throw new Error('dê um nome ao site com pelo menos 3 letras (ex.: "barbearia do zé")');
    const [row] = await c.select<SiteRow>('sites', `slug=eq.${slug}&select=id,slug,title,owner,published`);
    if (row) {
      if (row.owner.toLowerCase() !== me(c)) throw new Error(`o nome "${slug}" já é de outro site. Escolha outro nome.`);
      return row;
    }
    if (!opts.create) throw new Error(`você ainda não tem um site chamado "${slug}". Crie com publicar_site.`);
    const [made] = await c.insert('sites', [{ slug, title: str(nome, 120), description: str(opts.descricao, 500) || null }], { returning: true }) as SiteRow[];
    return made;
  }

  return [
    {
      name: 'publicar_site',
      description: 'Publica na internet o HTML que você ACABOU de escrever (o último bloco ```html da conversa) como um site ou uma página de site, num link próprio. Para criar/mudar um site: 1) escreva o HTML completo e bonito da página num bloco ```html; 2) chame publicar_site. Use o mesmo nome de site para acrescentar páginas (pagina: "sobre", "contato"…; vazio = página inicial). Links entre páginas: use caminhos relativos como href="sobre" ou href="blog".',
      parameters: { type: 'object', properties: { site: { type: 'string', description: 'nome do site, ex.: "barbearia do zé"' }, pagina: { type: 'string', description: 'caminho da página: vazio = inicial; ex.: "sobre", "contato", "precos"' }, titulo: { type: 'string', description: 'título da página (opcional)' }, descricao: { type: 'string', description: 'descrição curta do site (opcional)' } }, required: ['site'] },
      run: async (a) => {
        const c = need();
        const html = lastHtml();
        if (!html) throw new Error('não achei o HTML: escreva primeiro a página completa num bloco ```html e depois chame publicar_site');
        const path = slugify(str(a.pagina, 40));
        if (path === 'blog' || path.startsWith('blog-')) throw new Error('"blog" é reservado para os posts; escolha outro nome de página');
        const site = await mySite(c, str(a.site, 120), { create: true, descricao: str(a.descricao, 500) });
        await c.insert('site_pages', [{ site_id: site.id, path, title: str(a.titulo, 120) || null, html, updated_at: new Date().toISOString() }], { upsert: true, onConflict: 'site_id,path' });
        const link = url(site.slug, path);
        return { text: `Publicado! ${path ? `Página "${path}"` : 'Página inicial'} do site "${site.title}" no ar em ${link}${site.published ? '' : ' (o site está despublicado; use gerenciar_site para publicar)'}. Mande o link para a pessoa.`, card: { kind: 'link', title: `🌐 ${site.title}${path ? ` · ${path}` : ''}`, detail: link, href: link, cta: 'Abrir o site' } };
      },
    },
    {
      name: 'escrever_post',
      description: 'Escreve e publica um post no BLOG de um site (aparece em /s/<site>/blog). Escreva o texto completo do post em Markdown no campo conteudo. Pode agendar (publicar_em) ou deixar como rascunho. Se o site ainda não existir, ele é criado.',
      parameters: { type: 'object', properties: { site: { type: 'string' }, titulo: { type: 'string' }, conteudo: { type: 'string', description: 'texto do post em Markdown (títulos ##, listas, **negrito**, links)' }, categoria: { type: 'string' }, publicar_em: { type: 'string', description: '"agora" (padrão) ou data/hora, ex.: "25/12/2026 10:00"' }, rascunho: { type: 'boolean', description: 'true = salvar sem publicar' } }, required: ['site', 'titulo', 'conteudo'] },
      run: async (a) => {
        const c = need();
        const titulo = str(a.titulo, 200); const conteudo = str(a.conteudo, 100000);
        if (!titulo || conteudo.length < 20) throw new Error('o post precisa de título e de um texto de verdade');
        const site = await mySite(c, str(a.site, 120), { create: true });
        const slug = slugify(titulo, 80) || 'post';
        const when = whenToPublish(a.publicar_em);
        const status = a.rascunho === true ? 'rascunho' : 'publicado';
        await c.insert('site_posts', [{ site_id: site.id, slug, title: titulo, content: conteudo, category: str(a.categoria, 60) || null, status, publish_at: when.toISOString(), updated_at: new Date().toISOString() }], { upsert: true, onConflict: 'site_id,slug' });
        const link = url(site.slug, `blog/${slug}`);
        const quando = status === 'rascunho' ? 'salvo como rascunho' : when.getTime() > Date.now() + 60000 ? `agendado para ${when.toLocaleString('pt-BR')}` : 'publicado';
        return { text: `Post "${titulo}" ${quando}. Link: ${link} (lista do blog: ${url(site.slug, 'blog')}).`, card: { kind: 'link', title: `📝 ${titulo}`, detail: `${quando} · ${link}`, href: link, cta: 'Abrir o post' } };
      },
    },
    {
      name: 'meus_sites',
      description: 'Lista os sites da pessoa, com links, páginas e posts.',
      parameters: { type: 'object', properties: {} },
      run: async () => {
        const c = need();
        const sites = await c.select<SiteRow>('sites', `owner=eq.${encodeURIComponent(me(c))}&select=id,slug,title,owner,published&order=updated_at.desc`);
        if (!sites.length) return { text: 'A pessoa ainda não tem sites. Ofereça criar um (escreva o HTML e chame publicar_site).' };
        const lines: string[] = [];
        for (const s of sites) {
          const pages = await c.select<{ path: string }>('site_pages', `site_id=eq.${s.id}&select=path`);
          const posts = await c.select<{ slug: string; status: string }>('site_posts', `site_id=eq.${s.id}&select=slug,status`);
          lines.push(`- ${s.title} — ${url(s.slug)}${s.published ? '' : ' (despublicado)'} · páginas: ${pages.map((p) => p.path || 'inicial').join(', ') || 'nenhuma'} · posts: ${posts.length}`);
        }
        return { text: lines.join('\n'), card: { kind: 'link', title: `🌐 ${sites.length} site(s)`, links: sites.map((s) => ({ title: s.title, url: url(s.slug) })) } };
      },
    },
    {
      name: 'gerenciar_site',
      description: 'Muda um site da pessoa: despublicar (tirar do ar), publicar (voltar ao ar), apagar_pagina ou apagar_post (alvo = nome da página ou título/slug do post).',
      parameters: { type: 'object', properties: { site: { type: 'string' }, acao: { type: 'string', enum: ['despublicar', 'publicar', 'apagar_pagina', 'apagar_post'] }, alvo: { type: 'string' } }, required: ['site', 'acao'] },
      run: async (a) => {
        const c = need();
        const site = await mySite(c, str(a.site, 120));
        const acao = str(a.acao, 20);
        if (acao === 'despublicar' || acao === 'publicar') {
          await c.update('sites', `id=eq.${site.id}`, { published: acao === 'publicar', updated_at: new Date().toISOString() });
          return { text: acao === 'publicar' ? `Site no ar: ${url(site.slug)}` : `Site "${site.title}" tirado do ar (os dados continuam guardados).` };
        }
        if (acao === 'apagar_pagina') { const path = slugify(str(a.alvo, 40)); await c.remove('site_pages', `site_id=eq.${site.id}&path=eq.${path}`); return { text: `Página "${path || 'inicial'}" apagada.` }; }
        if (acao === 'apagar_post') { const slug = slugify(str(a.alvo, 200), 80); await c.remove('site_posts', `site_id=eq.${site.id}&slug=eq.${slug}`); return { text: `Post "${slug}" apagado.` }; }
        throw new Error('ação desconhecida');
      },
    },
  ];
}
