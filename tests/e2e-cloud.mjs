// Teste ponta a ponta da NUVEM + PAINEL DE ADMINISTRAÇÃO (Supabase simulado em HTTPS local):
// login por código, sincronização do aprendizado, painel (visão geral, aprendizado, treinos, mudanças,
// sugestões, PCs e tarefas com confirmação) e bloqueio de e-mail não liberado.
import { chromium, devices } from 'playwright';
import path from 'path';
import { checker, helpers, makeHome, makeTestImage, shots, startApp } from './lib.mjs';
import { startMockSupabase } from './mock-supabase.mjs';

const { ok, fail, count } = checker();
const home = makeHome('rafa-cloud-');
const dragon = makeTestImage(home, 'dragao.png', '900x600', 'mandelbrot');
const sb = await startMockSupabase(5296, ['rafa@teste.com', 'amigo@teste.com']);
const app = await startApp(home, 5208, { ignoreHTTPSErrors: true });
const { page } = app;
const h = helpers(page);
let admin;

try {
  console.log('1. Conectar o Rafa Studio à nuvem');
  await page.getByTestId('btn-settings').click();
  await page.getByTestId('settings-tab-cloud').click();
  await page.getByTestId('cloud-url').fill(sb.url);
  await page.getByTestId('cloud-key').fill('pk_test');
  await page.getByTestId('cloud-email').fill('rafa@teste.com');
  await page.getByTestId('cloud-send').click();
  await page.getByTestId('cloud-code').fill('000000');
  await page.getByTestId('cloud-verify').click();
  await page.waitForTimeout(400);
  ok(!(await page.getByTestId('cloud-user').count()), 'código errado não entra');
  await page.getByTestId('cloud-code').fill('123456');
  await page.getByTestId('cloud-verify').click();
  await page.getByTestId('cloud-user').waitFor();
  ok((await page.getByTestId('cloud-user').textContent()).includes('rafa@teste.com'), 'conectado com o e-mail');
  await page.waitForFunction(() => /ok/.test(document.querySelector('[data-testid=cloud-status]')?.textContent || ''));
  ok(sb.db.devices.length === 1 && sb.db.devices[0].kind === 'pc', 'aparelho registrado na nuvem');
  await page.keyboard.press('Escape');

  console.log('2. Usar a IA e avaliar → vai para a nuvem');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('file-input').setInputFiles(dragon);
  await page.getByTestId('asset').first().waitFor();
  await page.getByTestId('nav-ai').click();
  await page.getByTestId('director-prompt').fill('Vídeo de 10 segundos de um dragão voando com fumaça e fogo');
  await page.getByTestId('director-run').click();
  await page.getByTestId('director-reply').waitFor();
  await page.getByTestId('fb-down').click();
  await page.getByTestId('fb-tag-smoke-much').click();
  await page.getByTestId('fb-note').fill('fumaça tampando o dragão');
  await page.getByTestId('fb-send').click();
  const t0 = Date.now();
  while (Date.now() - t0 < 15000 && !sb.db.learning_events.some((e) => e.rating === -1)) await page.waitForTimeout(300);
  const ev = sb.db.learning_events.find((e) => e.rating === -1);
  ok(ev && ev.tags.includes('smoke-much') && ev.note === 'fumaça tampando o dragão' && ev.user_email === 'rafa@teste.com', 'avaliação sincronizada (nota, motivo, comentário)');
  ok(sb.db.learned_rules.some((r) => r.key === 'particles.smoke.opacity' && r.active && /fumaça mais leve/.test(r.label)), 'preferência aprendida sincronizada');
  const n0 = sb.db.learning_events.length;
  await page.evaluate(() => window.rafaDebug.saveSettings({}));
  ok(sb.db.learning_events.length === n0, 'sem duplicar eventos');

  // dados de treino/tarefas vindos dos PCs (o agente fará isso)
  const now = Date.now();
  sb.db.training_runs.push({ id: 'run1', device_id: 'pc-ryzen', model: 'qwen2.5-7b-rafa', kind: 'lora-texto', status: 'concluido', started_at: new Date(now - 5 * 3600e3).toISOString(), finished_at: new Date(now - 3 * 3600e3).toISOString(), duration_s: 7200, dataset_size: 64, metrics: { loss: 0.8123 } });
  sb.db.training_runs.push({ id: 'run2', device_id: 'pc-ryzen', model: 'lora-dragao', kind: 'lora-imagem', status: 'executando', started_at: new Date(now - 30 * 60e3).toISOString(), finished_at: null, duration_s: null, dataset_size: 24, metrics: {} });
  sb.db.devices.push({ id: 'pc-ryzen', name: 'PC Ryzen (treino)', kind: 'pc', roles: ['treino', 'imagens'], specs: { gpu: 'RX 7600' }, status: 'online', last_seen: new Date(now - 60e3).toISOString() });
  sb.db.devices.push({ id: 'pc-xeon', name: 'Xeon (render)', kind: 'pc', roles: ['render'], specs: {}, status: 'offline', last_seen: new Date(now - 3 * 86400e3).toISOString() });
  sb.db.jobs.push({ id: 'job1', created_at: new Date(now - 120e3).toISOString(), device_id: 'pc-xeon', kind: 'pc.comando', payload: { comando: 'apagar pasta temp' }, needs_confirmation: true, status: 'aguardando_confirmacao' });

  console.log('3. Painel de administração (celular)');
  const b2 = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await b2.newContext({ ...devices['Pixel 7'], ignoreHTTPSErrors: true });
  admin = await ctx.newPage();
  const aerr = []; admin.on('pageerror', (e) => aerr.push(e.message));
  await admin.goto(app.url + '/admin.html');
  await admin.getByTestId('adm-url').fill(sb.url);
  await admin.getByTestId('adm-key').fill('pk_test');
  await admin.getByTestId('adm-save').tap();
  await admin.getByTestId('adm-email').fill('rafa@teste.com');
  await admin.getByTestId('adm-send').tap();
  await admin.getByTestId('adm-code').fill('123456');
  await admin.getByTestId('adm-verify').tap();
  await admin.getByTestId('adm-stats').waitFor();
  const stats = await admin.getByTestId('adm-stats').textContent();
  ok(/ações de IA/.test(stats) && /2h 30min|2h 29min|2h 31min/.test(stats), 'visão geral com totais e tempo de treino: ' + stats.replace(/\s+/g, ' ').slice(0, 120));
  ok(await admin.locator('.bar').count() === 14, 'gráfico de atividade de 14 dias');
  await admin.screenshot({ path: path.join(shots, 'admin-geral.png'), fullPage: true });

  await admin.getByTestId('adm-tab-aprendizado').tap();
  ok(/fumaça mais leve/.test(await admin.getByTestId('adm-rules').textContent()), 'aba Aprendizado lista o que aprendeu');
  ok(/fumaça mais leve/.test(await admin.getByTestId('adm-history').textContent()), 'histórico de mudanças do aprendizado');
  await admin.screenshot({ path: path.join(shots, 'admin-aprendizado.png'), fullPage: true });

  await admin.getByTestId('adm-tab-treinos').tap();
  const runs = await admin.getByTestId('adm-runs').textContent();
  ok(/qwen2.5-7b-rafa/.test(runs) && /2h 0min/.test(runs) && /loss: 0.812/.test(runs) && /executando/.test(runs), 'aba Treinos: duração, exemplos, resultado e treino em andamento');

  await admin.getByTestId('adm-tab-mudancas').tap();
  await admin.getByTestId('adm-change-title').fill('Instalei o Ollama no PC do amigo');
  await admin.getByTestId('adm-change-add').tap();
  await admin.waitForFunction(() => /Instalei o Ollama/.test(document.querySelector('[data-testid=adm-changes]')?.textContent || ''));
  ok(sb.db.changes.length === 1 && /Aprendeu: fumaça mais leve/.test(await admin.getByTestId('adm-changes').textContent()), 'mudanças: registro manual + aprendizado na linha do tempo');

  await admin.getByTestId('adm-tab-sugestoes').tap();
  const sugs = await admin.getByTestId('adm-sugs').textContent();
  ok(/Xeon \(render\) sem sinal há 3 dia/.test(sugs), 'sugestão: PC sem sinal');
  ok(/Juntando dados para o treino|Pronto para treinar/.test(sugs), 'sugestão sobre os dados de treino');
  const nS = await admin.getByTestId('adm-sug-accept').count();
  await admin.getByTestId('adm-sug-accept').first().tap();
  await admin.waitForFunction((n) => document.querySelectorAll('[data-testid=adm-sug-accept]').length < n, nS);
  ok(sb.db.suggestions.some((s) => s.status === 'aceita'), 'aceitar sugestão fica registrado');

  await admin.getByTestId('adm-tab-pcs').tap();
  ok(/PC Ryzen \(treino\)/.test(await admin.getByTestId('adm-devs').textContent()), 'aba PCs lista os aparelhos');
  await admin.getByTestId('adm-job-confirm').tap();
  await admin.waitForFunction(() => !document.querySelector('[data-testid=adm-job-confirm]'));
  ok(sb.db.jobs[0].status === 'pendente' && sb.db.jobs[0].confirmed_at, 'tarefa arriscada só segue depois de "Permitir"');
  await admin.screenshot({ path: path.join(shots, 'admin-pcs.png'), fullPage: true });
  ok(aerr.length === 0, 'painel sem erros' + (aerr.length ? ': ' + aerr.join(' | ') : ''));

  console.log('4. E-mail não liberado');
  const intr = await ctx.newPage();
  await intr.goto(app.url + '/admin.html');
  await intr.evaluate(() => localStorage.removeItem('rafa-admin'));
  await intr.reload();
  await intr.getByTestId('adm-url').fill(sb.url); await intr.getByTestId('adm-key').fill('pk_test'); await intr.getByTestId('adm-save').tap();
  await intr.getByTestId('adm-email').fill('intruso@teste.com'); await intr.getByTestId('adm-send').tap();
  await intr.getByTestId('adm-code').fill('123456'); await intr.getByTestId('adm-verify').tap();
  await intr.getByTestId('adm-stats').waitFor();
  ok(/^0/.test((await intr.locator('.stat b').first().textContent()).trim()), 'quem não está liberado não vê nenhum dado');
  await intr.getByTestId('adm-tab-mudancas').tap();
  await intr.getByTestId('adm-change-title').fill('invasão'); await intr.getByTestId('adm-change-add').tap();
  await intr.waitForTimeout(500);
  ok(sb.db.changes.length === 1, 'e não consegue gravar nada');
  await b2.close();
  const errs = app.errors.filter((e) => !/status of 400/.test(e)); // 400 = o código errado testado no passo 1
  ok(errs.length === 0, 'app sem erros' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  ok(!/[1-9]ações corrigidas/.test(stats.replace(/\s+/g, '')), 'manter efeitos não conta como correção');
} catch (e) {
  fail();
  console.error('ERRO:', e);
  await page.screenshot({ path: path.join(shots, 'erro-cloud.png') }).catch(() => {});
  await admin?.screenshot({ path: path.join(shots, 'erro-admin.png') }).catch(() => {});
} finally {
  await app.close();
  sb.close();
}
console.log(count() ? `\n${count()} falha(s)` : '\nTodos os testes de nuvem e painel passaram.');
process.exit(count() ? 1 : 0);
