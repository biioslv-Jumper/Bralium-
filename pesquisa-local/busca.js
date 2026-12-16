// Pesquisa própria do Rafa AI (sem cota): ponte entre o chat e o SearXNG que roda no seu PC.
//   GET /search?q=...   → resultados do SearXNG (Google, Bing, DuckDuckGo, Wikipedia… juntos)
//   GET /fetch?url=...  → lê uma página da internet e devolve só o texto
//   GET /health         → "ok"
// Só aceita endereços públicos (nunca a sua rede de casa) e responde com CORS para o chat.
'use strict';
const http = require('http');
const dns = require('dns').promises;
const net = require('net');

const PORT = Number(process.env.PORT || 8890);
const SEARX = (process.env.SEARXNG_URL || 'http://searxng:8080').replace(/\/$/, '');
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
  const r = await fetch(u, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (RafaAI pesquisa)', accept: 'text/html,text/plain;q=0.9,*/*;q=0.5' }, signal: AbortSignal.timeout(15000) });
  if (r.status >= 300 && r.status < 400 && r.headers.get('location') && hops < 5) return fetchPage(new URL(r.headers.get('location'), u).href, hops + 1);
  if (!r.ok) throw Object.assign(new Error(`a página respondeu ${r.status}`), { code: 502 });
  const buf = Buffer.from(await r.arrayBuffer()).subarray(0, MAX_PAGE).toString('utf8');
  const type = r.headers.get('content-type') || '';
  return { url: u.href, ...(type.includes('html') ? htmlToText(buf) : { title: u.href, text: buf.slice(0, 12000) }) };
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
      const r = await fetch(`${SEARX}/search?format=json&language=pt-BR&safesearch=1&q=${encodeURIComponent(q)}`, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) return send(502, { error: `o SearXNG respondeu ${r.status}` });
      const j = await r.json();
      const results = (j.results || []).filter((x) => /^https?:\/\//.test(x.url)).slice(0, Number(u.searchParams.get('max')) || 8)
        .map((x) => ({ title: String(x.title || x.url).slice(0, 200), url: x.url, content: String(x.content || '').slice(0, 1500), engines: x.engines || [] }));
      return send(200, { query: q, results });
    }
    if (u.pathname === '/fetch') { const p = await fetchPage(u.searchParams.get('url') || ''); return send(200, { url: p.url, title: p.title || p.url, content: p.text }); }
    send(404, { error: 'não encontrado' });
  } catch (e) { send(e.code || 500, { error: e.message }); }
}).listen(PORT, () => console.log(`[busca] pronto na porta ${PORT} (SearXNG: ${SEARX})`));
