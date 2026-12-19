// Teste ponta a ponta do CHAT do Rafa AI com um "cérebro" simulado compatível com Ollama/OpenAI
// (streaming SSE + chamadas de ferramenta) e Supabase simulado (login, reunião, tarefa, avaliações).
import { chromium, devices } from 'playwright';
import { spawnSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { checker, root, shots } from './lib.mjs';
import { startMockSupabase } from './mock-supabase.mjs';

const { ok, fail, count } = checker();
spawnSync(process.execPath, [path.join(root, 'scripts/build.mjs'), '--target=browser'], { stdio: 'inherit' });
const dist = path.join(root, 'dist-web');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
const web = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(dist, u === '/' ? 'index.html' : u === '/chat' ? 'chat.html' : u.startsWith('/s/') ? 'site.html' : u);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(5323, '127.0.0.1');

// ---- pesquisa própria simulada (como o pesquisa-local/busca.js com SearXNG) ----
const localSearch = http.createServer((req, res) => {
  res.setHeader('access-control-allow-origin', '*'); res.setHeader('content-type', 'application/json');
  const u = new URL(req.url, 'http://x');
  if (u.pathname === '/search') return res.end(JSON.stringify({ results: [{ title: 'Resultado local', url: 'https://local.example/', content: 'via SearXNG: ' + u.searchParams.get('q') }] }));
  res.statusCode = 404; res.end('{}');
}).listen(5297, '127.0.0.1');

// ---- cérebro simulado (como o Ollama em /v1/chat/completions) ----
const reqs = [];
let slow = false;
let pcVisionOff = false;
const brain = http.createServer((req, res) => {
  res.setHeader('access-control-allow-origin', '*'); res.setHeader('access-control-allow-headers', '*');
  if (req.method === 'OPTIONS') return res.end();
  if (req.url === '/api/show') { let b = ''; req.on('data', (d) => (b += d)); return req.on('end', () => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ system: 'Você é o Rafa AI.\n\n### Aprendido com as suas avaliações\nPreferências da pessoa:\n- Respostas curtas' })); }); }
  if (req.url === '/v1/models') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: 'qwen2.5:7b' }, { id: 'llama3.1:8b' }] })); }
  let body = ''; req.on('data', (d) => { body += d; });
  req.on('end', async () => {
    const j = JSON.parse(body); reqs.push(j);
    if (!j.stream) { // modelo de visão (descreve a imagem)
      if (pcVisionOff) { res.writeHead(404, { 'content-type': 'application/json' }); return res.end('{"error":"model not found"}'); }
      const img = (j.messages[0].content || []).find?.((c) => c.type === 'image_url');
      res.writeHead(200, { 'content-type': 'application/json' });
      return res.end(JSON.stringify({ choices: [{ message: { content: img && /^data:image\/jpeg;base64,/.test(img.image_url.url) ? `Um quadrado vermelho (modelo ${j.model}).` : 'sem imagem' } }] }));
    }
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const chunk = (delta, finish = null) => res.write(`data: ${JSON.stringify({ choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
    const last = j.messages[j.messages.length - 1];
    const userText = [...j.messages].reverse().find((m) => m.role === 'user')?.content || '';
    const sayTokens = async (text, delay = 8) => { for (const w of text.match(/\S+\s*|\s+/g)) { if (res.destroyed) return; chunk({ content: w }); await new Promise((r) => setTimeout(r, delay)); } };
    const tool = (name, args) => { const a = JSON.stringify(args); chunk({ tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name, arguments: a.slice(0, 10) } }] }); chunk({ tool_calls: [{ index: 0, function: { arguments: a.slice(10) } }] }); chunk({}, 'tool_calls'); };
    if (last.role === 'tool') await sayTokens(`Feito! ${last.content.slice(0, 60)}`);
    else if (/pense/i.test(userText) && last.role === 'user') { for (const w of 'Primeiro entendo o pedido. Depois monto a resposta.'.split(' ')) { chunk({ reasoning: w + ' ' }); await new Promise((r) => setTimeout(r, 60)); } await sayTokens('<think>passo interno</think>Pronto, pensei bem.'); }
    else if (/chin[eê]s/i.test(userText) && last.role === 'user') await sayTokens(/somente em português/i.test(j.messages[0].content) ? 'Resposta certa em português.' : '好的，我们来具体化这个过程。这里是一个简单的步骤流程：数据收集、数据预处理、选择模型、训练和评估模型的效果。');
    else if (/calculadora/i.test(userText) && last.role === 'user') await sayTokens(j.tools.some((t) => t.function.name === 'calcular') ? 'Usei a calculadora: 2+2 = 4.' : 'Aqui está a calculadora:\n\n```html\n<!DOCTYPE html><html><head><title>Calculadora</title></head><body><input id="v" value="0"><button id="b7" onclick="p(7)">7</button><button id="mais" onclick="p(\'+\')">+</button><button id="b5" onclick="p(5)">5</button><button id="ig" onclick="v.value=eval(v.value)">=</button><script>function p(x){v.value=v.value===\'0\'?String(x):v.value+x}</script></body></html>\n```\n\nClique em Rodar para usar.', 2);
    else if (/barbearia/i.test(userText) && last.role === 'user') { await sayTokens('Aqui está o site:\n\n```html\n<!DOCTYPE html><html><head><title>Barbearia do Zé</title></head><body><h1 id="t">Barbearia do Zé</h1><p>Cortes a partir de R$ 30</p><a id="ir-blog" href="blog">Blog</a><script>document.getElementById("t").dataset.js="ok"</script></body></html>\n```\n\n', 2); tool('publicar_site', { site: 'Barbearia do Zé', descricao: 'Cortes e barba' }); }
    else if (/post sobre barba/i.test(userText) && last.role === 'user') tool('escrever_post', { site: 'barbearia do ze', titulo: 'Como cuidar da barba', conteudo: '## Dicas\n\nLave a barba **todo dia** e use óleo.\n\n- pente\n- tesoura', categoria: 'Barba' });
    else if (/3d dela/i.test(userText) && last.role === 'user') tool('imagem_para_3d', { nome: 'quadrado', espessura: 0.5 });
    else if (/3d fingido/i.test(userText) && last.role === 'user') await sayTokens('Entendido! Vou criar o modelo.\n\nRonaldo\n\nRonaldo\n\nAqui está o modelo 3D gerado:\n\n![Modelo 3D do Dragão vermelho](dragao_vermelho_3d.glb)\n\nVocê pode girar e observar o modelo.');
    else if (/no texto/i.test(userText) && last.role === 'user') await sayTokens('Vamos gerar de novo.\n\nRonaldo\n{"name": "criar_3d", "arguments": {"pedido": "árvore", "tipo": "modelo"}}\n</tool_call>');
    else if (/lembra que/i.test(userText) && last.role === 'user') tool('lembrar', { conteudo: 'A placa de vídeo do PC principal do Rafa é uma RX 7600 de 8 GB', tipo: 'fato' });
    else if (/qual (é )?a minha placa/i.test(userText) && last.role === 'user') await sayTokens(/RX 7600/.test(j.messages[0].content) ? 'Sua placa é a RX 7600.' : 'Não sei.');
    else if (/cota/i.test(userText) && last.role === 'user') tool('pesquisar_web', { consulta: 'cota esgotada' });
    else if (/pesquis/i.test(userText)) tool('pesquisar_web', { consulta: 'o que é ollama' });
    else if (/reuni/i.test(userText)) tool('criar_reuniao', { nome: 'Planejamento', limite: 4 });
    else if (/vídeo|video/i.test(userText)) { await sayTokens('Vou montar no Rafa Studio. '); tool('criar_video', { pedido: 'dragão voando sobre a cidade à noite, 15 segundos' }); }
    else if (/blender/i.test(userText) && last.role === 'user') tool('usar_skill', { nome: 'blender-python' });
    else if (/skill de teste/i.test(userText) && last.role === 'user') tool('usar_skill', { nome: 'teste-rafa' });
    else if (/\bPC\b|renderizar/i.test(userText)) tool('tarefa_no_pc', { tipo: 'render', pc: 'xeon', detalhes: 'renderizar o projeto dragão em 1080p' });
    else if (/lent/i.test(userText) || slow) await sayTokens(Array.from({ length: 400 }, (_, i) => `palavra${i}`).join(' '), 25);
    else await sayTokens('Claro! **Treinar** uma IA é ajustar os pesos com exemplos:\n\n1. Junte exemplos\n2. Mostre ao modelo\n3. Corrija os erros\n\n```python\nprint("olá")\n```\nVersão: ' + reqs.length);
    if (!res.destroyed) { chunk({}, 'stop'); res.write('data: [DONE]\n\n'); res.end(); }
  });
}).listen(5298, '127.0.0.1');

const sb = await startMockSupabase(5296, ['rafa@teste.com']);
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1300, height: 860 }, ignoreHTTPSErrors: true, permissions: ['clipboard-read', 'clipboard-write'] });
// voz falsa (o Chrome de teste não tem microfone nem vozes): reconhece uma frase fixa e registra o que foi falado
await ctx.addInitScript(() => {
  window.__spoken = [];
  class FakeRec { start() { setTimeout(() => { this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'Qual é a minha placa de vídeo' }], { isFinal: true })] }); this.onend?.(); }, 300); } stop() {} abort() {} }
  window.webkitSpeechRecognition = FakeRec; window.SpeechRecognition = FakeRec;
  window.speechSynthesis.speak = (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 50); };
  window.speechSynthesis.cancel = () => {};
});
const page = await ctx.newPage();
const errs = []; page.on('pageerror', (e) => errs.push(e.message));
const URL0 = `http://127.0.0.1:5323/chat?sb=${encodeURIComponent(sb.url)}&k=pk_test`;
const lastAnswer = () => page.locator('[data-testid=msg-assistant]').last();
const waitIdle = () => page.waitForSelector('[data-testid=chat-send]', { timeout: 20000 });

try {
  console.log('1. Conectar o cérebro (PC)');
  await page.goto(URL0);
  ok(/Como posso ajudar/.test(await page.getByTestId('messages').textContent()), 'tela inicial com sugestões');
  await page.getByTestId('brain-btn').click();
  await page.getByTestId('brain-url').fill('http://127.0.0.1:5298');
  await page.getByTestId('brain-model').fill('qwen2.5:7b');
  await page.getByTestId('brain-test-btn').click();
  await page.waitForFunction(() => /Conectado/.test(document.querySelector('[data-testid=brain-test]')?.textContent || ''));
  ok(/qwen2.5:7b, llama3.1:8b/.test(await page.getByTestId('brain-test').textContent()), 'teste lista os modelos do PC');
  await page.getByTestId('brain-save').click();
  await page.waitForSelector('.dot.ok');
  ok(true, 'indicador verde: cérebro online');

  console.log('2. Conversa com streaming e Markdown');
  await page.getByTestId('chat-input').fill('Me explica como treinar uma IA');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-testid=chat-stop]', { timeout: 5000 }).then(() => ok(true, 'botão Parar aparece durante a resposta'), () => ok(false, 'botão Parar'));
  await waitIdle();
  const ans = lastAnswer();
  ok(await ans.locator('strong').first().textContent() === 'Treinar' && await ans.locator('ol li').count() === 3, 'negrito e lista numerada renderizados');
  ok(await ans.locator('.codeb pre').textContent() === 'print("olá")' && /python/.test(await ans.locator('.codeh').textContent()), 'bloco de código com linguagem');
  await ans.locator('.codeh button').click();
  ok(await page.evaluate(() => navigator.clipboard.readText()) === 'print("olá")', 'copiar código');
  ok(reqs[0].stream === true && reqs[0].messages[0].role === 'system' && /### Aprendido com as suas avaliações\nPreferências da pessoa:\n- Respostas curtas/.test(reqs[0].messages[0].content) && reqs[0].tools.length === 16 && ['criar_3d', 'calcular', 'usar_skill'].every((n) => reqs[0].tools.some((t) => t.function.name === n)), 'envia streaming, instruções (+ o que o modelo treinado aprendeu) e as 16 ferramentas');
  ok(/Me explica como treinar/.test(await page.getByTestId('conv-list').textContent()), 'conversa aparece na barra lateral com título');

  console.log('3. Parar, refazer e editar');
  await page.getByTestId('chat-input').fill('resposta lenta por favor');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => /palavra1\d/.test(document.querySelectorAll('[data-testid=msg-assistant]')[1]?.textContent || ''), null, { timeout: 10000 });
  await page.getByTestId('chat-stop').click();
  await waitIdle();
  const stopped = await lastAnswer().textContent();
  ok(/…/.test(stopped) && !/palavra399/.test(stopped), 'parar interrompe a resposta no meio');
  const n0 = reqs.length;
  await page.getByTestId('regen').click();
  await page.waitForFunction((n) => true, n0);
  await page.getByTestId('chat-stop').click();
  await waitIdle();
  ok(reqs.length === n0 + 1, 'refazer pede uma nova resposta');
  await page.locator('[data-testid=msg-user]').first().hover();
  await page.locator('[data-testid=msg-user] .edit').first().click();
  await page.getByTestId('edit-input').fill('Explique de novo, mais curto');
  await page.getByTestId('edit-send').click();
  await waitIdle();
  ok(await page.locator('[data-testid=msg-user]').count() === 1 && /Explique de novo/.test(await page.locator('[data-testid=msg-user]').first().textContent()), 'editar a pergunta refaz a conversa a partir dela');

  console.log('4. Ferramentas');
  await page.getByTestId('new-chat').click();
  await page.getByTestId('chat-input').fill('Crie uma reunião chamada Planejamento para 4 pessoas');
  await page.keyboard.press('Enter');
  await waitIdle();
  ok(/entrar na conta/.test(await page.getByTestId('tool-card').last().textContent()), 'sem login: avisa que precisa entrar (não falha em silêncio)');
  await page.getByTestId('chat-login').click();
  await page.getByTestId('login-tab-link').click();
  await page.getByTestId('login-email').fill('rafa@teste.com');
  await page.getByTestId('login-send').click();
  await page.getByTestId('login-code').fill('123456');
  await page.getByTestId('login-verify').click();
  await page.getByTestId('chat-logout').waitFor();
  await page.getByTestId('chat-input').fill('Crie uma reunião chamada Planejamento para 4 pessoas');
  await page.keyboard.press('Enter');
  await waitIdle();
  const card = page.getByTestId('tool-card').last();
  const href = await card.locator('a').getAttribute('href');
  ok(/\/room\/[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(href) && sb.db.meet_rooms.some((r) => r.name === 'Planejamento' && r.settings.maxParticipants === 4), 'criar_reuniao: sala criada de verdade + cartão com link');
  ok(/Feito!/.test(await lastAnswer().textContent()), 'o modelo recebe o resultado da ferramenta e responde');
  const after = reqs[reqs.length - 1].messages;
  ok(after.some((m) => m.role === 'tool' && /Planejamento/.test(m.content)) && after.some((m) => m.role === 'assistant' && m.tool_calls), 'histórico leva a chamada e o resultado da ferramenta');

  ok(/no_think/.test(reqs.at(-1).messages[0].content), 'modo rápido (padrão): pede ao modelo para responder direto');
  await page.getByTestId('mode-btn').click();
  await page.getByTestId('chat-input').fill('Ferramenta escrita no texto');
  await page.keyboard.press('Enter'); await waitIdle();
  await page.locator('[data-testid=viewer3d-info]').last().waitFor({ timeout: 15000 }).catch(() => {});
  const fixed = await lastAnswer().textContent();
  ok(!/"name"|tool_call/.test(fixed) && !/"name"|tool_call/.test(await lastAnswer().locator('.md').first().textContent()) && await lastAnswer().locator('[data-testid=viewer3d]').count() === 1, 'chamada de ferramenta escrita no texto é recuperada e executada (sem mostrar o JSON)');
  ok(await lastAnswer().locator('[data-testid=viewer3d-spin]').count() === 1 && await lastAnswer().locator('[data-testid=viewer3d-full]').count() === 1, 'modelo sem animação gira sozinho, com botões Parar giro e Tela cheia');
  console.log('Programar');
  await page.getByTestId('chat-input').fill('faça uma calculadora');
  await page.keyboard.press('Enter'); await waitIdle();
  ok(!reqs.at(-1).tools.some((t) => t.function.name === 'calcular') && /PROGRAMA/.test(reqs.at(-1).messages[0].content), 'pedido de calculadora: tira a ferramenta de contas e pede o programa');
  await lastAnswer().getByTestId('code-run').click();
  const calcFrame = page.frameLocator('[data-testid=code-frame]').last();
  await calcFrame.locator('#b7').click(); await calcFrame.locator('#mais').click(); await calcFrame.locator('#b5').click(); await calcFrame.locator('#ig').click();
  ok(await calcFrame.locator('#v').inputValue() === '12', '▶ Rodar: o programa funciona dentro do chat (7+5=12)');
  ok(await page.locator('[data-testid=code-frame]').last().getAttribute('sandbox') === 'allow-scripts allow-modals allow-forms allow-pointer-lock', 'programa roda isolado (sandbox sem acesso ao login/memória)');
  ok(await calcFrame.locator('body').evaluate(() => { try { return localStorage.length >= 0 ? 'acessou' : 'x'; } catch { return 'bloqueado'; } }) === 'bloqueado', 'o programa não consegue ler o armazenamento do chat');
  const [dl] = await Promise.all([page.waitForEvent('download'), lastAnswer().getByTestId('code-download').click()]);
  ok(dl.suggestedFilename() === 'calculadora.html', 'Baixar salva o programa como .html');
  await page.screenshot({ path: path.join(shots, 'chat-programa.png') });
  await page.getByTestId('chat-input').fill('Faça um 3d fingido');
  await page.keyboard.press('Enter'); await waitIdle();
  await page.locator('[data-testid=viewer3d-info]').last().waitFor({ timeout: 15000 }).catch(() => {});
  const fake = await lastAnswer().textContent();
  ok(!/\.glb\)|!\[|Ronaldo/.test(await lastAnswer().locator('.md').first().textContent()) && await lastAnswer().locator('[data-testid=viewer3d]').count() === 1 && /dragão|vermelho|Dragão/i.test(fake), 'link .glb inventado vira o modelo 3D de verdade (e some o "Ronaldo")');
  console.log('Anexos');
  const fx = (n) => path.join(root, 'tests/fixtures', n);
  await page.route('**/vendor/pdfjs/pdf.min.mjs', (r) => r.fulfill({ contentType: 'text/javascript', body: 'export const GlobalWorkerOptions = {}; export function getDocument() { return { promise: Promise.resolve({ numPages: 2, getPage: async (i) => ({ getTextContent: async () => ({ items: [{ str: "Contrato página " + i, hasEOL: true }] }) }) }) }; }' }));
  await page.getByTestId('file-input').setInputFiles([...['relatorio.docx', 'custos.xlsx', 'notas.txt'].map((n) => ({ name: n, mimeType: n.endsWith('txt') ? 'text/plain' : 'application/octet-stream', buffer: fs.readFileSync(fx(n)) })), { name: 'contrato.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 falso') }]);
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=pending-att]').length === 4 && !document.querySelector('[data-testid=pending] .tspin'), null, { timeout: 10000 });
  ok(!(await page.locator('.pchip.bad').count()), 'anexa Word, Excel, texto e PDF (tudo lido no navegador)');
  await page.screenshot({ path: path.join(shots, 'chat-anexos.png') });
  await page.getByTestId('chat-input').fill('Resuma os anexos');
  await page.keyboard.press('Enter'); await waitIdle();
  const sent = reqs.at(-1).messages.findLast((m) => m.role === 'user').content;
  ok(/Relatório de vendas/.test(sent) && /Total: R\$ 1\.234 & lucro/.test(sent) && /Placa RX 7600\t1899\.9/.test(sent) && /comprar SSD/.test(sent) && /Contrato página 2/.test(sent), 'conteúdo dos 4 arquivos vai para o cérebro (Word, Excel com valores, texto, PDF por página)');
  ok(await page.locator('[data-testid=msg-atts] .achip').count() >= 4, 'anexos aparecem na mensagem');
  // imagem colada
  const png = fs.readFileSync(fx('foto.png')).toString('base64');
  await page.getByTestId('chat-input').focus();
  await page.evaluate(async (b64) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([bin], 'print.png', { type: 'image/png' })); document.querySelector('[data-testid=chat-input]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, png);
  await page.waitForSelector('[data-testid=pending-att] img', { timeout: 8000 });
  ok(true, 'colar imagem (Ctrl+V) na caixa de texto anexa a imagem');
  await page.getByTestId('chat-send').click(); await waitIdle();
  ok(sb.log.some((l) => l.path === 'visao-upstream' && l.body.url === 'https://ollama.com/v1/chat/completions' && l.body.model === 'qwen3-vl:235b') && !reqs.some((r) => !r.stream), 'logado: a imagem é vista pela NUVEM (função visao, qwen3-vl) sem usar o modelo do PC');
  ok(/nuvem qwen3-vl:235b/.test(reqs.at(-1).messages.findLast((m) => m.role === 'user').content), 'a descrição feita na nuvem vai para o cérebro');
  // nuvem sem configuração → cai para o modelo de visão do PC
  sb.db.visionOff = true;
  await page.getByTestId('chat-input').focus();
  await page.evaluate(async (b64) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([bin], 'print.png', { type: 'image/png' })); document.querySelector('[data-testid=chat-input]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, png);
  await page.waitForSelector('[data-testid=pending-att] img', { timeout: 8000 });
  await page.getByTestId('chat-send').click(); await waitIdle();
  sb.db.visionOff = false;
  const vis = reqs.find((r) => !r.stream);
  ok(vis && vis.model === 'gemma3:4b', 'sem a nuvem, a imagem vai para o modelo de visão do PC (gemma3:4b)');
  // sem nuvem e sem modelo no PC → olho embutido no navegador (Transformers.js + Florence-2; aqui simulado)
  const fakeTf = `const fl = (t) => t; export const RawImage = { fromURL: async (u) => ({ size: [1, 1], u }) };
    export const AutoTokenizer = { from_pretrained: async (id, o) => { o.progress_callback({ status: 'progress', file: 'tok.json', loaded: 50, total: 100 }); return Object.assign((p) => ({ input_ids: p }), { batch_decode: (ids) => [ids[0]] }); } };
    export const AutoProcessor = { from_pretrained: async () => Object.assign(async (img) => ({ pixel_values: img.u.slice(0, 22) }), { construct_prompts: (t) => t, post_process_generation: (raw, task) => ({ [task]: raw }) }) };
    export const Florence2ForConditionalGeneration = { from_pretrained: async (id, o) => { window.__eye = { id, device: o.device }; return { generate: async ({ input_ids, pixel_values }) => { if (window.__eyeFail) throw new Error('falhou'); return [input_ids === '<OCR>' ? 'RAFA' : (pixel_values === 'data:image/jpeg;base64' ? 'A red square on a white background.' : 'nada')]; } }; } };`;
  await page.route('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3', (r) => r.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fakeTf }));
  sb.db.visionOff = true; pcVisionOff = true;
  const nVis = reqs.length;
  await page.getByTestId('chat-input').focus();
  await page.evaluate(async (b64) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([bin], 'print.png', { type: 'image/png' })); document.querySelector('[data-testid=chat-input]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, png);
  await page.waitForSelector('[data-testid=pending-att] img', { timeout: 8000 });
  await page.getByTestId('chat-send').click(); await waitIdle();
  sb.db.visionOff = false; pcVisionOff = false;
  const eyeMsg = reqs.at(-1).messages.findLast((m) => m.role === 'user').content;
  ok(reqs.length > nVis && /A red square on a white background/.test(eyeMsg) && /OCR\): RAFA/.test(eyeMsg) && /responda em português/.test(eyeMsg), 'sem nuvem e sem modelo no PC: o olho embutido no navegador descreve a imagem e lê o texto');
  ok(await page.evaluate(() => window.__eye && window.__eye.id === 'onnx-community/Florence-2-base-ft'), 'olho embutido usa o Florence-2');
  ok(!(await lastAnswer().locator('.err, [data-kind=erro]').count()) && !/Não consegui ver a imagem/.test(await lastAnswer().textContent()), 'sem cartão de erro quando o olho embutido funciona');
  ok(/Análise local da imagem/.test(eyeMsg) && /Cores principais: .*#[0-9a-f]{6}/.test(eyeMsg) && /Geometria: silhueta/.test(eyeMsg), 'análise por Canvas (cores hex, silhueta, contornos) vai junto com a descrição');
  // nenhum modelo de visão funciona → só a análise local, sem cartão de erro
  sb.db.visionOff = true; pcVisionOff = true; await page.evaluate(() => { window.__eyeFail = true; });
  await page.getByTestId('chat-input').focus();
  await page.evaluate(async (b64) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([bin], 'print.png', { type: 'image/png' })); document.querySelector('[data-testid=chat-input]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, png);
  await page.waitForSelector('[data-testid=pending-att] img', { timeout: 8000 });
  await page.getByTestId('chat-send').click(); await waitIdle();
  sb.db.visionOff = false; pcVisionOff = false; await page.evaluate(() => { window.__eyeFail = false; });
  const onlyCanvas = reqs.at(-1).messages.findLast((m) => m.role === 'user').content;
  ok(/Só a análise local/.test(onlyCanvas) && /Análise local da imagem/.test(onlyCanvas) && !/Não consegui ver a imagem/.test(await lastAnswer().textContent()), 'sem nenhum modelo de visão: a análise local por Canvas ainda funciona');
  ok(/Vi só cores e formas/.test(await lastAnswer().textContent()) && /no navegador:/.test(await lastAnswer().textContent()), 'mostra por que os modelos de visão falharam (para dar para consertar)');
  ok(reqs.some((r) => r.stream && /Um quadrado vermelho \(modelo gemma3:4b\)/.test(r.messages.findLast((m) => m.role === 'user').content) && /O que tem nesta imagem\?/.test(r.messages.findLast((m) => m.role === 'user').content)), 'a descrição da imagem vai para o cérebro (pergunta padrão quando só manda a imagem)');
  ok(await page.locator('[data-testid=msg-atts] .aimg img').count() === 4, 'miniatura da imagem aparece na conversa');
  await page.screenshot({ path: path.join(shots, 'chat-imagem.png') });
  console.log('Imagem → 3D');
  await page.getByTestId('chat-input').focus();
  await page.evaluate(async (b64) => { const bin = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([bin], 'print.png', { type: 'image/png' })); document.querySelector('[data-testid=chat-input]').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, png);
  await page.waitForSelector('[data-testid=pending-att] img', { timeout: 8000 });
  await page.getByTestId('chat-input').fill('faça um 3d dela');
  await page.getByTestId('chat-send').click(); await waitIdle();
  ok(/imagem_para_3d/.test(reqs.filter((r) => r.stream).at(-2)?.messages[0].content || '') || reqs.some((r) => /chame imagem_para_3d/.test(r.messages[0].content)), 'imagem + pedido de 3D: o cérebro é orientado a usar imagem_para_3d');
  await lastAnswer().locator('[data-testid=viewer3d-info]').waitFor({ timeout: 15000 });
  const info3d = await lastAnswer().locator('[data-testid=viewer3d-info]').textContent();
  ok(/3D da imagem: quadrado/.test(await lastAnswer().textContent()) && /triângulos/.test(info3d) && Number(info3d.replace(/\D+/g, ' ').trim().split(' ').join('')) > 0, 'imagem_para_3d: modelo 3D feito da própria imagem aparece no chat');
  await page.screenshot({ path: path.join(shots, 'chat-imagem-3d.png') });
  console.log('Sites (WordPress da IA)');
  await page.getByTestId('chat-input').fill('cria um site para minha barbearia');
  await page.keyboard.press('Enter'); await waitIdle();
  ok(sb.db.sites.length === 1 && sb.db.sites[0].slug === 'barbearia-do-ze' && sb.db.sites[0].owner === 'rafa@teste.com', 'publicar_site cria o site com o nome certo e o dono');
  ok(/<h1 id="t">Barbearia do Zé<\/h1>/.test(sb.db.site_pages[0]?.html || '') && sb.db.site_pages[0].path === '', 'a página inicial publicada é o HTML que a IA escreveu');
  ok(/\/s\/barbearia-do-ze/.test(await lastAnswer().textContent()), 'o link do site aparece no chat');
  await page.getByTestId('chat-input').fill('escreve um post sobre barba no blog');
  await page.keyboard.press('Enter'); await waitIdle();
  ok(sb.db.site_posts.length === 1 && sb.db.site_posts[0].slug === 'como-cuidar-da-barba' && sb.db.site_posts[0].category === 'Barba', 'escrever_post publica no blog do site');
  // visitante SEM conta abre o site publicado
  const visit = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
  await visit.goto(`http://127.0.0.1:5323/s/barbearia-do-ze?sb=${encodeURIComponent(sb.url)}&k=pk_test`);
  const siteFrame = visit.frameLocator('#site');
  await siteFrame.locator('#t').waitFor({ timeout: 10000 });
  ok(await siteFrame.locator('#t').textContent() === 'Barbearia do Zé' && await siteFrame.locator('#t').getAttribute('data-js') === 'ok', 'visitante vê o site publicado (com o JavaScript da página funcionando)');
  ok(await visit.title() === 'Barbearia do Zé', 'título da aba é o nome do site');
  ok(await siteFrame.locator('body').evaluate(() => { try { return typeof localStorage; } catch { return 'bloqueado'; } }) === 'bloqueado', 'o site roda isolado (não lê o login de quem visita)');
  await visit.goto(`http://127.0.0.1:5323/s/barbearia-do-ze/blog?sb=${encodeURIComponent(sb.url)}&k=pk_test`);
  await siteFrame.locator('article h2').first().waitFor({ timeout: 10000 });
  ok(/Como cuidar da barba/.test(await siteFrame.locator('article h2').first().textContent()), 'lista do blog mostra o post');
  await visit.goto(`http://127.0.0.1:5323/s/barbearia-do-ze/blog/como-cuidar-da-barba?sb=${encodeURIComponent(sb.url)}&k=pk_test`);
  await siteFrame.locator('article strong').waitFor({ timeout: 10000 });
  ok(await siteFrame.locator('article strong').textContent() === 'todo dia' && await siteFrame.locator('article li').count() === 2, 'post com Markdown formatado');
  await visit.screenshot({ path: path.join(shots, 'site-post.png') });
  await visit.goto(`http://127.0.0.1:5323/s/nao-existe?sb=${encodeURIComponent(sb.url)}&k=pk_test`);
  await siteFrame.locator('h1').waitFor({ timeout: 10000 });
  ok(/Site não encontrado/.test(await siteFrame.locator('h1').textContent()), 'endereço errado mostra "Site não encontrado"');
  sb.db.sites[0].published = false;
  await visit.goto(`http://127.0.0.1:5323/s/barbearia-do-ze?sb=${encodeURIComponent(sb.url)}&k=pk_test`);
  await siteFrame.locator('h1').waitFor({ timeout: 10000 });
  ok(/Site não encontrado/.test(await siteFrame.locator('h1').textContent()), 'site despublicado some para o público');
  sb.db.sites[0].published = true;
  await visit.close();
  console.log('Memória de longo prazo');
  await page.getByTestId('chat-input').fill('Lembra que meu PC tem uma RX 7600');
  await page.keyboard.press('Enter'); await waitIdle();
  ok(sb.db.memories.length === 1 && sb.db.memories[0].owner === 'rafa@teste.com' && /RX 7600/.test(sb.db.memories[0].content), 'lembrar: guarda na memória do dono');
  ok(await page.locator('[data-testid=memory-chip]').last().isVisible(), 'cartão "Guardei na memória"');
  await page.getByTestId('new-chat').click();
  await page.getByTestId('chat-input').fill('Qual é a minha placa de vídeo?');
  await page.keyboard.press('Enter'); await waitIdle();
  ok(/Sua placa é a RX 7600/.test(await lastAnswer().textContent()), 'em outra conversa, a memória entra sozinha no contexto e a IA lembra');
  const nReq = reqs.length;
  await page.getByTestId('mic-btn').click();
  for (let i = 0; i < 50 && reqs.length === nReq; i++) await page.waitForTimeout(100);
  await page.waitForTimeout(300); await waitIdle();
  ok(reqs.length > nReq && /Qual é a minha placa de vídeo/.test(reqs.at(-1).messages.findLast((m) => m.role === 'user').content), 'voz: fala vira mensagem e é enviada sozinha');
  ok(await page.evaluate(() => window.__spoken.some((t) => /Sua placa é a RX 7600/.test(t))), 'voz: quando pergunta falando, a resposta é lida em voz alta');
  await page.getByTestId('speak-btn').last().click();
  ok(await page.evaluate(() => window.__spoken.length >= 2), 'botão Ouvir lê qualquer resposta');
  await page.getByTestId('memory-btn').click();
  await page.waitForSelector('[data-testid=memory-row]');
  await page.getByTestId('memory-add').fill('Prefiro respostas curtas');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=memory-row]').length === 2);
  ok(true, 'painel de memória: lista e ensinar manualmente');
  await page.locator('[data-testid=memory-del]').first().click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=memory-row]').length === 1);
  ok(sb.db.memories.length === 1, 'painel de memória: apagar');
  await page.getByRole('button', { name: 'Fechar' }).click();
  await page.getByTestId('chat-input').fill('Teste do chinês');
  await page.keyboard.press('Enter'); await waitIdle();
  await page.waitForFunction(() => /Resposta certa/.test([...document.querySelectorAll('[data-testid=msg-assistant]')].pop()?.textContent || ''), null, { timeout: 8000 }).catch(() => {}); ok(/Resposta certa em português/.test(await lastAnswer().textContent()) && !/[\u4e00-\u9fff]/.test(await lastAnswer().textContent()), 'se o modelo escorregar para chinês, refaz sozinho em português');
  await page.getByTestId('chat-input').fill('Pense antes de responder');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.think.live', { timeout: 5000 }).then(() => ok(true, 'painel "pensando" aparece enquanto a IA trabalha'), () => ok(false, 'painel "pensando" ao vivo'));
  await page.waitForTimeout(250); await page.screenshot({ path: path.join(shots, 'chat-pensando.png') });
  await waitIdle();
  const th = page.locator('[data-testid=thinking]').last();
  ok(/Pensou por \d+s/.test(await th.textContent()), 'no fim mostra "Pensou por Xs"');
  ok(!/no_think/.test(reqs.at(-1).messages[0].content), 'modo Pensar: deixa o modelo raciocinar');
  await page.getByTestId('mode-btn').click();
  await th.locator('.thead').click();
  ok(/Primeiro entendo o pedido/.test(await th.textContent()) && /passo interno/.test(await th.textContent()), 'raciocínio do modelo fica guardado (inclusive o que vem em <think>)');
  ok(/Pronto, pensei bem\./.test(await lastAnswer().locator('.md').textContent()) && !/think/.test(await lastAnswer().locator('.md').textContent()), 'resposta sai limpa, sem o raciocínio');
  await page.getByTestId('chat-input').fill('Pesquisa na web o que é o Ollama');
  await page.keyboard.press('Enter'); await waitIdle();
  const src = page.locator('.card.fontes').last();
  ok(await src.locator('.srcs li').count() === 2 && await src.locator('a[href="https://ollama.com/"]').count() === 1, 'pesquisar_web: cartão com as fontes (links perigosos filtrados)');
  ok(reqs.at(-1).messages.some((m) => m.role === 'tool' && /\[1\] Ollama\nhttps:\/\/ollama.com\//.test(m.content)), 'resultados da pesquisa vão para o cérebro com número e link');
  await page.getByTestId('brain-btn').click();
  await page.getByTestId('search-url').fill('http://127.0.0.1:5297');
  await page.getByTestId('search-test-btn').click();
  await page.waitForFunction(() => /Funcionando! Primeiro resultado: Resultado local/.test(document.querySelector('[data-testid=search-test]')?.textContent || ''));
  ok(true, 'pesquisa própria: botão Testar confirma que funciona');
  await page.getByTestId('brain-save').click();
  await page.getByTestId('chat-input').fill('Pesquisa algo depois que a cota acabou');
  await page.keyboard.press('Enter'); await waitIdle();
  const src2 = page.locator('.card.fontes').last();
  ok(/via pesquisa própria/.test(await src2.textContent()) && await src2.locator('a[href="https://local.example/"]').count() === 1, 'cota do Ollama acabou: cai sozinho para a pesquisa própria (sem cota)');
  await page.getByTestId('chat-input').fill('Faz um vídeo de um dragão');
  await page.keyboard.press('Enter');
  await waitIdle();
  const vhref = await page.getByTestId('tool-card').last().locator('a').getAttribute('href');
  ok(/\/\?director=drag/.test(decodeURIComponent(vhref)), 'criar_video: link para o Rafa Studio com o pedido');

  await page.getByTestId('chat-input').fill('Peça para o PC xeon renderizar o dragão');
  await page.keyboard.press('Enter');
  await waitIdle();
  const job = sb.db.jobs.find((x) => x.kind === 'render');
  ok(job && job.needs_confirmation === true && job.status === 'aguardando_confirmacao' && job.device_id === 'xeon', 'tarefa_no_pc: tarefa criada ESPERANDO confirmação no painel');
  ok(/aguardando sua confirmação/.test(await page.getByTestId('tool-card').last().textContent()), 'cartão avisa que precisa confirmar');
  await page.screenshot({ path: path.join(shots, 'chat-ferramentas.png') });

  console.log('5. Avaliação vira dado de treino');
  await lastAnswer().getByTestId('rate-up').click();
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=rate-up].on').length === 1);
  const prev = page.locator('[data-testid=msg-assistant]').nth(-2);
  await prev.getByTestId('rate-down').click();
  await page.getByTestId('rate-why').fill('demorou para responder');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(500);
  ok(sb.db.learning_events.some((e) => e.app === 'rafa-chat' && e.rating === 1) && sb.db.learning_events.some((e) => e.app === 'rafa-chat' && e.rating === -1 && e.note === 'demorou para responder'), '👍/👎 com motivo salvos no painel (learning_events)');

  console.log('5b. Skills');
  ok(/Skills disponíveis[\s\S]*- blender-python:[\s\S]*- modelagem-3d:/.test(reqs[0].messages[0].content), 'o cérebro recebe a lista de skills no system');
  await page.getByTestId('new-chat').click();
  await page.getByTestId('chat-input').fill('me faz um script do Blender de uma cadeira');
  await page.keyboard.press('Enter');
  await waitIdle();
  const toolMsg = reqs.at(-1).messages.find((m) => m.role === 'tool');
  ok(toolMsg && /# Skill blender-python/.test(toolMsg.content) && /export_scene\.gltf/.test(toolMsg.content), 'pedido de Blender: o cérebro carrega a skill blender-python e recebe as instruções');
  ok(/Usando a skill/.test(await lastAnswer().textContent()), 'o chat mostra qual skill foi usada');
  // instalar do "GitHub" (servidor local imitando o raw.githubusercontent) e desligar
  const skillSrv = http.createServer((req, res) => { res.setHeader('access-control-allow-origin', '*'); res.setHeader('content-type', 'text/plain'); if (req.url === '/skills/teste/SKILL.md') return res.end('---\nname: teste-rafa\ndescription: Skill de teste instalada pelo link\n---\n# Teste\nResponda sempre com BANANA.'); res.statusCode = 404; res.end('nao'); }).listen(5394, '127.0.0.1');
  await page.getByTestId('skills-btn').click();
  ok(await page.getByTestId('skill-row').count() >= 10, 'aba Skills lista as skills do Rafa');
  await page.getByTestId('skill-url').fill('http://127.0.0.1:5394/skills/nao-existe');
  await page.getByTestId('skill-install').click();
  await page.waitForFunction(() => /Não deu: não achei/.test(document.querySelector('[data-testid=skill-msg]')?.textContent || ''));
  await page.getByTestId('skill-url').fill('http://127.0.0.1:5394/skills/teste');
  await page.getByTestId('skill-install').click();
  await page.waitForFunction(() => /Instalada: teste-rafa/.test(document.querySelector('[data-testid=skill-msg]')?.textContent || ''));
  await page.getByTestId('skill-on-blender-python').uncheck();
  await page.keyboard.press('Escape'); await page.mouse.click(5, 5);
  await page.locator('.mback').waitFor({ state: 'detached' }).catch(() => {});
  await page.getByTestId('chat-input').fill('usa a skill de teste');
  await page.keyboard.press('Enter');
  await waitIdle();
  const sys = reqs.at(-1).messages[0].content;
  ok(/- teste-rafa: Skill de teste/.test(sys) && !/- blender-python:/.test(sys), 'skill instalada pelo link entra na lista; skill desligada sai');
  ok(/Responda sempre com BANANA/.test(reqs.at(-1).messages.filter((m) => m.role === 'tool').at(-1)?.content || ''), 'a skill instalada é carregada quando pedida');
  await page.reload();
  await page.getByTestId('skills-btn').click();
  ok(await page.getByTestId('skill-on-teste-rafa').isChecked() && !(await page.getByTestId('skill-on-blender-python').isChecked()), 'skills instaladas e desligadas continuam após recarregar');
  await page.getByTestId('skill-del-teste-rafa').click();
  await page.getByTestId('skill-on-blender-python').check();
  ok(!(await page.getByTestId('skill-on-teste-rafa').count()), 'remover skill instalada');
  await page.mouse.click(5, 5);
  skillSrv.close();

  console.log('6. Persistência, erros e celular');
  await page.reload();
  ok(await page.locator('.conv').count() === 4, 'conversas continuam após recarregar');
  await page.getByTestId('brain-btn').click();
  await page.getByTestId('brain-url').fill('http://127.0.0.1:5399');
  await page.getByTestId('brain-save').click();
  await page.getByTestId('new-chat').click();
  await page.getByTestId('chat-input').fill('oi');
  await page.keyboard.press('Enter');
  await page.getByTestId('chat-error').waitFor({ timeout: 10000 });
  ok(/Não consegui falar com o cérebro/.test(await page.getByTestId('chat-error').textContent()), 'PC desligado: mensagem amigável');
  // reserva na nuvem: PC desligado → responde a reserva (Oracle), avisando
  await page.getByTestId('brain-btn').click();
  await page.getByTestId('backup-url').fill('http://127.0.0.1:5298');
  await page.getByTestId('backup-model').fill('qwen2.5:3b');
  await page.getByTestId('backup-test-btn').click();
  await page.waitForFunction(() => /Conectado/.test(document.querySelector('[data-testid=backup-test]')?.textContent || ''));
  await page.getByTestId('brain-save').click();
  await page.waitForFunction(() => /reserva · qwen2\.5:3b/.test(document.querySelector('[data-testid=brain-btn]')?.textContent || ''));
  ok(true, 'sem o PC, o botão mostra que a reserva (Oracle) está ativa');
  const before = reqs.length;
  await page.getByTestId('new-chat').click();
  await page.getByTestId('chat-input').fill('explica rapidinho');
  await page.keyboard.press('Enter');
  await waitIdle();
  ok(reqs.length === before + 1 && reqs.at(-1).model === 'qwen2.5:3b' && /Treinar/.test(await lastAnswer().textContent()), 'PC desligado: a reserva responde com o modelo dela');
  // PC volta a funcionar → volta a ser o principal; se cair no meio, a reserva assume avisando
  await page.getByTestId('brain-btn').click();
  await page.getByTestId('brain-url').fill('http://127.0.0.1:5298');
  await page.getByTestId('brain-save').click();
  await page.waitForFunction(() => /^qwen2\.5:7b$/.test(document.querySelector('[data-testid=brain-btn]')?.textContent.trim() || ''));
  await page.getByTestId('chat-input').fill('de novo');
  await page.keyboard.press('Enter');
  await waitIdle();
  ok(reqs.at(-1).model === 'qwen2.5:7b', 'PC ligado de novo: ele volta a ser o cérebro principal');
  await page.getByTestId('brain-btn').click();
  // PC "meio ligado": responde ao teste de saúde, mas cai na hora de conversar
  const flaky = http.createServer((req, res) => { res.setHeader('access-control-allow-origin', '*'); res.setHeader('access-control-allow-headers', '*'); if (req.method === 'OPTIONS') return res.end(); if (req.url === '/v1/models') { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({ data: [{ id: 'qwen2.5:7b' }] })); } req.socket.destroy(); }).listen(5397, '127.0.0.1');
  await page.getByTestId('brain-url').fill('http://127.0.0.1:5397');
  await page.getByTestId('brain-save').click();
  await page.waitForTimeout(500);
  await page.getByTestId('chat-input').fill('mais uma');
  await page.keyboard.press('Enter');
  await waitIdle();
  ok(/PC desligado — respondeu a reserva/.test(await lastAnswer().textContent()) && reqs.at(-1).model === 'qwen2.5:3b', 'PC cai no meio: a reserva responde na hora, com aviso');
  await page.getByTestId('brain-btn').click();
  await page.getByTestId('backup-url').fill('');
  await page.getByTestId('brain-url').fill('http://127.0.0.1:5399');
  await page.getByTestId('brain-save').click();
  flaky.close();
  const mob = await (await browser.newContext({ ...devices['iPhone 14 Pro'], ignoreHTTPSErrors: true })).newPage();
  await mob.goto(URL0);
  ok(!(await mob.locator('.side').isVisible().catch(() => false)) || (await mob.locator('.side').boundingBox()).x < 0, 'celular: lista de conversas escondida na gaveta');
  await mob.locator('.top .only-sm').tap();
  await mob.waitForTimeout(400);
  ok((await mob.locator('.side').boundingBox()).x >= 0, 'celular: gaveta abre');
  await mob.screenshot({ path: path.join(shots, 'chat-celular.png') });

  console.log('7. Rafa Studio abre com o pedido do chat');
  const st = await ctx.newPage();
  await st.goto('http://127.0.0.1:5323/?director=' + encodeURIComponent('Vídeo de 8 segundos de um foguete subindo com fumaça'));
  await st.waitForFunction(() => window.rafaDebug?.getState().project.aiHistory.length > 0, null, { timeout: 20000 });
  const sc = await st.evaluate(() => window.rafaDebug.getState().project.scenes.length);
  ok(sc >= 1 && !/director=/.test(st.url()), `AI Director rodou sozinho (${sc} cena(s)) e limpou a URL`);
  ok(errs.length === 0, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
} catch (e) {
  fail(); console.error('ERRO:', e);
  await page.screenshot({ path: path.join(shots, 'chat-erro.png') }).catch(() => {});
} finally {
  await browser.close(); brain.close(); web.close(); localSearch.close(); sb.close();
}
console.log(count() ? `\n${count()} falha(s)` : '\nTodos os testes do chat passaram.');
process.exit(count() ? 1 : 0);
