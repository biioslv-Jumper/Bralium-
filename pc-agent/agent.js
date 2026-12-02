#!/usr/bin/env node
// Rafa AI — agente dos PCs.
// Fica ligado no PC, pega tarefas aprovadas no painel e devolve o resultado (modelos 3D, prévias, vídeos).
// Segurança: só executa tipos de tarefa da lista abaixo. Não existe "rodar comando" — nada de shell livre.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');
const { specFromText, build } = require('./3d/generate');
const { writeGlb } = require('./3d/gltf');
const { render, png, bounds, triangles, animDuration } = require('./3d/render');

const VERSION = '1.0.0';
const DEFAULT_URL = typeof __RAFA_URL__ !== 'undefined' ? __RAFA_URL__ : process.env.RAFA_SUPABASE_URL || '';
const DEFAULT_KEY = typeof __RAFA_KEY__ !== 'undefined' ? __RAFA_KEY__ : process.env.RAFA_SUPABASE_KEY || '';
const HOME = process.env.RAFA_AGENT_HOME || path.join(os.homedir(), '.rafa-agent');
const CONF = path.join(HOME, 'config.json');
const WORK = path.join(HOME, 'trabalhos');

// ---------- argumentos ----------
function args(argv) {
  const a = {};
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i];
    if (!k.startsWith('--')) continue;
    const key = k.slice(2);
    const v = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    a[key] = v;
  }
  return a;
}
const A = args(process.argv.slice(2));
const log = (...m) => console.log(new Date().toLocaleTimeString('pt-BR'), ...m);

if (A.ajuda || A.help) {
  console.log(`Rafa AI — agente dos PCs ${VERSION}

  Primeira vez (pegue o código no painel → PCs e tarefas → Conectar um PC):
    node rafa-agent.js --parear CODIGO --nome ryzen

  Depois, só ligar:
    node rafa-agent.js

  Opções:
    --papeis 3d,treino      o que este PC aceita fazer (padrão: 3d)
    --cerebro URL           Ollama para entender pedidos complicados (ex.: http://127.0.0.1:11434)
    --modelo NOME           modelo do Ollama (padrão: qwen2.5:7b)
    --sem-video             não gera o vídeo .mp4 (só .glb e prévia)
    --uma-vez               pega no máximo uma tarefa e sai (teste)
    --esquecer              apaga o token deste PC
`);
  process.exit(0);
}

function loadConf() { try { return JSON.parse(fs.readFileSync(CONF, 'utf8')); } catch { return {}; } }
function saveConf(c) { fs.mkdirSync(HOME, { recursive: true }); fs.writeFileSync(CONF, JSON.stringify(c, null, 2), { mode: 0o600 }); }

function specs() {
  const cpu = os.cpus()[0]?.model?.replace(/\s+/g, ' ').trim() || '?';
  return { cpu, cores: os.cpus().length, ramMB: Math.round(os.totalmem() / 1048576), os: `${os.platform()} ${os.release()}`, host: os.hostname(), agente: VERSION, ffmpeg: !!ffmpegPath(), node: process.version };
}
let _ff;
function ffmpegPath() {
  if (_ff !== undefined) return _ff;
  const cand = [process.env.FFMPEG, 'ffmpeg'].filter(Boolean);
  for (const c of cand) { try { const r = spawnSync(c, ['-version'], { stdio: 'ignore', timeout: 5000 }); if (r.status === 0) return (_ff = c); } catch { /* sem ffmpeg */ } }
  return (_ff = null);
}

// ---------- conversa com a nuvem ----------
class Api {
  constructor(url, key, token) { this.url = url.replace(/\/$/, ''); this.key = key; this.token = token; }
  async call(body) {
    const r = await fetch(`${this.url}/functions/v1/agent`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: this.key, ...(this.token ? { 'x-agent-token': this.token } : {}) }, body: JSON.stringify(body) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(j.error || `HTTP ${r.status}`); e.status = r.status; throw e; }
    return j;
  }
  async upload(jobId, file, contentType) {
    const { url } = await this.call({ action: 'upload', job_id: jobId, name: path.basename(file), content_type: contentType });
    const full = /^https?:/.test(url) ? url : `${this.url}/storage/v1${url}`;
    const r = await fetch(full, { method: 'PUT', headers: { 'content-type': contentType, 'x-upsert': 'true' }, body: fs.readFileSync(file) });
    if (!r.ok) throw new Error(`Falha ao enviar ${path.basename(file)}: HTTP ${r.status} ${(await r.text()).slice(0, 200)}`);
    return `${jobId}/${path.basename(file)}`;
  }
}

// ---------- cérebro opcional (Ollama) ----------
async function specWithBrain(text, kind) {
  const base = specFromText(text, kind);
  if (!A.cerebro) return base;
  try {
    const r = await fetch(String(A.cerebro).replace(/\/$/, '') + '/api/chat', {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(60000),
      body: JSON.stringify({ model: A.modelo || 'qwen2.5:7b', stream: false, format: 'json', messages: [
        { role: 'system', content: 'Converta o pedido em JSON {"category":"personagem|modelo|cenario","kind":"...","color":"...","anim":"...","night":false}. kinds personagem: dragao, robo, gato, cachorro, passaro, peixe, humano. modelo: casa, arvore, carro, foguete, espada, mesa, cadeira, castelo, trofeu. cenario: cidade, floresta, montanhas, deserto, praia, espaco, sala. cores: vermelho, azul, verde, amarelo, roxo, laranja, preto, branco, rosa, dourado, cinza, marrom, prata, ciano. anim: voar, andar, pular, nadar, acenar, girar, parado. Responda só o JSON.' },
        { role: 'user', content: text },
      ] }),
    });
    const j = JSON.parse((await r.json()).message?.content || '{}');
    const merged = { ...base };
    for (const k of ['category', 'kind', 'color', 'anim']) if (typeof j[k] === 'string' && j[k]) merged[k] = j[k];
    if (typeof j.night === 'boolean') merged.night = j.night;
    return merged;
  } catch (e) { log('Cérebro indisponível, usando o entendimento por palavras:', e.message); return base; }
}

// ---------- vídeo (precisa do ffmpeg instalado no PC) ----------
async function makeVideo(glb, file, spec, onProgress) {
  const ff = ffmpegPath(); if (!ff) return null;
  const W = 640, H = 480, FPS = 24;
  const dur = animDuration(glb);
  const scenic = spec.category === 'cenario';
  const seconds = scenic ? 8 : spec.category === 'modelo' ? 6 : Math.min(8, Math.max(4, Math.ceil(4 / (dur || 4)) * (dur || 4)));
  const frames = Math.round(seconds * FPS);
  // enquadramento fixo (pega a pose em vários instantes para não "pular")
  let frame;
  if (!scenic) {
    const all = [];
    for (let i = 0; i < 6; i++) all.push(...triangles(glb, (dur || 1) * i / 6).tris);
    frame = bounds(all);
  }
  const p = spawn(ff, ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file], { stdio: ['pipe', 'ignore', 'pipe'] });
  let err = ''; p.stderr.on('data', (d) => { err += d; });
  const done = new Promise((res) => p.on('close', res));
  for (let i = 0; i < frames; i++) {
    const t = i / FPS;
    const yaw = scenic ? 20 + 50 * (i / frames) : spec.category === 'modelo' ? 30 : 30 + 25 * Math.sin((i / frames) * Math.PI * 2);
    const img = render(glb, { width: W, height: H, t, yaw, frame });
    if (!p.stdin.write(img.rgb)) await new Promise((r) => p.stdin.once('drain', r));
    if (i % 12 === 0) await onProgress(40 + Math.round((50 * i) / frames));
  }
  p.stdin.end();
  const code = await done;
  if (code !== 0) throw new Error('ffmpeg falhou: ' + err.slice(0, 300));
  return file;
}

// ---------- executores (lista fechada) ----------
const EXECUTORS = {
  async ping() { return { pong: true, specs: specs() }; },
  async '3d'(job, api, progress) {
    const text = String(job.payload?.detalhes || job.payload?.pedido || '').slice(0, 500);
    const spec = await specWithBrain(text, job.kind);
    await progress(10, `Entendi: ${spec.category} · ${spec.kind}${spec.color ? ' · ' + spec.color : ''}${spec.anim ? ' · ' + spec.anim : ''}`);
    const dir = path.join(WORK, job.id); fs.mkdirSync(dir, { recursive: true });
    const glb = writeGlb(build(spec));
    const base = `${spec.kind}${spec.color ? '-' + spec.color : ''}`;
    const glbFile = path.join(dir, base + '.glb'); fs.writeFileSync(glbFile, glb);
    await progress(25, 'Modelo 3D montado. Gerando a prévia…');
    const prev = path.join(dir, 'previa.png');
    fs.writeFileSync(prev, png(render(glb, { width: 640, height: 480, t: 0.25 })));
    let video = null;
    if (!A['sem-video'] && ffmpegPath()) {
      await progress(40, 'Renderizando o vídeo…');
      video = await makeVideo(glb, path.join(dir, base + '.mp4'), spec, (p) => progress(p));
    }
    await progress(92, 'Enviando os arquivos…');
    const files = [{ name: path.basename(glbFile), path: await api.upload(job.id, glbFile, 'model/gltf-binary'), type: 'glb', size: glb.length }];
    files.push({ name: 'previa.png', path: await api.upload(job.id, prev, 'image/png'), type: 'png', size: fs.statSync(prev).size });
    if (video) files.push({ name: path.basename(video), path: await api.upload(job.id, video, 'video/mp4'), type: 'mp4', size: fs.statSync(video).size });
    return { spec, files, preview: files[1].path, ...(video ? {} : { aviso: ffmpegPath() ? undefined : 'Instale o ffmpeg neste PC para gerar também o vídeo .mp4.' }) };
  },
};
const ROLE_KINDS = { '3d': ['3d.modelo', '3d.personagem', '3d.cenario'], base: ['ping'] };
const executorFor = (kind) => (kind.startsWith('3d.') ? EXECUTORS['3d'] : EXECUTORS[kind]);

async function runJob(api, job) {
  log(`Tarefa ${job.id}: ${job.kind} — ${String(job.payload?.detalhes || '').slice(0, 80)}`);
  let lines = [];
  let cancelled = false;
  const progress = async (p, msg) => {
    if (msg) { lines.push(msg); log('  ' + msg); }
    try { await api.call({ action: 'update', job_id: job.id, progress: p, ...(msg ? { log: lines.join('\n') } : {}) }); }
    catch (e) { if (e.status === 409) { cancelled = true; throw new Error('Tarefa cancelada no painel.'); } }
  };
  const ex = executorFor(job.kind);
  try {
    if (!ex) throw new Error(`Tipo "${job.kind}" não é executado por este agente.`);
    const result = await ex(job, api, progress);
    lines.push('Pronto.');
    await api.call({ action: 'update', job_id: job.id, status: 'feito', result, log: lines.join('\n') });
    log('  Pronto.');
  } catch (e) {
    log('  Erro:', e.message);
    if (!cancelled) await api.call({ action: 'update', job_id: job.id, status: 'erro', result: { erro: e.message }, log: lines.concat('Erro: ' + e.message).join('\n') }).catch(() => {});
  }
}

async function main() {
  const conf = loadConf();
  if (A.esquecer) { saveConf({}); console.log('Token apagado. Para conectar de novo, use --parear.'); return; }
  const url = String(A.url || conf.url || DEFAULT_URL);
  const key = String(A.chave || conf.key || DEFAULT_KEY);
  if (!url || !key) { console.error('Falta o endereço da nuvem. Use --url e --chave (ou baixe o agente pelo painel, que já vem configurado).'); process.exit(1); }
  const roles = String(A.papeis || conf.roles?.join(',') || '3d').split(',').map((s) => s.trim()).filter(Boolean);

  if (A.parear) {
    const name = String(A.nome || os.hostname()).slice(0, 40);
    const r = await new Api(url, key).call({ action: 'pair', code: String(A.parear), name, roles, specs: specs(), replace: !!A.substituir });
    saveConf({ url, key, device_id: r.device_id, token: r.token, roles });
    console.log(`PC conectado como "${r.device_id}". Agora é só deixar rodando: node ${path.basename(process.argv[1])}`);
    if (!A.continuar) return;
  }
  const c2 = loadConf();
  if (!c2.token) { console.error('Este PC ainda não foi pareado. Pegue um código no painel (PCs e tarefas → Conectar um PC) e rode com --parear CODIGO --nome NOME.'); process.exit(1); }
  const api = new Api(c2.url || url, c2.key || key, c2.token);
  const kinds = ['ping', ...roles.flatMap((r) => ROLE_KINDS[r] || [])];
  await api.call({ action: 'heartbeat', specs: specs(), roles });
  log(`Agente ligado como "${c2.device_id}". Aceita: ${kinds.join(', ')}. Ctrl+C para parar.`);
  if (!ffmpegPath()) log('Aviso: ffmpeg não encontrado — os modelos saem sem o vídeo .mp4.');

  let stop = false, wait = 5000, lastBeat = Date.now();
  process.on('SIGINT', () => { if (stop) process.exit(0); stop = true; log('Parando… (Ctrl+C de novo para sair já)'); });
  while (!stop) {
    try {
      if (Date.now() - lastBeat > 60000) { await api.call({ action: 'heartbeat' }); lastBeat = Date.now(); }
      const { job } = await api.call({ action: 'next', kinds });
      wait = 5000;
      if (job) { await runJob(api, job); if (A['uma-vez']) break; continue; }
      if (A['uma-vez']) break;
    } catch (e) {
      if (e.status === 401) { console.error(e.message); process.exit(1); }
      log('Sem conexão com a nuvem:', e.message, `— tentando de novo em ${Math.round(wait / 1000)} s`);
      wait = Math.min(60000, wait * 2);
    }
    await new Promise((r) => setTimeout(r, Number(A.intervalo) || wait));
  }
  await api.call({ action: 'heartbeat', status: 'offline' }).catch(() => {});
}

if (require.main === module) main().catch((e) => { console.error(e.message); process.exit(1); });
module.exports = { EXECUTORS, Api, specs };
