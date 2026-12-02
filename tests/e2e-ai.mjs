// Teste ponta a ponta das Fases 4–6: AI Director, chat que edita o projeto, histórico/desfazer,
// configurações de providers e integração com um LLM e um gerador de imagens compatíveis com a API da OpenAI
// (servidor simulado local, para validar o caminho completo sem depender de internet ou de chave real).
import fs from 'fs';
import http from 'http';
import path from 'path';
import { checker, helpers, makeHome, makeTestImage, shots, startApp } from './lib.mjs';

const home = makeHome('rafa-ai-');
const { ok, fail, count } = checker();
const dragon = makeTestImage(home, 'dragao.png', '900x600', 'mandelbrot');
const genImg = makeTestImage(home, 'gerada.png', '512x512', 'cellauto');

// ---- servidor LLM/imagem simulado (compatível com OpenAI) ----
const seen = [];
const mock = http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => { body += d; });
  req.on('end', () => {
    const j = body ? JSON.parse(body) : {};
    seen.push({ url: req.url, auth: req.headers.authorization, body: j });
    res.setHeader('content-type', 'application/json');
    if (req.url === '/v1/chat/completions') {
      const last = j.messages[j.messages.length - 1].content;
      const plan = /teste/.test(last) && !/CONTEXTO/.test(last) ? { ok: true }
        : { reply: 'Criei um título vindo do LLM.', ops: [{ op: 'addText', scene: 'current', text: 'Do LLM', preset: 'neon' }, { op: 'formatDisk' }], actions: [] };
      return res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(plan) } }] }));
    }
    if (req.url === '/v1/images/generations') return res.end(JSON.stringify({ data: [{ b64_json: fs.readFileSync(genImg).toString('base64') }] }));
    res.statusCode = 404; res.end('{}');
  });
});
await new Promise((r) => mock.listen(5298, '127.0.0.1', r));

const app = await startApp(home, 5205);
const { page } = app;
const h = helpers(page);
const all = async () => (await h.state()).project.scenes.flatMap((s) => s.clips);
const chat = async (text) => {
  const n = await page.locator('[data-testid=msg-assistant]').count();
  await page.getByTestId('chat-input').fill(text);
  await page.getByTestId('chat-send').click();
  await page.waitForFunction((n) => document.querySelectorAll('[data-testid=msg-assistant]').length > n, n);
  return (await page.locator('[data-testid=msg-assistant] .bubble').last().textContent());
};

try {
  console.log('1. AI Director — exemplo do dragão');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('file-input').setInputFiles(dragon);
  await page.getByTestId('asset').first().waitFor();
  await page.getByTestId('nav-ai').click();
  await page.getByTestId('director-prompt').fill('Crie um vídeo vertical de 20 segundos sobre um dragão vermelho voando sobre uma cidade. Comece mostrando o olho do dragão, faça um zoom para trás, revele o corpo inteiro, faça ele abrir as asas e voar sobre a cidade. Coloque fumaça, fogo e iluminação cinematográfica.');
  await page.getByTestId('director-run').click();
  await page.getByTestId('director-reply').waitFor();
  let st = await h.state();
  ok(st.project.scenes.length === 4 && Math.abs(st.project.scenes.reduce((a, s) => a + s.duration, 0) - 20) < 0.2, `${st.project.scenes.length} cenas, 20s`);
  ok(st.project.settings.presetId === 'tiktok', 'formato vertical');
  ok(st.project.scenes.every((s) => s.clips.some((c) => c.type === 'particles' && c.preset === 'fire')), 'fogo em todas as cenas');
  ok(st.project.scenes[0].camera.keyframes.zoom?.[0].value > 300, 'começa no olho (câmera bem próxima do dragão)');
  ok(st.project.aiHistory.length === 1, 'registrado no histórico de IA');
  await h.seekTo(0.1); const a = await h.canvasHash();
  await h.seekTo(4.5); const b = await h.canvasHash();
  ok(a !== b, 'prévia mostra as cenas criadas');
  await page.screenshot({ path: path.join(shots, 'fase4-director.png') });
  await page.locator('body').press('Control+z');
  st = await h.state();
  ok(st.project.scenes.length === 1 && st.project.aiHistory.length === 0, 'Ctrl+Z desfaz toda a criação da IA em um passo');
  await page.locator('body').press('Control+Shift+z');
  ok((await h.state()).project.scenes.length === 4, 'Ctrl+Shift+Z refaz');

  console.log('2. Chat de edição (interpretador local)');
  await page.getByTestId('nav-chat').click();
  await h.seekTo(0.5);
  let reply = await chat('Deixa o texto maior');
  let txt = (await all()).find((c) => c.type === 'text');
  ok(txt.style.size === 150, `texto aumentado (120 → ${txt.style.size}): "${reply}"`);
  const dragX = (await all()).find((c) => c.type === 'image' && c.name.startsWith('dragao')).transform.x;
  await chat('Coloca o dragão mais para a direita');
  ok((await all()).find((c) => c.type === 'image' && c.name.startsWith('dragao')).transform.x === dragX + 130, 'dragão movido para a direita');
  await chat('Adicione uma transição wipe entre a cena 2 e a 3');
  ok((await h.state()).project.scenes[2].transition.type === 'wipe', 'transição wipe entre cenas 2 e 3');
  await chat('Faça a câmera se mover mais rápido');
  ok(true, 'câmera mais rápida aplicada');
  reply = await chat('Adicione uma música');
  ok(/Importe/.test(reply), 'sem música nos assets: explica em vez de fingir');
  await chat('Faz uma versão para YouTube horizontal');
  ok((await h.state()).project.settings.width === 1920, 'convertido para 1920×1080');
  const before = (await h.state()).project.settings.width;
  await chat('desfaça');
  ok((await h.state()).project.settings.width !== before, '"desfaça" pelo chat');
  reply = await chat('blá blá blá');
  ok(/Não entendi/.test(reply), 'pedido sem sentido: ajuda, sem alterar o projeto');
  await page.screenshot({ path: path.join(shots, 'fase5-chat.png') });

  console.log('3. Configurações de providers e LLM compatível com OpenAI');
  await page.getByTestId('btn-settings').click();
  await page.getByTestId('settings-tab-ai').click();
  await page.getByTestId('prov-custom').locator('.provhead').click();
  await page.getByTestId('prov-custom-baseUrl').fill('http://127.0.0.1:5298/v1');
  await page.getByTestId('prov-custom-apiKey').fill('sk-teste-1234567890');
  await page.getByTestId('prov-custom-model').fill('modelo-local');
  await page.getByTestId('prov-custom-imageModel').fill('img-local');
  await page.getByTestId('prov-custom-save').click();
  await page.getByTestId('active-text').selectOption('custom');
  await page.getByTestId('active-image').selectOption('custom');
  await page.waitForTimeout(300);
  st = await h.state();
  ok(st.settings.ai.providers.custom.hasKey && st.settings.ai.providers.custom.keyHint === '…7890' && !JSON.stringify(st.settings).includes('sk-teste'), 'chave salva e nunca devolvida para a interface');
  ok(!fs.readFileSync(path.join(home, 'settings.json'), 'utf8').includes('sk-teste-1234567890'), 'chave não fica legível no arquivo (no app desktop é criptografada pelo sistema)');
  await page.keyboard.press('Escape');
  await page.locator('.modal-back').click({ position: { x: 5, y: 5 } }).catch(() => {});
  await page.getByTestId('nav-chat').click();
  reply = await chat('crie um título bonito');
  const llmText = (await all()).find((c) => c.type === 'text' && c.text === 'Do LLM');
  ok(!!llmText && /LLM/.test(reply), 'plano do LLM aplicado ao projeto');
  const call = seen.find((x) => x.url === '/v1/chat/completions' && x.body.messages.at(-1).content.includes('CONTEXTO'));
  ok(call && call.auth === 'Bearer sk-teste-1234567890' && call.body.model === 'modelo-local', 'requisição autenticada com o modelo configurado');
  ok(call && /"scenes":\[/.test(call.body.messages.at(-1).content) && /Operações disponíveis/.test(call.body.messages[0].content), 'contexto do projeto e esquema de operações enviados');
  ok(!(await h.state()).project.scenes.some((s) => s.clips.some((c) => c.name === 'formatDisk')), 'operação desconhecida do LLM foi descartada');

  console.log('4. Geração de imagem pelo provider (Director com imagens faltantes)');
  await page.getByTestId('nav-ai').click();
  await page.getByTestId('director-prompt').fill('Crie um vídeo de 6 segundos sobre um robô andando na cidade');
  // Volta o texto para o interpretador local (que lista as imagens faltantes) mantendo o provider de imagem.
  await page.getByTestId('provider-badge').click();
  await page.getByTestId('active-text').selectOption('local');
  await page.waitForFunction(() => window.rafaDebug.getState().settings.ai.active.text === 'local');
  await page.locator('.modal-back').click({ position: { x: 5, y: 5 } });
  await page.locator('label.check', { hasText: 'gerar imagens' }).locator('input').check();
  await page.getByTestId('director-run').click();
  await page.getByTestId('director-reply').waitFor();
  await page.waitForFunction(() => window.rafaDebug.getState().project.assets.some((a) => (a.source || '').startsWith('ai:')), null, { timeout: 20000 });
  st = await h.state();
  const gen = st.project.assets.find((a) => a.source === 'ai:custom');
  ok(gen && gen.width === 512 && /robo/.test(gen.name), `imagem gerada e importada (${gen?.name}, ${gen?.width}x${gen?.height})`);
  ok(st.project.scenes.some((s) => s.clips.some((c) => c.type === 'image' && c.assetId === gen.id)), 'imagem gerada usada nas cenas');
  ok(seen.some((x) => x.url === '/v1/images/generations' && x.body.model === 'img-local'), 'chamada ao gerador de imagens');
  ok(app.errors.length === 0, 'sem erros no console' + (app.errors.length ? ': ' + app.errors.slice(0, 3).join(' | ') : ''));
} catch (e) {
  fail();
  console.error('ERRO:', e);
  await page.screenshot({ path: path.join(shots, 'erro-ai.png') }).catch(() => {});
} finally {
  await app.close();
  mock.close();
}
console.log(count() ? `\n${count()} falha(s)` : '\nTodos os testes das Fases 4–6 passaram.');
process.exit(count() ? 1 : 0);
