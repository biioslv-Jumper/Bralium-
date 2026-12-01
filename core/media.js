'use strict';
// Processamento de mídia com FFmpeg: conversão (AVI/MKV/codecs não suportados), detecção de silêncio e análise.
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { findFfmpeg } = require('./ffmpeg');

function run(args, { timeoutMs = 30 * 60 * 1000 } = {}) {
  const ff = findFfmpeg();
  if (!ff.found) throw new Error('FFmpeg não encontrado.');
  return new Promise((resolve, reject) => {
    const p = spawn(ff.path, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    const timer = setTimeout(() => { p.kill('SIGKILL'); reject(new Error('Tempo esgotado no FFmpeg')); }, timeoutMs);
    p.stderr.on('data', (d) => { err += d; if (err.length > 2e6) err = err.slice(-1e6); });
    p.on('close', (code) => { clearTimeout(timer); code === 0 ? resolve(err) : reject(new Error(err.trim().split('\n').slice(-4).join('\n') || 'FFmpeg falhou')); });
  });
}

/** Converte um arquivo para formato reproduzível pelo editor: vídeo → MP4 (H.264/AAC), áudio → WAV. */
async function convert(src, kind) {
  const dir = path.dirname(src);
  const stem = path.basename(src, path.extname(src));
  const out = path.join(dir, `${stem}-conv.${kind === 'video' ? 'mp4' : 'wav'}`);
  const ff = findFfmpeg();
  const args = kind === 'video'
    ? ['-hide_banner', '-y', '-loglevel', 'error', '-i', src, '-c:v', ff.hasX264 ? 'libx264' : 'mpeg4', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', out]
    : ['-hide_banner', '-y', '-loglevel', 'error', '-i', src, '-vn', '-c:a', 'pcm_s16le', '-ar', '48000', out];
  await run(args);
  return out;
}

/**
 * Detecta trechos com fala/som (fora do silêncio). Retorna segmentos [{start,end}] em segundos.
 * Usado para sincronizar legendas com a narração e para cortar silêncio (edição automática).
 */
async function detectSpeech(file, { noiseDb = -35, minSilence = 0.3 } = {}) {
  const log = await run(['-hide_banner', '-nostats', '-i', file, '-af', `silencedetect=noise=${noiseDb}dB:d=${minSilence}`, '-f', 'null', '-']);
  const durM = /Duration: (\d+):(\d+):(\d+\.\d+)/.exec(log);
  const duration = durM ? Number(durM[1]) * 3600 + Number(durM[2]) * 60 + Number(durM[3]) : 0;
  const silences = [];
  let cur = null;
  for (const line of log.split('\n')) {
    const s = /silence_start: (-?[\d.]+)/.exec(line);
    const e = /silence_end: ([\d.]+)/.exec(line);
    if (s) cur = { start: Math.max(0, Number(s[1])) };
    if (e && cur) { cur.end = Number(e[1]); silences.push(cur); cur = null; }
  }
  if (cur) silences.push({ start: cur.start, end: duration });
  const speech = [];
  let t = 0;
  for (const s of silences) {
    if (s.start - t > 0.05) speech.push({ start: round(t), end: round(s.start) });
    t = s.end;
  }
  if (duration - t > 0.05) speech.push({ start: round(t), end: round(duration) });
  return { duration: round(duration), silences: silences.map((s) => ({ start: round(s.start), end: round(s.end) })), speech };
}

/** Envelope de energia (RMS por janela) — usado para detectar batidas e momentos de destaque. */
async function energy(file, windowSec = 0.05) {
  const ff = findFfmpeg();
  return new Promise((resolve, reject) => {
    const p = spawn(ff.path, ['-hide_banner', '-loglevel', 'error', '-i', file, '-vn', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'], { stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks = [];
    p.stdout.on('data', (d) => chunks.push(d));
    p.on('close', (code) => {
      if (code !== 0) return reject(new Error('Falha ao analisar áudio'));
      const buf = Buffer.concat(chunks);
      const n = Math.floor(8000 * windowSec);
      const out = [];
      for (let i = 0; i + n * 2 <= buf.length; i += n * 2) {
        let sum = 0;
        for (let j = 0; j < n; j++) { const v = buf.readInt16LE(i + j * 2) / 32768; sum += v * v; }
        out.push(Math.sqrt(sum / n));
      }
      resolve({ windowSec, values: out });
    });
  });
}

function round(n) { return Math.round(n * 1000) / 1000; }

module.exports = { convert, detectSpeech, energy, run };
