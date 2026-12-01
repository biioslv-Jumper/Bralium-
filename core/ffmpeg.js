'use strict';
// Localiza o FFmpeg: variável RAFA_FFMPEG > pacote ffmpeg-static > ffmpeg do sistema (PATH).
const { spawnSync } = require('child_process');
const fs = require('fs');

let cached = null;

function candidates() {
  const list = [];
  if (process.env.RAFA_FFMPEG) list.push(process.env.RAFA_FFMPEG);
  try {
    let p = require('ffmpeg-static');
    // Dentro de um pacote asar o binário fica em app.asar.unpacked.
    if (p) list.push(p.replace('app.asar', 'app.asar.unpacked'));
  } catch (_) { /* pacote opcional */ }
  list.push('ffmpeg');
  return list;
}

function findFfmpeg() {
  if (cached) return cached;
  for (const bin of candidates()) {
    if (bin !== 'ffmpeg' && !fs.existsSync(bin)) continue;
    try {
      const r = spawnSync(bin, ['-hide_banner', '-version'], { encoding: 'utf8', timeout: 8000 });
      if (r.status === 0) {
        const version = (r.stdout.split('\n')[0] || '').replace('ffmpeg version', '').trim().split(' ')[0];
        const enc = spawnSync(bin, ['-hide_banner', '-encoders'], { encoding: 'utf8', timeout: 8000 });
        const hasX264 = /libx264/.test(enc.stdout || '');
        cached = { found: true, path: bin, version, hasX264 };
        return cached;
      }
    } catch (_) { /* tenta o próximo */ }
  }
  return { found: false, path: null, version: null, hasX264: false };
}

module.exports = { findFfmpeg };
