// Mostra um site publicado: /s/<nome>, /s/<nome>/<pagina>, /s/<nome>/blog, /s/<nome>/blog/<post>.
// O conteúdo roda num iframe ISOLADO (/runner.html com sandbox, sem acesso ao login do Rafa AI).
import { blogIndex, defaultHome, notFound, parsePath, postPage, withBase, type Post, type Site } from './render';

declare const __SUPABASE_URL__: string, __SUPABASE_KEY__: string;
const q = new URLSearchParams(location.search);
const SB = (q.get('sb') || __SUPABASE_URL__ || '').replace(/\/+$/, '');
const KEY = q.get('k') || __SUPABASE_KEY__ || '';

async function rest<T>(path: string): Promise<T[]> {
  const r = await fetch(`${SB}/rest/v1/${path}`, { headers: { apikey: KEY, authorization: `Bearer ${KEY}` } });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}

function show(html: string, title: string) {
  document.title = title;
  const f = document.getElementById('site') as HTMLIFrameElement;
  const onMsg = (e: MessageEvent) => { if (e.source === f.contentWindow && e.data?.type === 'rafa-runner-ready') { f.contentWindow!.postMessage({ type: 'rafa-run', code: html }, '*'); removeEventListener('message', onMsg); } };
  addEventListener('message', onMsg);
  f.src = '/runner.html';
}

async function main() {
  const p = parsePath(location.pathname);
  if (!p || !SB) return show(notFound(), 'Site não encontrado');
  const base = `${location.origin}/s/${p.slug}/`;
  try {
    const [site] = await rest<Site>(`sites?slug=eq.${p.slug}&published=eq.true&select=id,slug,title,description`);
    if (!site) return show(notFound(), 'Site não encontrado');
    const now = new Date().toISOString();
    const posts = () => rest<Post>(`site_posts?site_id=eq.${site.id}&status=eq.publicado&publish_at=lte.${encodeURIComponent(now)}&order=publish_at.desc&limit=100&select=slug,title,content,category,publish_at`);
    if (p.rest === 'blog' || p.rest.startsWith('blog/categoria/')) {
      const cat = p.rest.startsWith('blog/categoria/') ? decodeURIComponent(p.rest.slice(15)) : undefined;
      return show(withBase(blogIndex(site, await posts(), cat), base), `Blog — ${site.title}`);
    }
    if (p.rest.startsWith('blog/')) {
      const [post] = await rest<Post>(`site_posts?site_id=eq.${site.id}&slug=eq.${encodeURIComponent(p.rest.slice(5))}&status=eq.publicado&publish_at=lte.${encodeURIComponent(now)}&select=slug,title,content,category,publish_at`);
      return post ? show(withBase(postPage(site, post), base), `${post.title} — ${site.title}`) : show(withBase(notFound('Post não encontrado'), base), 'Post não encontrado');
    }
    const [page] = await rest<{ title: string | null; html: string }>(`site_pages?site_id=eq.${site.id}&path=eq.${encodeURIComponent(p.rest)}&select=title,html`);
    if (page) return show(withBase(page.html, base), page.title ? `${page.title} — ${site.title}` : site.title);
    if (!p.rest) return show(withBase(defaultHome(site, await posts()), base), site.title);
    return show(withBase(notFound('Página não encontrada'), base), 'Página não encontrada');
  } catch {
    show(notFound('Não consegui carregar o site agora'), 'Erro');
  }
}
main();
