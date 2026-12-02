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
const { buildDataset, buildModelfile } = require('./train/dataset');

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
    --python CAMINHO        Python com torch/peft para o treino LoRA (padrão: python3 / python)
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

function findBin(cands, args = ['--version']) {
  for (const c of cands.filter(Boolean)) { try { const r = spawnSync(c, args, { stdio: 'ignore', timeout: 15000 }); if (r.status === 0) return c; } catch { /* não tem */ } }
  return null;
}
let _ollama, _py;
const ollamaPath = () => (_ollama !== undefined ? _ollama : (_ollama = findBin([process.env.OLLAMA_BIN, 'ollama'])));
const pythonPath = () => (_py !== undefined ? _py : (_py = findBin([A.python, process.env.RAFA_PYTHON, 'python3', 'python'].filter(Boolean).map(String))));
function hasTorch(py) { try { return spawnSync(py, ['-c', 'import torch, peft, transformers'], { stdio: 'ignore', timeout: 120000 }).status === 0; } catch { return false; } }
function loraScript() { try { const s = require('./train/lora_train.py'); if (typeof s === 'string') return s; } catch { /* rodando do código-fonte */ } return fs.readFileSync(path.join(__dirname, 'train', 'lora_train.py'), 'utf8'); }
/** Roda um programa com argumentos fixos (sem shell) e entrega cada linha da saída. */
function runLines(cmd, args, onLine, opts = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], ...opts });
    let buf = '', err = '';
    p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l) onLine(l); } });
    p.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
    p.on('error', reject);
    p.on('close', (code) => { if (buf.trim()) onLine(buf.trim()); code === 0 ? resolve() : reject(Object.assign(new Error(err.trim().split('\n').slice(-3).join(' ') || `saiu com código ${code}`), { code })); });
  });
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
EXECUTORS.treino = async function treino(job, api, progress) {
  const p = job.payload || {};
  const base = String(p.base || 'qwen2.5:7b').replace(/[^\w.:\-\/]/g, '').slice(0, 80);
  const name = String(p.nome || 'rafa-ai').toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'rafa-ai';
  let mode = p.modo === 'lora' ? 'lora' : 'exemplos';
  const t0 = Date.now();
  const run = await api.call({ action: 'training', model: `${name} (${base})`, kind: mode === 'lora' ? 'lora' : 'exemplos' });
  const finish = async (status, extra) => api.call({ action: 'training', id: run.id, status, ...extra }).catch(() => {});
  try {
    await progress(5, 'Baixando as avaliações da nuvem…');
    const { events, rules } = await api.call({ action: 'dataset', limit: 3000 });
    const ds = buildDataset(events, rules);
    await progress(15, `Dados: ${ds.stats.bons} 👍, ${ds.stats.ruins} 👎, ${ds.stats.preferencias} preferências → ${ds.stats.exemplos} exemplos.`);
    if (!ds.stats.avaliacoes && !ds.prefs.length) throw new Error('Ainda não há avaliações. Use 👍/👎 no chat e no Rafa Studio antes de treinar.');
    const dir = path.join(WORK, job.id); fs.mkdirSync(dir, { recursive: true });
    const jsonl = path.join(dir, 'dados.jsonl');
    fs.writeFileSync(jsonl, ds.sft.map((x) => JSON.stringify(x)).join('\n') + '\n');
    const metrics = { ...ds.stats };
    let adapter = null;
    if (mode === 'lora') {
      const py = pythonPath();
      if (!py || !hasTorch(py)) { mode = 'exemplos'; await progress(20, 'Treino LoRA indisponível neste PC (falta Python com torch/peft) — fazendo o ajuste por exemplos.'); }
      else {
        const script = path.join(HOME, 'lora_train.py'); fs.writeFileSync(script, loraScript());
        const out = path.join(dir, 'adaptador');
        const hf = String(p.base_hf || 'meta-llama/Llama-3.2-3B-Instruct').replace(/[^\w.\-\/]/g, '');
        await progress(20, `Treinando LoRA sobre ${hf}…`);
        await runLines(py, [script, '--dados', jsonl, '--base', hf, '--saida', out, '--epocas', String(Math.min(5, Number(p.epocas) || 2))], (l) => {
          let j; try { j = JSON.parse(l); } catch { return; }
          if (j.evento === 'passo') { metrics.loss = j.loss; progress(20 + Math.round((60 * j.passo) / j.de), `Passo ${j.passo}/${j.de} · loss ${j.loss}`).catch(() => {}); }
          if (j.evento === 'fim') { metrics.loss = j.loss; if (j.eval_loss != null) metrics.eval_loss = j.eval_loss; }
          if (j.evento === 'inicio') metrics.dispositivo = j.dispositivo === 'cuda' ? (j.gpu || 'gpu') : 'cpu';
          if (j.evento === 'erro') metrics.erro = j.erro;
        });
        adapter = out;
      }
    }
    const modelfile = path.join(dir, 'Modelfile');
    fs.writeFileSync(modelfile, buildModelfile(mode === 'lora' && adapter ? String(p.base_lora || 'llama3.2:3b') : base, ds, adapter ? { adapter } : {}));
    const ol = ollamaPath();
    let aviso;
    if (ol) {
      await progress(85, `Criando o modelo "${name}" no Ollama…`);
      await runLines(ol, ['create', name, '-f', modelfile], () => {});
    } else aviso = 'Ollama não encontrado neste PC: o Modelfile foi salvo, mas o modelo não foi criado. Instale o Ollama e treine de novo.';
    metrics.minutos = Math.round((Date.now() - t0) / 600) / 100;
    const summary = path.join(dir, 'treino.json');
    fs.writeFileSync(summary, JSON.stringify({ modelo: name, base, modo: mode, metricas: metrics, preferencias: ds.prefs, evitar: ds.avoid }, null, 2));
    const files = [{ name: 'treino.json', path: await api.upload(job.id, summary, 'application/json'), type: 'json', size: fs.statSync(summary).size }];
    await finish('concluido', { dataset_size: ds.stats.exemplos, metrics, notes: `${mode === 'lora' ? 'LoRA' : 'Ajuste por exemplos'} → modelo "${name}"${ol ? '' : ' (sem Ollama)'}` });
    return { modelo: name, modo: mode, metricas: metrics, files, ...(aviso ? { aviso } : { dica: `No chat, toque em "Conectar cérebro" e escolha o modelo "${name}".` }) };
  } catch (e) {
    await finish('erro', { notes: e.message.slice(0, 500) });
    throw e;
  }
};

const ROLE_KINDS = { '3d': ['3d.modelo', '3d.personagem', '3d.cenario'], treino: ['treino'], base: ['ping'] };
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
