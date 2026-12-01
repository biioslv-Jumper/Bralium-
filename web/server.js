'use strict';
// Modo navegador: serve a interface e expõe o serviço local em http://127.0.0.1:5177
// Útil quando o Electron não está disponível e para os testes automatizados.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const service = require('../core/service');

const PORT = Number(process.env.RAFA_PORT || 5177);
const DIST = path.join(__dirname, '..', 'dist');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.map': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.weba': 'audio/webm', '.opus': 'audio/ogg', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.flac': 'audio/flac', '.m4v': 'video/mp4' };

const JSON_FNS = new Set(['newWorkspace', 'saveProject', 'openProject', 'listProjects', 'defaultPaths', 'writeRecovery', 'readRecovery',
  'clearRecovery', 'exportBegin', 'exportEnd', 'exportCancel', 'systemInfo', 'convertAsset', 'detectSpeech', 'audioEnergy', 'ttsVoices', 'ttsSynthesize',
  'exportHistory', 'addExportHistory', 'clearExportHistory', 'getSettings', 'updateSettings', 'aiChat', 'aiImage', 'aiTts', 'aiTranscribe', 'libraryList', 'librarySave', 'libraryLoad', 'libraryRemove', 'pluginsList', 'pluginsSetEnabled', 'log', 'logsTail', 'diagnostics']);

function readBody(req, limit = 2 * 1024 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = []; let n = 0;
    req.on('data', (c) => { n += c.length; if (n > limit) { reject(new Error('Arquivo grande demais')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function send(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json' });
  res.end(JSON.stringify(obj));
}

function serveFile(req, res, file) {
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('não encontrado'); }
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const range = req.headers.range;
    if (range) { // necessário para <video>/<audio> navegarem no arquivo
      const m = /bytes=(\d*)-(\d*)/.exec(range);
      const start = m[1] ? Number(m[1]) : 0;
      const end = m[2] ? Number(m[2]) : st.size - 1;
      res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${st.size}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1 });
      return fs.createReadStream(file, { start, end }).pipe(res);
    }
    res.writeHead(200, { 'content-type': type, 'content-length': st.size, 'accept-ranges': 'bytes', 'cache-control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  });
}

function reveal(p) {
  const target = service.revealTarget(p);
  const cmd = process.platform === 'win32' ? ['explorer', ['/select,', target]]
    : process.platform === 'darwin' ? ['open', ['-R', target]]
    : ['xdg-open', [path.dirname(target)]];
  try { spawn(cmd[0], cmd[1], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); return true; } catch (_) { return false; }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      // Bloqueia chamadas vindas de outros sites abertos no navegador.
      const origin = req.headers.origin;
      if (req.method !== 'POST' || (origin && origin !== `http://${req.headers.host}`)) return send(res, 403, { error: 'Origem não permitida' });
      const fn = url.pathname.slice(5);
      if (fn === 'importAsset') {
        const bytes = await readBody(req);
        return send(res, 200, { result: service.importAsset({ assetsDir: url.searchParams.get('assetsDir'), name: url.searchParams.get('name'), bytes }) });
      }
      if (fn === 'exportAudio') {
        const bytes = await readBody(req, 2 * 1024 * 1024 * 1024);
        return send(res, 200, { result: service.exportAudio(url.searchParams.get('jobId'), bytes) });
      }
      if (fn === 'exportFrame') {
        const bytes = await readBody(req, 200 * 1024 * 1024);
        return send(res, 200, { result: await service.exportFrame(url.searchParams.get('jobId'), bytes) });
      }
      const body = await readBody(req, 200 * 1024 * 1024);
      const arg = body.length ? JSON.parse(body.toString('utf8')) : null;
      if (fn === 'revealFile') return send(res, 200, { result: reveal(arg) });
      if (!JSON_FNS.has(fn)) return send(res, 404, { error: 'Função desconhecida: ' + fn });
      return send(res, 200, { result: await service[fn](arg) });
    }
    if (url.pathname === '/asset') {
      const p = url.searchParams.get('p') || '';
      if (!service.isAllowed(p)) { res.writeHead(403); return res.end('negado'); }
      return serveFile(req, res, path.resolve(p));
    }
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
    const file = path.join(DIST, path.normalize(rel));
    if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
    serveFile(req, res, file);
  } catch (e) {
    console.error('[rafa]', e);
    send(res, 500, { error: e.message || String(e) });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Rafa Studio AI (modo navegador) em http://127.0.0.1:${PORT}`);
  if (!fs.existsSync(path.join(DIST, 'app.js'))) console.warn('Atenção: rode "npm run build" antes.');
});

module.exports = server;
