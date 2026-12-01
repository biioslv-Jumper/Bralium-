'use strict';
// Logs em arquivo (~/RafaStudio/logs/rafa-AAAA-MM-DD.log), usados pela área de diagnóstico.
const fs = require('fs');
const path = require('path');
const { dirs } = require('./paths');

function logDir() { const d = path.join(dirs().base, 'logs'); fs.mkdirSync(d, { recursive: true }); return d; }
function logFile() { return path.join(logDir(), `rafa-${new Date().toISOString().slice(0, 10)}.log`); }

function write(level, source, message, extra) {
  const line = JSON.stringify({ t: new Date().toISOString(), level, source, message: String(message).slice(0, 4000), ...(extra ? { extra } : {}) });
  try { fs.appendFileSync(logFile(), line + '\n'); } catch (_) { /* disco cheio/sem permissão: não derruba o app */ }
  return { ok: true };
}

/** Últimas linhas dos logs (mais recentes primeiro). */
function tail(limit = 200) {
  try {
    const files = fs.readdirSync(logDir()).filter((f) => f.endsWith('.log')).sort().reverse().slice(0, 3);
    const out = [];
    for (const f of files) {
      const lines = fs.readFileSync(path.join(logDir(), f), 'utf8').trim().split('\n').reverse();
      for (const l of lines) { try { out.push(JSON.parse(l)); } catch (_) {} if (out.length >= limit) return out; }
    }
    return out;
  } catch (_) { return []; }
}

/** Remove logs com mais de 14 dias. */
function prune() {
  try {
    const limit = Date.now() - 14 * 86400000;
    for (const f of fs.readdirSync(logDir())) { const p = path.join(logDir(), f); if (fs.statSync(p).mtimeMs < limit) fs.unlinkSync(p); }
  } catch (_) {}
}

module.exports = { write, tail, prune, logDir };
