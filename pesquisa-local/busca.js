// Pesquisa própria do Rafa AI (sem cota): ponte entre o chat e a internet, rodando no seu PC.
// Dois modos:
//   • com Docker: usa o SearXNG (SEARXNG_URL) — junta vários buscadores, o mais completo;
//   • sem Docker (modo direto, padrão no Windows): pesquisa no DuckDuckGo e na Wikipédia direto daqui.
//   GET /search?q=...   → resultados do SearXNG (Google, Bing, DuckDuckGo, Wikipedia… juntos)
//   GET /fetch?url=...  → lê uma página da internet e devolve só o texto
//   GET /health         → "ok"
// Só aceita endereços públicos (nunca a sua rede de casa) e responde com CORS para o chat.
'use strict';
const http = require('http');
const dns = require('dns').promises;
const net = require('net');

const PORT = Number(process.env.PORT || 8890);
const SEARX = (process.env.SEARXNG_URL || '').replace(/\/$/, '');
const MAX_PAGE = 2_000_000;

function privateIp(ip) {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v.startsWith('::ffff:')) return privateIp(v.slice(7));
    return v === '::1' || v === '::' || v.startsWith('fc') || v.startsWith('fd') || v.startsWith('fe80');
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}
async function safeUrl(raw) {
  let u; try { u = new URL(raw); } catch { throw Object.assign(new Error('endereço inválido'), { code: 400 }); }
  if (!/^https?:$/.test(u.protocol)) throw Object.assign(new Error('só http/https'), { code: 400 });
  const ips = net.isIP(u.hostname) ? [u.hostname] : (await dns.lookup(u.hostname, { all: true })).map((x) => x.address);
  if (!ips.length || ips.some(privateIp)) throw Object.assign(new Error('endereço não permitido'), { code: 403 });
  return u;
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : ENT[e.toLowerCase()] ?? m));
function htmlToText(html) {
  const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '').trim();
  let body = html.replace(/<(script|style|noscript|svg|nav|footer|header|form|iframe)[\s\S]*?<\/\1>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
  body = body.replace(/<\/(p|div|li|h[1-6]|tr|br|section|article)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ');
  body = decode(body).replace(/[ \t\f\v]+/g, ' ').replace(/\n\s*\n+/g, '\n\n').trim();
  return { title, text: body.slice(0, 12000) };
}
async function fetchPage(raw, hops = 0) {
  const u = await safeUrl(raw);
  const r = await fetch(u, { redirect: 'manual', headers: { 'user-agent': UA, 'accept-language': 'pt-BR,pt;q=0.9,en;q=0.7', accept: 'text/html,text/plain;q=0.9,*/*;q=0.5' }, signal: AbortSignal.timeout(15000) });
  if (r.status >= 300 && r.status < 400 && r.headers.get('location') && hops < 5) return fetchPage(new URL(r.headers.get('location'), u).href, hops + 1);
  if (!r.ok) throw Object.assign(new Error(`a página respondeu ${r.status}`), { code: 502 });
  const buf = Buffer.from(await r.arrayBuffer()).subarray(0, MAX_PAGE).toString('utf8');
  const type = r.headers.get('content-type') || '';
  return { url: u.href, ...(type.includes('html') ? htmlToText(buf) : { title: u.href, text: buf.slice(0, 12000) }) };
}

// ---------- modo direto (sem SearXNG) ----------
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const strip = (h) => decode(String(h || '').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
/** Lê a página de resultados "HTML" do DuckDuckGo (a versão sem JavaScript). */
function parseDuck(html) {
  const out = [];
  const re = /<a[^>]+class="result__a"[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>([\s\S]*?)(?=<a[^>]+class="result__a"|$)/g;
  let m;
  while ((m = re.exec(html))) {
    let url = decode(m[1]);
    const ud = url.match(/[?&]uddg=([^&]+)/);
    if (ud) url = decodeURIComponent(ud[1]);
    if (url.startsWith('//')) url = 'https:' + url;
    if (!/^https?:\/\//.test(url) || /duckduckgo\.com\/y\.js/.test(url)) continue; // pula anúncios
    const sn = (m[3].match(/class="result__snippet"[^>]*>([\s\S]*?)<\/a>/) || [])[1];
    out.push({ title: strip(m[2]) || url, url, content: strip(sn), engines: ['duckduckgo'] });
  }
  return out;
}
/** Lê a página de resultados do Bing (reserva quando o DuckDuckGo não traz nada). */
function parseBing(html) {
  const out = [];
  for (const block of html.match(/<li class="b_algo"[\s\S]*?<\/li>/g) || []) {
    const a = block.match(/<h2[^>]*>\s*<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!a) continue;
    let url = decode(a[1]);
    const ck = url.match(/[?&]u=a1([^&]+)/);
    if (ck) { try { url = Buffer.from(ck[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'); } catch { /* fica o original */ } }
    if (!/^https?:\/\//.test(url) || /bing\.com\/(ck|aclick)/.test(url)) continue;
    const sn = (block.match(/<p[^>]*>([\s\S]*?)<\/p>/) || [])[1];
    out.push({ title: strip(a[2]) || url, url, content: strip(sn), engines: ['bing'] });
  }
  return out;
}
const getHtml = (url) => fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'pt-BR,pt;q=0.9,en;q=0.7', accept: 'text/html' }, signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.text() : Promise.reject(new Error('HTTP ' + r.status))));
async function searchDirect(q, max) {
  const [duck, wiki] = await Promise.allSettled([
    getHtml(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(q)}&kl=br-pt`).then(parseDuck)
      .then(async (r) => (r.length ? r : parseBing(await getHtml(`https://www.bing.com/search?q=${encodeURIComponent(q)}&setlang=pt-br&cc=br`)))),
    fetch(`https://pt.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=2&srsearch=${encodeURIComponent(q)}`, { headers: { 'user-agent': 'RafaAI/1.0' }, signal: AbortSignal.timeout(10000) }).then((r) => r.json())
      .then((j) => (j.query?.search || []).map((x) => ({ title: x.title + ' — Wikipédia', url: `https://pt.wikipedia.org/wiki/${encodeURIComponent(x.title.replace(/ /g, '_'))}`, content: strip(x.snippet), engines: ['wikipedia'] }))),
  ]);
  const a = duck.status === 'fulfilled' ? duck.value : [], b = wiki.status === 'fulfilled' ? wiki.value : [];
  if (!a.length && !b.length) throw Object.assign(new Error(duck.status === 'rejected' ? 'o DuckDuckGo e o Bing não responderam' : 'nenhum resultado (o DuckDuckGo pode ter limitado por alguns minutos)'), { code: 502 });
  const seen = new Set();
  return [...a.slice(0, max - Math.min(1, b.length)), ...b, ...a.slice(max - Math.min(1, b.length))].filter((x) => !seen.has(x.url) && seen.add(x.url)).slice(0, max);
}

http.createServer(async (req, res) => {
  res.setHeader('access-control-allow-origin', '*');
  res.setHeader('access-control-allow-headers', 'content-type');
  if (req.method === 'OPTIONS') return res.end();
  const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/health') return send(200, { ok: true });
    if (u.pathname === '/search') {
      const q = (u.searchParams.get('q') || '').slice(0, 300).trim();
      if (!q) return send(400, { error: 'faltou o que pesquisar' });
      const max = Math.max(1, Math.min(10, Number(u.searchParams.get('max')) || 8));
      if (!SEARX) return send(200, { query: q, results: await searchDirect(q, max), via: 'direto' });
      const r = await fetch(`${SEARX}/search?format=json&language=pt-BR&safesearch=1&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) return send(502, { error: `o SearXNG respondeu ${r.status}` });
      const j = await r.json();
      const results = (j.results || []).filter((x) => /^https?:\/\//.test(x.url)).slice(0, max)
        .map((x) => ({ title: String(x.title || x.url).slice(0, 200), url: x.url, content: String(x.content || '').slice(0, 1500), engines: x.engines || [] }));
      return send(200, { query: q, results });
    }
    if (u.pathname === '/fetch') { const p = await fetchPage(u.searchParams.get('url') || ''); return send(200, { url: p.url, title: p.title || p.url, content: p.text }); }
    send(404, { error: 'não encontrado' });
  } catch (e) { send(e.code || 500, { error: e.message }); }
}).listen(PORT, process.env.HOST || '127.0.0.1', () => console.log(`[busca] pronto em http://localhost:${PORT} — modo ${SEARX ? 'SearXNG (' + SEARX + ')' : 'direto (DuckDuckGo + Wikipédia)'}. Deixe esta janela aberta.`));
module.exports = { parseDuck, parseBing };
