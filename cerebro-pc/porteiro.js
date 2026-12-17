// Porteiro do cérebro do PC: deixa a IA do site usar o Ollama deste PC pela internet, COM SENHA.
// O Ollama continua fechado (só 127.0.0.1:11434). Este porteiro escuta em 127.0.0.1:11500 e o Tailscale Funnel
// o publica em https://<seu-pc>.ts.net:10000. Só passa quem manda o cabeçalho x-rafa-token certo
// (a função "cerebro" do Supabase), e só para conversar/listar modelos — nada de baixar, apagar ou trocar modelos.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = Number(process.env.PORTEIRO_PORT || 11500);
const OLLAMA = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const TOKEN_FILE = path.join(__dirname, 'token.txt');
const MAX_BODY = 2 * 1024 * 1024;
const PERMITIDO = [['GET', /^\/v1\/models\/?$/], ['POST', /^\/v1\/chat\/completions\/?$/]];

function token() {
  if (!fs.existsSync(TOKEN_FILE)) fs.writeFileSync(TOKEN_FILE, crypto.randomBytes(32).toString('hex'));
  return fs.readFileSync(TOKEN_FILE, 'utf8').trim();
}

/** Lógica pura (testável): decide se o pedido pode passar. */
function check(method, url, headerToken, secret) {
  const p = (url || '').split('?')[0];
  if (!PERMITIDO.some(([m, re]) => m === method && re.test(p))) return { ok: false, status: 404, msg: 'caminho não permitido' };
  const a = Buffer.from(String(headerToken || '')), b = Buffer.from(secret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, status: 401, msg: 'senha do porteiro errada' };
  return { ok: true, path: p };
}

function start() {
  const secret = token();
  let ativos = 0;
  const srv = http.createServer((req, res) => {
    const c = check(req.method, req.url, req.headers['x-rafa-token'], secret);
    const quando = new Date().toLocaleTimeString('pt-BR');
    if (!c.ok) { res.writeHead(c.status, { 'content-type': 'application/json' }); res.end(JSON.stringify({ error: { message: c.msg } })); console.log(`${quando}  recusado ${c.status} ${req.method} ${req.url}`); return; }
    if (ativos >= 4) { res.writeHead(429, { 'content-type': 'application/json' }); res.end('{"error":{"message":"PC ocupado"}}'); return; }
    let size = 0; const chunks = [];
    req.on('data', (d) => { size += d.length; if (size > MAX_BODY) { res.writeHead(413); res.end(); req.destroy(); } else chunks.push(d); });
    req.on('end', () => {
      if (res.writableEnded) return;
      ativos++;
      const up = http.request(OLLAMA + c.path, { method: req.method, headers: { 'content-type': 'application/json' } }, (r) => {
        res.writeHead(r.statusCode || 502, { 'content-type': r.headers['content-type'] || 'application/json', 'cache-control': 'no-cache' });
        r.pipe(res);
        r.on('end', () => { ativos--; });
      });
      up.on('error', () => { ativos--; if (!res.headersSent) { res.writeHead(502, { 'content-type': 'application/json' }); res.end('{"error":{"message":"o Ollama deste PC não está aberto"}}'); } else res.end(); });
      req.on('close', () => { if (!res.writableEnded) up.destroy(); });
      up.end(Buffer.concat(chunks));
      console.log(`${quando}  ${req.method} ${c.path}`);
    });
  });
  srv.listen(PORT, '127.0.0.1', () => console.log(`Porteiro do cérebro ligado em http://127.0.0.1:${PORT} → ${OLLAMA}\nDeixe esta janela aberta (pode minimizar).`));
}

if (require.main === module) {
  if (process.argv.includes('--token')) console.log(token());
  else start();
}
module.exports = { check };
