// Teste do conector MCP (Claude → Rafa AI): protocolo, chave, ferramentas e a regra de confirmação.
// Rode com: node --import tsx tests/e2e-mcp.mjs
import http from 'http';
import assert from 'assert/strict';
import { httpHandler, sha256 } from '../supabase/functions/mcp/logic.ts';

const now = new Date().toISOString();
const db = {
  keys: [], changes: [], sugs: [],
  devices: [{ id: 'ryzen', name: 'Ryzen', roles: ['3d', 'treino'], specs: { cpu: 'Ryzen 5 5500' }, status: 'online', last_seen: now }, { id: 'xeon', name: 'Xeon', roles: ['3d'], specs: {}, status: 'offline', last_seen: '2026-01-01T00:00:00Z' }],
  jobs: [{ id: 'j1', kind: '3d.personagem', status: 'feito', progress: 100, device_id: 'ryzen', claimed_by: 'ryzen', payload: { detalhes: 'gato andando' }, created_at: now, log: 'Entendi\nPronto.', result: { files: [{ name: 'gato.glb', path: 'j1/gato.glb', type: 'glb' }] } }],
  rules: [{ key: 'dur', label: 'Prefere vídeos de até 15 s', n: 3, explicit: true }],
  events: [{ app: 'rafa-chat', prompt: 'explica', rating: -1, tags: ['muito-longo'], note: 'enrolou' }, { app: 'rafa-chat', prompt: 'oi', rating: 1, tags: [] }],
  runs: [{ id: 'r1', model: 'rafa-ai (qwen2.5:7b)', kind: 'exemplos', status: 'concluido', duration_s: 95, device_id: 'ryzen', dataset_size: 40, metrics: { aprovacao: 0.8 }, started_at: now }],
};
let n = 1;
const store = {
  async keyByHash(h) { return db.keys.find((k) => k.key_hash === h) || null; },
  async touchKey(id) { db.keys.find((k) => k.id === id).last_used_at = new Date().toISOString(); },
  async devices() { return db.devices; },
  async jobs(limit, status) { return db.jobs.filter((j) => !status || j.status === status).slice(0, limit); },
  async jobById(id) { return db.jobs.find((j) => j.id === id) || null; },
  async createJob(row) { const j = { id: 'new' + n++, created_at: new Date().toISOString(), ...row }; db.jobs.unshift(j); return { id: j.id }; },
  async signedUrl(p) { return `https://exemplo.supabase.co/storage/v1/object/sign/resultados/${p}?token=abc`; },
  async rules() { return db.rules; },
  async events(l) { return db.events.slice(0, l); },
  async runs(l) { return db.runs.slice(0, l); },
  async addSuggestion(r) { if (!db.sugs.some((s) => s.fingerprint === r.fingerprint)) db.sugs.push(r); },
  async addChange(r) { db.changes.push(r); },
};
const KEY = 'rk_' + 'a1'.repeat(24);
db.keys.push({ id: 'k1', key_hash: await sha256(KEY), created_by: 'kjfala82@gmail.com', revoked: false, label: 'Claude' });

const srv = http.createServer((req, res) => {
  let body = ''; req.on('data', (d) => (body += d));
  req.on('end', async () => { const r = await httpHandler(store, { method: req.method, path: new URL(req.url, 'http://x').pathname, headers: req.headers, body }); res.writeHead(r.status, r.headers || {}); res.end(r.body ?? ''); });
}).listen(0);
await new Promise((r) => srv.once('listening', r));
const BASE = `http://127.0.0.1:${srv.address().port}/functions/v1/mcp`;
let id = 0;
const call = async (method, params, url = `${BASE}/k/${KEY}`, headers = {}) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) });
  return { status: r.status, j: r.status === 202 ? null : await r.json() };
};
const tool = async (name, args = {}) => { const r = await call('tools/call', { name, arguments: args }); return r.j.result; };
let ok = 0; const step = (m) => { ok++; console.log('  ✓ ' + m); };
console.log('Conector MCP');

// chave
assert.equal((await call('initialize', {}, BASE)).status, 401);
assert.equal((await call('initialize', {}, `${BASE}/k/rk_${'0'.repeat(48)}`)).status, 401);
assert.equal((await call('ping', {}, BASE, { authorization: `Bearer ${KEY}` })).status, 200);
step('sem chave ou com chave errada: 401; aceita a chave na URL ou no cabeçalho Authorization');

// protocolo
let r = await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-ai', version: '1' } });
assert.equal(r.j.result.protocolVersion, '2025-06-18'); assert.equal(r.j.result.serverInfo.name, 'rafa-ai'); assert.ok(r.j.result.capabilities.tools);
assert.equal((await call('initialize', { protocolVersion: '2099-01-01' })).j.result.protocolVersion, '2025-06-18');
const note = await fetch(`${BASE}/k/${KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) });
assert.equal(note.status, 202);
assert.equal((await fetch(`${BASE}/k/${KEY}`)).status, 405);
assert.equal((await call('nao/existe')).j.error.code, -32601);
const bad = await fetch(`${BASE}/k/${KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{oops' });
assert.equal((await bad.json()).error.code, -32700);
const batch = await (await fetch(`${BASE}/k/${KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify([{ jsonrpc: '2.0', id: 'a', method: 'ping' }, { jsonrpc: '2.0', method: 'notifications/initialized' }]) })).json();
assert.equal(batch.length, 1); assert.equal(batch[0].id, 'a');
step('initialize/ping/notificações/lote/erros seguem o MCP (Streamable HTTP, JSON-RPC 2.0)');

r = await call('tools/list');
const names = r.j.result.tools.map((t) => t.name);
assert.deepEqual(names, ['rafa_status', 'rafa_listar_tarefas', 'rafa_ver_tarefa', 'rafa_pedir_tarefa', 'rafa_aprendizado', 'rafa_treinos', 'rafa_sugerir', 'rafa_registrar_mudanca', 'rafa_link_video']);
assert.ok(r.j.result.tools.every((t) => t.inputSchema?.type === 'object' && t.description && t.annotations));
assert.ok(!r.j.result.tools.some((t) => /aprovar|permitir|executar_comando|shell/.test(t.name)), 'nenhuma ferramenta aprova tarefas ou roda comandos');
step(`lista ${names.length} ferramentas, nenhuma aprova tarefas nem roda comandos`);

let t = await tool('rafa_status');
assert.match(t.content[0].text, /Ryzen \(ryzen\): online/); assert.match(t.content[0].text, /Xeon \(xeon\): offline/); assert.match(t.content[0].text, /Aprovação das últimas 2 avaliações: 50%/);
t = await tool('rafa_ver_tarefa', { id: 'j1' });
assert.match(t.content[0].text, /gato\.glb: https:\/\/exemplo\.supabase\.co\/storage\/v1\/object\/sign\/resultados\/j1\/gato\.glb\?token=/);
t = await tool('rafa_aprendizado');
assert.match(t.content[0].text, /Prefere vídeos de até 15 s \(3x, dita pela pessoa\)/); assert.match(t.content[0].text, /muito-longo, enrolou/);
t = await tool('rafa_treinos');
assert.match(t.content[0].text, /rafa-ai \(qwen2\.5:7b\) · exemplos · concluido · 2 min/);
step('status, tarefa com links temporários dos arquivos, aprendizado e treinos');

t = await tool('rafa_pedir_tarefa', { tipo: '3d.personagem', detalhes: 'dragão azul voando', pc: 'ryzen' });
const created = db.jobs[0];
assert.equal(created.status, 'aguardando_confirmacao'); assert.equal(created.needs_confirmation, true); assert.ok(!created.confirmed_at);
assert.equal(created.payload.origem, 'claude'); assert.equal(created.created_by, 'kjfala82@gmail.com (via Claude)');
assert.match(t.content[0].text, /só roda depois que a pessoa tocar em "Permitir"/);
t = await tool('rafa_pedir_tarefa', { tipo: 'outro', detalhes: 'rm -rf /' });
assert.equal(t.isError, true); assert.equal(db.jobs.filter((j) => j.kind === 'outro').length, 0);
step('pedido do Claude vira tarefa AGUARDANDO confirmação no painel; tipos fora da lista são recusados');

await tool('rafa_sugerir', { titulo: 'Deixar respostas mais curtas', detalhes: '2 reprovações por "muito longo"' });
await tool('rafa_sugerir', { titulo: 'Deixar respostas mais curtas' });
assert.equal(db.sugs.length, 1); assert.equal(db.sugs[0].source, 'claude');
await tool('rafa_registrar_mudanca', { titulo: 'Novo modelo rafa-ai', tipo: 'modelo' });
assert.equal(db.changes[0].kind, 'modelo'); assert.match(db.changes[0].author, /via Claude/);
t = await tool('rafa_link_video', { pedido: 'foguete subindo' });
assert.match(t.content[0].text, /rafa-studio-ai\.vercel\.app\/\?director=foguete%20subindo/);
t = await tool('rafa_nao_existe');
step('sugestões (sem duplicar), mudanças e link de vídeo');

assert.ok(db.keys[0].last_used_at);
db.keys[0].revoked = true;
assert.equal((await call('ping')).status, 401);
step('uso fica registrado; chave revogada para de funcionar na hora');

srv.close();
console.log(`\n${ok} verificações do conector passaram.`);
