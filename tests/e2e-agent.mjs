// Teste do agente dos PCs: Edge Function (lógica real) + agente real rodando como processo + uploads.
// Rode com: node --import tsx tests/e2e-agent.mjs
import http from 'http';
import fs from 'fs';
import os from 'os';
import path from 'path';
import assert from 'assert/strict';
import { spawn } from 'child_process';
import { createRequire } from 'module';
import { handle, HttpError, sha256 } from '../supabase/functions/agent/logic.ts';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const { readGlb } = require(path.join(ROOT, 'pc-agent/3d/gltf.js'));

// ---------- banco em memória com a mesma interface do Supabase ----------
const db = { pairings: [], devices: [], tokens: [], jobs: [], changes: [], training: [], files: {} };
let seq = 1;
const store = {
  async pairingByHash(h) { return db.pairings.find((p) => p.code_hash === h) || null; },
  async usePairing(id, dev) { const p = db.pairings.find((x) => x.id === id); if (!p || p.used_at) return false; p.used_at = new Date().toISOString(); p.device_id = dev; return true; },
  async deviceById(id) { return db.devices.find((d) => d.id === id) || null; },
  async upsertDevice(d) { const i = db.devices.findIndex((x) => x.id === d.id); if (i >= 0) db.devices[i] = { ...db.devices[i], ...d }; else db.devices.push(d); },
  async setToken(dev, h) { db.tokens = db.tokens.filter((t) => t.device_id !== dev); db.tokens.push({ device_id: dev, token_hash: h }); },
  async deviceByTokenHash(h) { const t = db.tokens.find((x) => x.token_hash === h); return t ? db.devices.find((d) => d.id === t.device_id) : null; },
  async touchDevice(id, patch) { Object.assign(db.devices.find((d) => d.id === id), patch); },
  async candidateJobs() { return db.jobs.filter((j) => j.status === 'pendente').map((j) => ({ ...j })); },
  async claimJob(id, dev, now) { const j = db.jobs.find((x) => x.id === id); if (!j || j.status !== 'pendente') return null; Object.assign(j, { status: 'executando', claimed_by: dev, started_at: now }); return { ...j }; },
  async jobById(id) { const j = db.jobs.find((x) => x.id === id); return j ? { ...j } : null; },
  async updateJob(id, patch) { Object.assign(db.jobs.find((x) => x.id === id), patch); },
  async signedUpload(p) { return { url: `/object/upload/sign/resultados/${p}?token=t${seq++}`, path: p }; },
  async addChange(r) { db.changes.push(r); },
  async insertTraining(r) { const row = { id: 'tr' + seq++, ...r }; db.training.push(row); return { id: row.id }; },
  async dataset(limit) { return { events: (db.events || []).slice(0, limit), rules: db.rules || [] }; },
  async updateTraining(id, dev, patch) { const r = db.training.find((x) => x.id === id && x.device_id === dev); if (!r) return false; Object.assign(r, patch); return true; },
};
const job = (o) => { const j = { id: 'job' + seq++, kind: '3d.personagem', status: 'pendente', device_id: null, needs_confirmation: true, confirmed_at: null, claimed_by: null, payload: {}, created_at: new Date().toISOString(), ...o }; db.jobs.push(j); return j; };

const srv = http.createServer((req, res) => {
  const chunks = []; req.on('data', (c) => chunks.push(c));
  req.on('end', async () => {
    const send = (c, o) => { res.statusCode = c; res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(o)); };
    if (req.headers.apikey !== 'pk_test' && req.url.startsWith('/functions')) return send(401, { error: 'apikey' });
    if (req.url === '/functions/v1/agent' && req.method === 'POST') {
      try { send(200, await handle(store, JSON.parse(Buffer.concat(chunks).toString() || '{}'), req.headers['x-agent-token'] || null)); }
      catch (e) { e instanceof HttpError ? send(e.status, { error: e.message }) : (console.error(e), send(500, { error: 'x' })); }
      return;
    }
    const m = req.url.match(/^\/storage\/v1\/object\/upload\/sign\/resultados\/([^?]+)\?token=/);
    if (m && req.method === 'PUT') { db.files[decodeURIComponent(m[1])] = { type: req.headers['content-type'], data: Buffer.concat(chunks) }; return send(200, { Key: m[1] }); }
    send(404, {});
  });
});
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const URL_ = `http://127.0.0.1:${srv.address().port}`;
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'rafa-agent-'));

function agent(...a) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [path.join(ROOT, 'pc-agent/agent.js'), '--url', URL_, '--chave', 'pk_test', ...a], { env: { ...process.env, RAFA_AGENT_HOME: HOME } });
    let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code, out }));
  });
}
let ok = 0; const step = (m) => { ok++; console.log('  ✓ ' + m); };
console.log('Agente dos PCs');

// 1. pareamento
db.pairings.push({ id: 'p1', code_hash: await sha256('ABCD2345'), expires_at: new Date(Date.now() + 600000).toISOString(), used_at: null, created_by: 'eu@x.com' });
db.pairings.push({ id: 'p2', code_hash: await sha256('VENCIDO1'), expires_at: new Date(Date.now() - 1000).toISOString(), used_at: null, created_by: 'eu@x.com' });
let r = await agent('--parear', 'VENC-IDO1', '--nome', 'Ryzen');
assert.notEqual(r.code, 0); assert.match(r.out, /inválido ou vencido/); step('código vencido é recusado');
r = await agent('--parear', 'abcd-2345', '--nome', 'Ryzen 5500');
assert.equal(r.code, 0, r.out); assert.match(r.out, /conectado como "ryzen-5500"/);
const conf = JSON.parse(fs.readFileSync(path.join(HOME, 'config.json'), 'utf8'));
assert.equal(conf.device_id, 'ryzen-5500'); assert.equal(conf.token.length, 64);
assert.equal(db.tokens[0].token_hash, await sha256(conf.token)); assert.ok(!JSON.stringify(db).includes(conf.token), 'token não fica guardado em texto');
assert.equal(db.devices[0].owner_email, 'eu@x.com'); assert.ok(db.devices[0].specs.cpu); assert.equal(db.changes[0].kind, 'pc');
step('pareia com o código, guarda só o hash do token e registra o PC');
r = await agent('--parear', 'ABCD2345', '--nome', 'Outro');
assert.notEqual(r.code, 0); step('o mesmo código não serve duas vezes');

// 2. o que o agente NÃO pode pegar
const naoConfirmada = job({ payload: { detalhes: 'gato' }, status: 'aguardando_confirmacao' });
const semConfirmar = job({ payload: { detalhes: 'gato' } }); // pendente mas sem confirmed_at
const perigosa = job({ kind: 'outro', needs_confirmation: false, payload: { detalhes: 'rm -rf /' } });
const arquivos = job({ kind: 'arquivos', confirmed_at: new Date().toISOString(), payload: { detalhes: 'apagar pasta' } });
const outroPc = job({ device_id: 'xeon', confirmed_at: new Date().toISOString(), payload: { detalhes: 'casa' }, kind: '3d.modelo' });
r = await agent('--uma-vez', '--sem-video');
assert.equal(r.code, 0, r.out);
for (const j of [naoConfirmada, semConfirmar, perigosa, arquivos, outroPc]) assert.equal(db.jobs.find((x) => x.id === j.id).claimed_by, null, j.kind);
step('ignora tarefa sem confirmação, tipos sem executor seguro (outro/arquivos) e tarefa de outro PC');

// 3. tarefa aprovada → modelo, prévia e vídeo
const dragao = job({ device_id: 'ryzen', confirmed_at: new Date().toISOString(), payload: { detalhes: 'um dragão azul voando', origem: 'chat' } });
r = await agent('--uma-vez');
assert.equal(r.code, 0, r.out);
const d = db.jobs.find((x) => x.id === dragao.id);
assert.equal(d.status, 'feito', r.out); assert.equal(d.progress, 100); assert.equal(d.claimed_by, 'ryzen-5500');
assert.equal(d.result.spec.kind, 'dragao'); assert.equal(d.result.spec.color, 'azul');
assert.match(d.log, /Entendi: personagem · dragao · azul · voar/);
const glb = db.files[`${dragao.id}/dragao-azul.glb`]; assert.ok(glb, Object.keys(db.files).join());
const { json } = readGlb(glb.data);
assert.equal(json.asset.version, '2.0'); assert.ok(json.animations[0].channels.length >= 5); assert.equal(glb.type, 'model/gltf-binary');
assert.equal(db.files[`${dragao.id}/previa.png`].data.subarray(1, 4).toString(), 'PNG');
const hasFf = d.result.files.some((f) => f.type === 'mp4');
if (hasFf) assert.ok(db.files[`${dragao.id}/dragao-azul.mp4`].data.length > 10000);
step(`tarefa aprovada vira .glb animado + prévia${hasFf ? ' + vídeo .mp4' : ''}, com progresso e resultado no painel`);

// 4. cancelamento no meio
const casa = job({ kind: '3d.cenario', confirmed_at: new Date().toISOString(), payload: { detalhes: 'floresta' } });
const origUpdate = store.updateJob;
store.updateJob = async (id, patch) => { await origUpdate(id, patch); if (id === casa.id && patch.progress === 25) db.jobs.find((x) => x.id === id).status = 'cancelado'; };
r = await agent('--uma-vez', '--sem-video');
store.updateJob = origUpdate;
assert.equal(db.jobs.find((x) => x.id === casa.id).status, 'cancelado'); assert.match(r.out, /cancelada no painel/);
assert.ok(!Object.keys(db.files).some((k) => k.startsWith(casa.id)));
step('se cancelar no painel, o PC para e não envia nada');

// 5. token revogado / falso; ações de outro PC
db.tokens = [];
r = await agent('--uma-vez');
assert.notEqual(r.code, 0); assert.match(r.out, /revogado/); step('token revogado no painel derruba o agente');
await assert.rejects(handle(store, { action: 'next' }, 'x'.repeat(64)), /inválido/);
await store.setToken('ryzen-5500', await sha256('tok-a'));
db.devices.push({ id: 'xeon', name: 'Xeon', roles: [], specs: {} }); await store.setToken('xeon', await sha256('tok-b'));
await assert.rejects(handle(store, { action: 'update', job_id: dragao.id, status: 'erro' }, 'tok-b'), /não encontrada/);
await assert.rejects(handle(store, { action: 'upload', job_id: dragao.id, name: 'x.glb' }, 'tok-b'), /não encontrada/);
await assert.rejects(handle(store, { action: 'upload', job_id: dragao.id, name: 'virus.exe' }, 'tok-a'), /não permitido/);
const up = await handle(store, { action: 'upload', job_id: dragao.id, name: '../../etc/passwd.png' }, 'tok-a');
assert.ok(!up.path.includes('..') && !up.path.split('/').slice(1).join('/').includes('/'), up.path);
step('um PC não mexe nas tarefas de outro; uploads só com nomes e tipos seguros');

// 6. treino (usado na etapa 4)
const t = await handle(store, { action: 'training', model: 'qwen2.5:7b', kind: 'lora-texto', dataset_size: 120 }, 'tok-a');
assert.equal(db.training[0].device_id, 'ryzen-5500'); assert.equal(db.training[0].status, 'executando');
await handle(store, { action: 'training', id: t.id, status: 'concluido', metrics: { loss: 0.42, ruim: { x: 1 } } }, 'tok-a');
assert.equal(db.training[0].status, 'concluido'); assert.ok(db.training[0].finished_at); assert.deepEqual(db.training[0].metrics, { loss: 0.42 });
await assert.rejects(handle(store, { action: 'training', id: t.id, status: 'erro' }, 'tok-b'), /não encontrado/);
step('PC registra treino (início/fim/métricas) só no próprio nome');

// 7. treino de verdade pelo agente (Ollama e Python simulados por programas falsos no PATH)
const BIN = fs.mkdtempSync(path.join(os.tmpdir(), 'rafa-bin-'));
const OLLAMA_LOG = path.join(BIN, 'ollama.log');
fs.writeFileSync(path.join(BIN, 'ollama'), `#!/usr/bin/env node
const fs = require('fs'); const a = process.argv.slice(2);
if (a[0] === '--version') process.exit(0);
fs.appendFileSync(${JSON.stringify(OLLAMA_LOG)}, JSON.stringify({ args: a, modelfile: a[0] === 'create' ? fs.readFileSync(a[3], 'utf8') : null }) + '\\n');
`, { mode: 0o755 });
fs.writeFileSync(path.join(BIN, 'fakepy'), `#!/usr/bin/env node
const fs = require('fs'); const a = process.argv.slice(2);
if (a[0] === '--version' || a[0] === '-c') process.exit(0);
const out = a[a.indexOf('--saida') + 1]; const n = fs.readFileSync(a[a.indexOf('--dados') + 1], 'utf8').trim().split('\\n').length;
console.log(JSON.stringify({ evento: 'inicio', dispositivo: 'cuda', gpu: 'AMD Radeon RX 7600' }));
for (let i = 1; i <= 4; i++) console.log(JSON.stringify({ evento: 'passo', passo: i, de: 4, loss: 2 - i * 0.3 }));
fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(out + '/adapter_model.safetensors', 'x');
console.log(JSON.stringify({ evento: 'fim', loss: 0.8, eval_loss: 0.95, exemplos: n }));
`, { mode: 0o755 });
db.events = [
  ...Array.from({ length: 8 }, (_, i) => ({ app: 'rafa-chat', prompt: 'Pergunta ' + i, summary: 'Resposta curta e direta ' + i, rating: 1, tags: [] })),
  { app: 'rafa-chat', prompt: 'explica isso', summary: 'texto enorme...', rating: -1, tags: ['muito-longo'], note: 'muito enrolado' },
  { app: 'rafa-chat', prompt: 'outra', summary: 'enorme de novo', rating: -1, tags: ['muito-longo'] },
  { app: 'rafa-studio', mode: 'director', prompt: 'vídeo de foguete', summary: '3 cenas, câmera subindo, fumaça atrás', rating: 1, tags: [] },
];
db.rules = [{ key: 'dur', label: 'Prefere vídeos de até 15 s', value: 15, n: 4 }];
const envBin = { ...process.env, PATH: BIN + ':' + process.env.PATH, RAFA_AGENT_HOME: HOME };
const agentEnv = (...a) => new Promise((resolve) => {
  const p = spawn(process.execPath, [path.join(ROOT, 'pc-agent/agent.js'), '--url', URL_, '--chave', 'pk_test', ...a], { env: envBin });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d)); p.on('close', (code) => resolve({ code, out }));
});
// PC sem papel de treino não recebe treino nem dados
await store.setToken('ryzen-5500', await sha256(conf.token));
const t1 = job({ kind: 'treino', confirmed_at: new Date().toISOString(), payload: { modo: 'exemplos', base: 'qwen2.5:7b', nome: 'rafa-ai' } });
r = await agentEnv('--uma-vez');
assert.equal(db.jobs.find((x) => x.id === t1.id).status, 'pendente', r.out);
await assert.rejects(handle(store, { action: 'dataset' }, conf.token), /papel "treino"/);
step('PC sem o papel "treino" não pega treino nem baixa os dados');

db.devices.find((d) => d.id === 'ryzen-5500').roles = ['3d', 'treino'];
const nRuns = db.training.length;
r = await agentEnv('--uma-vez', '--papeis', '3d,treino');
let tj = db.jobs.find((x) => x.id === t1.id);
assert.equal(tj.status, 'feito', r.out);
const run1 = db.training[nRuns];
assert.equal(run1.status, 'concluido'); assert.equal(run1.kind, 'exemplos'); assert.equal(run1.dataset_size, 9);
assert.equal(run1.metrics.bons, 9); assert.equal(run1.metrics.ruins, 2); assert.ok(run1.metrics.aprovacao > 0.8 && run1.metrics.aprovacao < 0.9);
const created = fs.readFileSync(OLLAMA_LOG, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
assert.deepEqual(created[0].args.slice(0, 2), ['create', 'rafa-ai']);
const mf = created[0].modelfile;
assert.match(mf, /^FROM qwen2\.5:7b$/m); assert.match(mf, /Prefere vídeos de até 15 s/); assert.match(mf, /respostas longas demais \(2x\)/); assert.match(mf, /muito enrolado/);
assert.match(mf, /MESSAGE user """Pergunta/); assert.ok(!/ADAPTER/.test(mf));
assert.ok(db.changes.some((c) => c.kind === 'treino' && /Treino concluído/.test(c.title)));
assert.match(tj.result.dica, /rafa-ai/); assert.ok(db.files[`${t1.id}/treino.json`]);
step('treino "por exemplos": baixa avaliações, cria o modelo rafa-ai no Ollama com preferências, o que evitar e exemplos; registra tempo e métricas');

const t2 = job({ kind: 'treino', confirmed_at: new Date().toISOString(), payload: { modo: 'lora', nome: 'rafa-lora', base_lora: 'llama3.2:3b' } });
r = await agentEnv('--uma-vez', '--papeis', 'treino', '--python', path.join(BIN, 'fakepy'));
tj = db.jobs.find((x) => x.id === t2.id);
assert.equal(tj.status, 'feito', r.out + JSON.stringify(tj));
const run2 = db.training.at(-1);
assert.equal(run2.kind, 'lora'); assert.equal(run2.metrics.loss, 0.8); assert.equal(run2.metrics.eval_loss, 0.95); assert.equal(run2.metrics.dispositivo, 'AMD Radeon RX 7600');
const mf2 = fs.readFileSync(OLLAMA_LOG, 'utf8').trim().split('\n').map((l) => JSON.parse(l)).at(-1).modelfile;
assert.match(mf2, /^FROM llama3\.2:3b$/m); assert.match(mf2, /^ADAPTER .*adaptador$/m);
step('treino LoRA: roda o script com progresso (loss), cria o modelo com o adaptador e guarda loss/eval_loss/GPU');

const t3 = job({ kind: 'treino', confirmed_at: new Date().toISOString(), payload: { modo: 'lora', nome: 'x' } });
r = await agentEnv('--uma-vez', '--papeis', 'treino', '--python', '/nao/existe/python');
tj = db.jobs.find((x) => x.id === t3.id);
assert.equal(tj.status, 'feito', r.out); assert.equal(tj.result.modo, 'exemplos'); assert.match(tj.log, /LoRA indisponível/);
step('sem Python/torch no PC, o LoRA cai para o treino por exemplos (sem quebrar)');

db.events = []; db.rules = [];
const t4 = job({ kind: 'treino', confirmed_at: new Date().toISOString(), payload: {} });
r = await agentEnv('--uma-vez', '--papeis', 'treino');
tj = db.jobs.find((x) => x.id === t4.id);
assert.equal(tj.status, 'erro'); assert.match(tj.result.erro, /Ainda não há avaliações/); assert.equal(db.training.at(-1).status, 'erro');
step('sem avaliações, explica o que fazer e marca o treino como erro');
fs.rmSync(BIN, { recursive: true, force: true });

srv.close();
fs.rmSync(HOME, { recursive: true, force: true });
console.log(`\n${ok} verificações do agente passaram.`);
