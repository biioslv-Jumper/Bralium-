// Ponta a ponta: chat SEM cérebro (comandos diretos, 3D no navegador) + painel (parear PC, permitir tarefa)
// + agente real no "PC" gerando .glb/prévia/vídeo + visualizador 3D no painel.
// Rode com: node --import tsx tests/e2e-3d.mjs
import { chromium, devices } from 'playwright';
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { checker, root, shots } from './lib.mjs';
import { startMockSupabase } from './mock-supabase.mjs';

const { ok, count } = checker();
spawnSync(process.execPath, [path.join(root, 'scripts/build.mjs'), '--target=browser'], { stdio: 'inherit' });
const dist = path.join(root, 'dist-web');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const web = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(dist, u === '/' ? 'index.html' : u === '/chat' ? 'chat.html' : u);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(5333, '127.0.0.1');

const sb = await startMockSupabase(5336, ['rafa@teste.com']);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true });
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => m.type() === 'error' && /Content Security|Refused/.test(m.text()) && errs.push(m.text()));
const lastAnswer = () => page.locator('[data-testid=msg-assistant]').last();
const say = async (t) => { await page.getByTestId('chat-input').fill(t); await page.keyboard.press('Enter'); };
/** Quantos pixels do canvas WebGL não são o fundo (prova que algo foi desenhado). */
const drawn = (loc) => loc.evaluate((c) => {
  const o = document.createElement('canvas'); o.width = 120; o.height = 90;
  const g = o.getContext('2d'); g.drawImage(c, 0, 0, 120, 90);
  const d = g.getImageData(0, 0, 120, 90).data; const bg = [d[0], d[1], d[2]]; let n = 0;
  for (let i = 0; i < d.length; i += 4) if (Math.abs(d[i] - bg[0]) + Math.abs(d[i + 1] - bg[1]) + Math.abs(d[i + 2] - bg[2]) > 40) n++;
  return n;
});
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'rafa-pc-'));
const agent = (...a) => new Promise((resolve) => {
  const p = spawn(process.execPath, [path.join(dist, 'rafa-agent.js'), '--url', sb.url, '--chave', 'pk_test', ...a], { env: { ...process.env, RAFA_AGENT_HOME: HOME, NODE_TLS_REJECT_UNAUTHORIZED: '0' } });
  let out = ''; p.stdout.on('data', (d) => (out += d)); p.stderr.on('data', (d) => (out += d));
  p.on('close', (code) => resolve({ code, out }));
});

try {
  console.log('1. Chat sem cérebro');
  await page.goto(`http://127.0.0.1:5333/chat?sb=${encodeURIComponent(sb.url)}&k=pk_test`);
  await say('oi, tudo bem?');
  await page.waitForFunction(() => /Modo sem cérebro/.test(document.querySelector('[data-testid=messages]')?.textContent || ''));
  ok(true, 'sem cérebro: explica o que dá para fazer, sem travar');
  ok(/Entre na sua conta/.test(await page.getByTestId('messages').textContent()), 'sem login: avisa que é só entrar para usar o cérebro universal');
  await say('cria um dragão vermelho voando em 3D');
  const v = lastAnswer().getByTestId('viewer3d-canvas');
  await v.waitFor({ timeout: 15000 });
  await page.waitForFunction(() => /triângulos/.test([...document.querySelectorAll('[data-testid=viewer3d-info]')].pop()?.textContent || ''));
  ok(/animação "voar"/.test(await lastAnswer().getByTestId('viewer3d-info').textContent()), '3D gerado no navegador, com animação "voar"');
  await page.waitForTimeout(400);
  const px = await drawn(v);
  ok(px > 300, `visualizador WebGL desenhou o modelo (${px} pixels)`);
  const box = await v.boundingBox();
  const before = await v.screenshot();
  await page.mouse.move(box.x + 100, box.y + 150); await page.mouse.down(); await page.mouse.move(box.x + 300, box.y + 120, { steps: 6 }); await page.mouse.up();
  await page.waitForTimeout(200);
  ok(!(await v.screenshot()).equals(before), 'arrastar gira o modelo');
  const dl = page.waitForEvent('download');
  await lastAnswer().getByTestId('viewer3d-download').click();
  const file = await (await dl).path();
  ok(fs.readFileSync(file).subarray(0, 4).toString() === 'glTF' && (await (await dl).suggestedFilename()) === 'dragao-vermelho.glb', 'baixa o .glb (dragao-vermelho.glb)');
  await page.screenshot({ path: path.join(shots, 'chat-3d.png') });

  await say('gera um cenário de cidade à noite');
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=viewer3d-canvas]').length === 2);
  ok(true, 'cenário 3D (cidade à noite)');
  await say('faz um vídeo de um foguete subindo');
  await page.waitForFunction(() => /Abrir no Rafa Studio/.test([...document.querySelectorAll('[data-testid=tool-card]')].pop()?.textContent || ''));
  ok(true, 'vídeo: cria o link do Rafa Studio sem cérebro');

  await say('quanto é 15% de 230?');
  await page.waitForFunction(() => /34,5/.test([...document.querySelectorAll('[data-testid=calc-result]')].pop()?.textContent || ''));
  await say('resolver x^2-5x+6=0');
  await page.waitForFunction(() => /x = 2, x = 3/.test([...document.querySelectorAll('[data-testid=calc-result]')].pop()?.textContent || ''));
  await say('30!');
  await page.waitForFunction(() => /265252859812191058636308480000000/.test([...document.querySelectorAll('[data-testid=calc-result]')].pop()?.textContent || ''));
  ok(true, 'calculadora exata sem cérebro (porcentagem, equação do 2º grau, 30! exato)');

  console.log('2. Pedido para o PC (precisa de conta e de permissão)');
  await page.getByTestId('chat-login').click();
  await page.getByTestId('login-tab-link').click();
  await page.getByTestId('login-email').fill('rafa@teste.com');
  await page.getByTestId('login-send').click();
  await page.getByTestId('login-code').fill('123456');
  await page.getByTestId('login-verify').click();
  await page.waitForSelector('[data-testid=chat-logout]');
  await say('gera um gato andando em 3D no PC ryzen');
  await page.waitForFunction(() => /aguardando/.test([...document.querySelectorAll('[data-testid=tool-card]')].pop()?.textContent || ''));
  const job = sb.db.jobs.at(-1);
  ok(job.kind === '3d.personagem' && job.status === 'aguardando_confirmacao' && job.device_id === 'ryzen', `tarefa criada esperando confirmação (${job.kind} → ${job.device_id})`);

  console.log('4. Cérebro universal (sem configurar nada)');
  sb.db.cerebroOn = true;
  await page.reload(); await page.waitForTimeout(1500);
  await page.getByTestId('chat-input').fill('oi, tudo bem?');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /cérebro universal do PC/.test(document.querySelector('[data-testid=messages]')?.textContent || ''), null, { timeout: 15000 }).catch(() => {});
  ok(/cérebro universal do PC/.test(await page.getByTestId('messages').textContent()), 'logado e sem configurar cérebro: conversa pelo cérebro universal (PC do Rafa)');
  ok(sb.log.some((l) => l.path === 'cerebro-chat' && l.body.stream === true && l.body.model === 'qwen2.5:7b'), 'o pedido vai para a função cerebro com streaming e o modelo do PC');
  sb.db.cerebroOn = false;

  console.log('3. Painel: conectar o PC');
  const adm = await ctx.newPage();
  adm.on('pageerror', (e) => errs.push('painel: ' + e.message)); adm.on('console', (m) => m.type() === 'error' && /Content Security|Refused/.test(m.text()) && errs.push('painel: ' + m.text()));
  await adm.goto('http://127.0.0.1:5333/admin.html');
  await adm.evaluate(([u]) => localStorage.setItem('rafa-admin', JSON.stringify({ url: u, key: 'pk_test' })), [sb.url]);
  await adm.reload();
  await adm.getByTestId('adm-email').fill('rafa@teste.com'); await adm.getByTestId('adm-send').click();
  await adm.getByTestId('adm-code').fill('123456'); await adm.getByTestId('adm-verify').click();
  await adm.getByTestId('adm-tab-pcs').click();
  await adm.getByTestId('adm-pair-new').click();
  const code = (await adm.getByTestId('adm-pair-code').textContent()).trim();
  ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code) && sb.db.device_pairings.length === 1 && !JSON.stringify(sb.db.device_pairings).includes(code.replace('-', '')), `código ${code} gerado (no banco só o hash)`);
  ok((await adm.getByTestId('adm-pair-cmd').textContent()).includes(`--parear ${code} --nome ryzen`), 'mostra o comando pronto para copiar');
  const agentJs = await adm.evaluate(async () => (await fetch(document.querySelector('[data-testid=adm-pair-download]').href)).text());
  ok(agentJs.startsWith('#!/usr/bin/env node') && !/service_role|SERVICE_ROLE/.test(agentJs), 'agente para baixar (sem chave de serviço dentro)');
  let r = await agent('--parear', code, '--nome', 'ryzen');
  ok(r.code === 0 && /conectado como "ryzen"/.test(r.out), 'PC pareado pelo terminal');

  console.log('4. Permitir → o PC faz → resultado no painel');
  r = await agent('--uma-vez', '--sem-video');
  ok(sb.db.jobs.at(-1).status === 'aguardando_confirmacao', 'antes de permitir, o PC não pega a tarefa');
  await adm.getByTestId('adm-refresh').click();
  await adm.getByTestId('adm-job-confirm').first().click();
  await adm.waitForTimeout(300);
  r = await agent('--uma-vez');
  const done = sb.db.jobs.find((j) => j.id === job.id);
  ok(done.status === 'feito' && done.claimed_by === 'ryzen', `PC executou depois de permitir (${done.status})`);
  ok(Object.keys(sb.db.files).some((k) => k.endsWith('gato-.glb') || k.includes('gato')) && done.result.files.length >= 2, 'enviou .glb + prévia' + (done.result.files.some((f) => f.type === 'mp4') ? ' + vídeo' : ''));
  await adm.getByTestId('adm-refresh').click();
  await adm.getByTestId('adm-job-preview').first().waitFor({ timeout: 10000 });
  const nat = await adm.getByTestId('adm-job-preview').first().evaluate((i) => new Promise((r) => (i.complete ? r(i.naturalWidth) : (i.onload = () => r(i.naturalWidth), i.onerror = () => r('erro ' + i.src)))));
  ok(nat === 640, 'prévia aparece no painel (link temporário do bucket privado) ' + nat); if (nat !== 640) console.log(Object.keys(sb.db.files), sb.log.filter((l) => /storage/.test(l.path)).slice(-6));
  await adm.getByTestId('adm-job-3d').first().click();
  const av = adm.getByTestId('viewer3d-canvas');
  await adm.waitForFunction(() => /animação "andar"/.test(document.querySelector('[data-testid=viewer3d-info]')?.textContent || ''), null, { timeout: 15000 });
  await adm.waitForTimeout(300);
  ok(await drawn(av) > 300, 'painel abre o modelo do PC em 3D (gato andando)');
  await adm.screenshot({ path: path.join(shots, 'admin-pcs-3d.png'), fullPage: true });

  console.log('4b. Treinar pelo painel');
  await adm.getByTestId('adm-tab-treinos').click();
  await adm.getByTestId('adm-train-mode').selectOption('exemplos');
  await adm.getByTestId('adm-train-go').click();
  await adm.getByTestId('adm-train-msg').waitFor();
  const tjob = sb.db.jobs.at(-1);
  ok(tjob.kind === 'treino' && tjob.status === 'pendente' && tjob.confirmed_at && tjob.payload.modo === 'exemplos' && tjob.payload.nome === 'rafa-ai', 'botão Treinar cria a tarefa de treino já permitida');
  await adm.getByTestId('adm-tab-pcs').click();

  console.log('4c. Conector do Claude (MCP)');
  await adm.getByTestId('adm-tab-claude').click();
  await adm.getByTestId('adm-mcp-new').click();
  const mcpUrl = (await adm.getByTestId('adm-mcp-url').textContent()).trim();
  ok(/\/functions\/v1\/mcp\/k\/rk_[a-f0-9]{48}$/.test(mcpUrl) && sb.db.mcp_keys.length === 1 && !JSON.stringify(sb.db.mcp_keys).includes(mcpUrl.split('/k/')[1]), 'gera o link do conector (no banco só o hash)');
  ok((await adm.getByTestId('adm-mcp-cmd').textContent()) === `claude mcp add --transport http rafa-ai ${mcpUrl}`, 'mostra o comando do Claude Code');
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
  const mc = async (method, params) => (await (await fetch(mcpUrl, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) })).json());
  const init = await mc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'teste', version: '1' } });
  const st = await mc('tools/call', { name: 'rafa_status', arguments: {} });
  ok(init.result.serverInfo.name === 'rafa-ai' && /ryzen/.test(st.result.content[0].text), 'Claude conecta pelo link e lê o status dos PCs');
  await mc('tools/call', { name: 'rafa_pedir_tarefa', arguments: { tipo: '3d.modelo', detalhes: 'castelo roxo' } });
  await adm.getByTestId('adm-tab-pcs').click(); await adm.getByTestId('adm-refresh').click();
  await adm.waitForFunction(() => /castelo roxo/.test(document.querySelector('[data-testid=adm-jobs]')?.textContent || ''));
  ok(sb.db.jobs.at(-1).status === 'aguardando_confirmacao' && (await adm.getByTestId('adm-job-confirm').count()) >= 1, 'pedido do Claude aparece no painel esperando o seu Permitir');
  await adm.getByTestId('adm-tab-claude').click();
  adm.once('dialog', (dl) => dl.accept());
  await adm.getByTestId('adm-mcp-revoke').click();
  await adm.waitForTimeout(400);
  const after = await fetch(mcpUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }) });
  ok(after.status === 401, 'revogar no painel corta o Claude na hora');
  await adm.getByTestId('adm-tab-pcs').click();

  console.log('5. Desconectar o PC');
  adm.once('dialog', (d) => d.accept());
  await adm.getByTestId('adm-dev-revoke').first().click();
  await adm.waitForTimeout(400);
  r = await agent('--uma-vez');
  ok(r.code !== 0 && /revogado/.test(r.out) && !sb.db.device_tokens.length, 'depois de desconectar, o agente não entra mais');

  console.log('6. Celular');
  const mob = await (await browser.newContext({ ...devices['iPhone 14 Pro'], ignoreHTTPSErrors: true })).newPage();
  await mob.goto(`http://127.0.0.1:5333/chat?sb=${encodeURIComponent(sb.url)}&k=pk_test`);
  await mob.getByTestId('chat-input').fill('modelo 3D de um castelo');
  await mob.keyboard.press('Enter');
  const mv = mob.getByTestId('viewer3d-canvas');
  await mv.waitFor({ timeout: 15000 });
  const mb = await mv.boundingBox();
  ok(mb.width > 250 && mb.x >= 0 && mb.x + mb.width <= 393 + 1, `visualizador cabe na tela do iPhone (${Math.round(mb.width)}px)`);
  await mob.waitForTimeout(400);
  ok(await drawn(mv) > 200, 'castelo desenhado no celular');
  await mob.screenshot({ path: path.join(shots, 'chat-3d-celular.png') });

  ok(!errs.length, 'sem erros de página' + (errs.length ? ': ' + errs.join(' | ') : ''));
} catch (e) {
  ok(false, 'exceção: ' + e.message.split('\n')[0]);
  await page.screenshot({ path: path.join(shots, 'e2e-3d-erro.png') }).catch(() => {});
} finally {
  await browser.close(); web.close(); sb.close(); fs.rmSync(HOME, { recursive: true, force: true });
}
console.log(count() ? `\n${count()} falha(s).` : '\nTudo certo no 3D, agente e modo sem cérebro.');
process.exit(count() ? 1 : 0);
