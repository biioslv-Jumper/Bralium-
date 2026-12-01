'use strict';
// Exportação MP4: o renderizador envia quadros JPEG, que são canalizados ao FFmpeg (H.264 + AAC).
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { findFfmpeg } = require('./ffmpeg');

const QUALITY = {
  alta: { crf: 18, preset: 'medium' },
  media: { crf: 21, preset: 'fast' },
  rapida: { crf: 24, preset: 'veryfast' },
};

const jobs = new Map();
let nextId = 1;

function uniquePath(p) {
  if (!fs.existsSync(p)) return p;
  const ext = path.extname(p);
  const base = p.slice(0, -ext.length);
  for (let i = 2; i < 1000; i++) {
    const c = `${base} (${i})${ext}`;
    if (!fs.existsSync(c)) return c;
  }
  return `${base}-${Date.now()}${ext}`;
}

function begin({ outPath, width, height, fps, totalFrames, quality = 'alta' }) {
  const ff = findFfmpeg();
  if (!ff.found) throw new Error('FFmpeg não encontrado. Rode "npm install" (instala ffmpeg-static) ou instale o FFmpeg no sistema.');
  if (!outPath.toLowerCase().endsWith('.mp4')) outPath += '.mp4';
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  outPath = uniquePath(outPath);
  const tmpPath = outPath + '.part.mp4';
  const duration = totalFrames / fps;
  const q = QUALITY[quality] || QUALITY.alta;
  const w = width % 2 ? width + 1 : width;
  const h = height % 2 ? height + 1 : height;

  const video = ff.hasX264
    ? ['-c:v', 'libx264', '-preset', q.preset, '-crf', String(q.crf), '-profile:v', 'high', '-pix_fmt', 'yuv420p']
    : ['-c:v', 'mpeg4', '-q:v', '2', '-pix_fmt', 'yuv420p'];

  const args = [
    '-hide_banner', '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', 'pipe:0',
    // Faixa de áudio silenciosa: algumas redes sociais rejeitam vídeos sem áudio.
    '-f', 'lavfi', '-t', duration.toFixed(3), '-i', 'anullsrc=r=48000:cl=stereo',
    '-map', '0:v', '-map', '1:a',
    '-vf', `scale=${w}:${h}:flags=lanczos,format=yuv420p`,
    ...video,
    '-r', String(fps),
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    '-f', 'mp4', tmpPath,
  ];
  const proc = spawn(ff.path, args, { stdio: ['pipe', 'ignore', 'pipe'] });
  const id = String(nextId++);
  const job = { id, proc, outPath, tmpPath, frames: 0, totalFrames, stderr: '', error: null, done: null };
  proc.stderr.on('data', (d) => { job.stderr = (job.stderr + d.toString()).slice(-4000); });
  proc.stdin.on('error', (e) => { job.error = job.error || e; });
  job.done = new Promise((resolve) => proc.on('close', (code) => resolve(code)));
  jobs.set(id, job);
  return { jobId: id, outPath, encoder: ff.hasX264 ? 'H.264 (libx264)' : 'MPEG-4' };
}

function getJob(id) {
  const job = jobs.get(String(id));
  if (!job) throw new Error('Exportação não encontrada: ' + id);
  return job;
}

async function frame(id, bytes) {
  const job = getJob(id);
  if (job.error) throw new Error('FFmpeg falhou: ' + (job.stderr || job.error.message));
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  const ok = job.proc.stdin.write(buf);
  job.frames++;
  if (!ok) await new Promise((r) => job.proc.stdin.once('drain', r));
  return { frames: job.frames };
}

async function end(id) {
  const job = getJob(id);
  job.proc.stdin.end();
  const code = await job.done;
  jobs.delete(job.id);
  if (code !== 0) {
    try { fs.unlinkSync(job.tmpPath); } catch (_) {}
    throw new Error(`FFmpeg terminou com código ${code}: ${job.stderr.trim()}`);
  }
  fs.renameSync(job.tmpPath, job.outPath);
  const size = fs.statSync(job.outPath).size;
  return { outPath: job.outPath, size, frames: job.frames };
}

async function cancel(id) {
  const job = jobs.get(String(id));
  if (!job) return { cancelled: false };
  try { job.proc.stdin.destroy(); } catch (_) {}
  job.proc.kill('SIGKILL');
  await job.done;
  jobs.delete(job.id);
  try { fs.unlinkSync(job.tmpPath); } catch (_) {}
  return { cancelled: true };
}

module.exports = { begin, frame, end, cancel };
