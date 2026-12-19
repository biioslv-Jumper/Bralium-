// Sites publicados (/s/<nome>/...): monta o HTML de cada página. Tudo que vem do banco e não é HTML do dono é escapado.
export interface Site { id: string; slug: string; title: string; description?: string | null }
export interface Post { slug: string; title: string; content: string; category?: string | null; publish_at: string }

export const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** /s/barbearia-do-ze/blog/primeiro-post → { slug: 'barbearia-do-ze', rest: 'blog/primeiro-post' } */
export function parsePath(pathname: string): { slug: string; rest: string } | null {
  const m = pathname.match(/^\/s\/([a-z0-9][a-z0-9-]{1,38}[a-z0-9])(?:\/(.*?))?\/?$/);
  if (!m) return null;
  return { slug: m[1], rest: (m[2] || '').toLowerCase() };
}

/** Faz os links relativos da página ("sobre", "blog") irem para /s/<nome>/... e abrirem na janela principal. */
export function withBase(html: string, baseHref: string): string {
  const tag = `<base href="${esc(baseHref)}" target="_top">`;
  const clean = html.replace(/<base\b[^>]*>/gi, '');
  if (/<head[^>]*>/i.test(clean)) return clean.replace(/<head[^>]*>/i, (h) => `${h}${tag}`);
  if (/<html[^>]*>/i.test(clean)) return clean.replace(/<html[^>]*>/i, (h) => `${h}<head>${tag}</head>`);
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${tag}</head><body>${clean}</body></html>`;
}

const safeUrl = (u: string) => (/^(https?:\/\/|\/|#|mailto:)/i.test(u) && !/^javascript:/i.test(u) ? u : '#');

/** Markdown simples e seguro (títulos, negrito, itálico, links, imagens, listas, citações, código). */
export function md(src: string): string {
  const inline = (s: string) => esc(s)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, a, u) => `<img alt="${a}" src="${esc(safeUrl(u.replace(/&amp;/g, '&')))}">`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, u) => `<a href="${esc(safeUrl(u.replace(/&amp;/g, '&')))}">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  const out: string[] = []; const lines = src.replace(/\r/g, '').split('\n');
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) { const buf: string[] = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]); i++; out.push(`<pre><code>${esc(buf.join('\n'))}</code></pre>`); continue; }
    const h = l.match(/^(#{1,4})\s+(.*)$/); if (h) { const n = Math.min(4, h[1].length + 1); out.push(`<h${n}>${inline(h[2])}</h${n}>`); i++; continue; }
    if (/^\s*[-*]\s+/.test(l)) { const it: string[] = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) it.push(`<li>${inline(lines[i++].replace(/^\s*[-*]\s+/, ''))}</li>`); out.push(`<ul>${it.join('')}</ul>`); continue; }
    if (/^\s*\d+[.)]\s+/.test(l)) { const it: string[] = []; while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) it.push(`<li>${inline(lines[i++].replace(/^\s*\d+[.)]\s+/, ''))}</li>`); out.push(`<ol>${it.join('')}</ol>`); continue; }
    if (/^>\s?/.test(l)) { const q: string[] = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(inline(lines[i++].replace(/^>\s?/, ''))); out.push(`<blockquote>${q.join('<br>')}</blockquote>`); continue; }
    if (!l.trim()) { i++; continue; }
    const p: string[] = []; while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|```|\s*[-*]\s|\s*\d+[.)]\s|>)/.test(lines[i])) p.push(inline(lines[i++]));
    out.push(`<p>${p.join('<br>')}</p>`);
  }
  return out.join('\n');
}

const CSS = `*{box-sizing:border-box}body{margin:0;font:17px/1.7 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1d2330;background:#fafaf7}
header{background:#14182a;color:#fff;padding:22px 20px}header a{color:#fff;text-decoration:none}header .in,main{max-width:760px;margin:0 auto}
header h1{margin:0;font-size:24px}header p{margin:4px 0 0;opacity:.75;font-size:15px}nav{margin-top:10px;display:flex;gap:16px;font-size:15px}nav a{opacity:.85}
main{padding:28px 20px 60px}article{background:#fff;border:1px solid #e7e6df;border-radius:14px;padding:22px 24px;margin-bottom:18px}
article h2{margin:0 0 6px;font-size:22px}article h2 a{color:inherit;text-decoration:none}.meta{color:#6b7080;font-size:14px;margin-bottom:10px}
.tag{display:inline-block;background:#eef0ff;color:#3b3fa8;border-radius:99px;padding:1px 10px;font-size:13px;margin-left:8px}
img{max-width:100%;border-radius:10px}pre{background:#14182a;color:#e6e9f2;padding:14px;border-radius:10px;overflow:auto}blockquote{border-left:4px solid #c9c7f5;margin:0;padding:4px 16px;color:#4a4f60}
a{color:#4b46d6}footer{text-align:center;color:#8a8f9e;font-size:13px;padding:24px}.vazio{color:#6b7080}`;

const date = (iso: string) => { try { return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }); } catch { return ''; } };

function shell(site: Site, title: string, body: string, hasBlog = true): string {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head><body>
<header><div class="in"><h1><a href="./">${esc(site.title)}</a></h1>${site.description ? `<p>${esc(site.description)}</p>` : ''}<nav><a href="./">Início</a>${hasBlog ? '<a href="blog">Blog</a>' : ''}</nav></div></header>
<main>${body}</main><footer>Feito com Rafa AI</footer></body></html>`;
}

export function blogIndex(site: Site, posts: Post[], category?: string): string {
  const list = category ? posts.filter((p) => (p.category || '').toLowerCase() === category.toLowerCase()) : posts;
  const items = list.map((p) => {
    const plain = p.content.replace(/[#*_`>!\[\]()]/g, '').replace(/\s+/g, ' ').trim();
    return `<article><h2><a href="blog/${esc(p.slug)}">${esc(p.title)}</a></h2><div class="meta">${esc(date(p.publish_at))}${p.category ? `<span class="tag">${esc(p.category)}</span>` : ''}</div><p>${esc(plain.slice(0, 220))}${plain.length > 220 ? '…' : ''}</p><a href="blog/${esc(p.slug)}">Ler mais →</a></article>`;
  }).join('');
  return shell(site, `Blog — ${site.title}`, `<h1>Blog${category ? ` · ${esc(category)}` : ''}</h1>${items || '<p class="vazio">Ainda não tem posts publicados.</p>'}`);
}

export function postPage(site: Site, p: Post): string {
  return shell(site, `${p.title} — ${site.title}`, `<article><h1>${esc(p.title)}</h1><div class="meta">${esc(date(p.publish_at))}${p.category ? `<span class="tag">${esc(p.category)}</span>` : ''}</div>${md(p.content)}</article><p><a href="blog">← Todos os posts</a></p>`);
}

export function defaultHome(site: Site, posts: Post[]): string {
  const last = posts.slice(0, 3).map((p) => `<article><h2><a href="blog/${esc(p.slug)}">${esc(p.title)}</a></h2><div class="meta">${esc(date(p.publish_at))}</div></article>`).join('');
  return shell(site, site.title, `${site.description ? `<p>${esc(site.description)}</p>` : ''}${last ? `<h2>Últimos posts</h2>${last}` : '<p class="vazio">Este site ainda está sendo montado.</p>'}`, posts.length > 0);
}

export function notFound(what = 'Site não encontrado'): string {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(what)}</title><style>${CSS}body{display:grid;place-items:center;min-height:100vh;text-align:center}</style></head><body><div><h1>${esc(what)}</h1><p class="vazio">Confira o endereço ou crie o seu site na <a href="/chat" target="_top">Rafa AI</a>.</p></div></body></html>`;
}

/** Nome de site/post a partir de um título: "Barbearia do Zé!" → "barbearia-do-ze" */
export function slugify(s: string, max = 40): string {
  return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/g, '');
}
