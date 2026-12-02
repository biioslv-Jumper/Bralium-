// Teste ponta a ponta da VERSÃO MOBILE (build "browser", a mesma publicada na Vercel):
// celular emulado (toque, tela 412x915), sem servidor do app — só arquivos estáticos.
// Verifica: interface de toque, importação para o IndexedDB, edição, chat de IA local,
// análise de áudio no navegador, salvar/reabrir e exportação MP4 real via WebCodecs (conferida com ffprobe).
import { chromium, devices } from 'playwright';
import { spawnSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { checker, ffprobe, frameAt, makeHome, makeTestImage, meanLuma, root, shots } from './lib.mjs';

const { ok, fail, count } = checker();
spawnSync(process.execPath, [path.join(root, 'scripts/build.mjs'), '--target=browser'], { stdio: 'inherit' });
const dist = path.join(root, 'dist-web');
const home = makeHome('rafa-mobile-');
const ff = (...a) => spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const img = makeTestImage(home, 'foto.png', '720x1280', 'testsrc2');
const voice = path.join(home, 'fala.wav');
ff('-f', 'lavfi', '-i', 'sine=f=300:d=1.2', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono:d=1.3', '-f', 'lavfi', '-i', 'sine=f=320:d=1.2', '-filter_complex', '[0]aresample=44100[a];[2]aresample=44100[c];[a][1][c]concat=n=3:v=0:a=1', voice);

// servidor estático simples (equivalente à Vercel)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = path.join(dist, u === '/' ? 'index.html' : u);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(5320, '127.0.0.1');

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ ...devices['Pixel 7'] });
// Simula o Safari do iPhone, que recusa gravar Blob/File no IndexedDB ("Error preparing Blob/File data…").
await ctx.addInitScript(() => {
  const orig = IDBObjectStore.prototype.put;
  IDBObjectStore.prototype.put = function (v, k) { if (v instanceof Blob) throw new DOMException('Error preparing Blob/File data to be stored in object store', 'UnknownError'); return orig.call(this, v, k); };
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const state = () => page.evaluate(() => window.rafaDebug.getState());
const clips = async (type) => (await state()).project.scenes.flatMap((s) => s.clips).filter((c) => !type || c.type === type);
const closeSheet = async () => { if (await page.getByTestId('m-sheet-close').count()) await page.getByTestId('m-sheet-close').tap(); };

try {
  console.log('1. Abre no celular sem servidor');
  await page.goto('http://127.0.0.1:5320/');
  await page.waitForSelector('.loading', { state: 'detached' });
  ok(await page.getByTestId('mobile').isVisible(), 'interface mobile ativa (412px, toque)');
  ok(await page.locator('.m-tabs button').count() === 6, 'barra de abas inferior com 6 abas');
  const html = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
  ok(html.includes('manifest.webmanifest') && fs.existsSync(path.join(dist, 'sw.js')) && fs.existsSync(path.join(dist, 'icon-512.png')), 'PWA: manifest, service worker e ícones');
  const box = await page.locator('.m-preview canvas').first().boundingBox();
  ok(box && box.width > 150 && box.height > 250, `prévia visível (${Math.round(box?.width)}x${Math.round(box?.height)})`);
  await page.screenshot({ path: path.join(shots, 'mobile-1-inicio.png') });

  console.log('2. Novo projeto e importação para o aparelho');
  await page.getByTestId('m-tab-more').tap();
  await page.getByTestId('m-new').tap();
  await page.getByTestId('new-name').fill('Meu Short');
  await page.getByTestId('preset-tiktok').tap();
  await page.getByTestId('create-project').tap();
  await page.waitForFunction(() => window.rafaDebug.getState().project.name === 'Meu Short');
  await page.getByTestId('m-tab-assets').tap();
  ok(await page.getByTestId('m-sheet').isVisible(), 'painel de mídia abre como gaveta');
  await page.getByTestId('file-input').setInputFiles([img, voice]);
  await page.waitForFunction(() => window.rafaDebug.getState().project.assets.length === 2, null, { timeout: 30000 });
  let st = await state();
  const A = Object.fromEntries(st.project.assets.map((a) => [a.name, a]));
  ok(A['foto.png'].width === 720 && A['fala.wav'].duration > 3.6, `imagem (720px) e áudio (${A['fala.wav'].duration?.toFixed(2)}s) importados`);
  const stored = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('rafa-studio'); r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').getAllKeys(); q.onsuccess = () => res(q.result.length); }; }));
  ok(stored >= 2, `arquivos guardados no IndexedDB (${stored})`);
  await page.getByTestId('asset').filter({ hasText: 'foto.png' }).tap();
  await page.getByTestId('btn-add-to-timeline').tap();
  await page.getByTestId('asset').filter({ hasText: 'fala.wav' }).tap();
  await page.getByTestId('btn-add-voice').tap();
  ok((await clips('image')).length === 1 && (await clips('audio')).length === 1, 'imagem e áudio adicionados à timeline');
  await closeSheet();

  console.log('3. Texto, inspector em gaveta e chat de IA');
  await page.getByTestId('m-tab-text').tap();
  await page.getByTestId('add-text-titulo').tap();
  await closeSheet();
  ok((await clips('text')).length === 1, 'texto adicionado');
  await page.getByTestId('m-edit').tap();
  ok(await page.locator('.m-sheet .inspector').isVisible(), 'inspector abre em gaveta pelo botão "Editar"');
  await closeSheet();
  const sig = (c) => JSON.stringify([c.style.size, c.transform, c.keyframes]);
  const t0c = (await clips('text'))[0];
  const size0 = sig(t0c);
  await page.getByTestId('m-tab-ai').tap();
  await page.getByTestId('chat-input').fill('Deixa o texto maior');
  await page.getByTestId('chat-send').tap();
  await page.locator('[data-testid=msg-assistant]').first().waitFor();
  const t1c = (await clips('text'))[0];
  ok(t1c.style.size > t0c.style.size || t1c.transform.scale > t0c.transform.scale, `chat de IA editou o projeto (fonte ${t0c.style.size}→${t1c.style.size}, escala ${t0c.transform.scale}→${t1c.transform.scale})`);
  await page.getByTestId('m-ai-director').tap();
  ok(await page.getByTestId('director-prompt').isVisible(), 'AI Director disponível no celular');
  await closeSheet();
  await page.getByTestId('m-undo').tap();
  ok(sig((await clips('text'))[0]) === size0, 'desfazer pelo topo');

  console.log('4. Análise de áudio no navegador (sem FFmpeg)');
  await page.getByTestId('m-tab-more').tap();
  await page.getByTestId('m-more-autoedit').tap();
  const voiceClip = (await clips('audio'))[0];
  await page.getByTestId('ae-clip').selectOption(voiceClip.id);
  await page.getByTestId('ae-cut-silence').tap();
  await page.waitForFunction(() => window.rafaDebug.getState().project.scenes[0].clips.filter((c) => c.type === 'audio' && c.name.startsWith('fala.wav (')).length === 2, null, { timeout: 15000 })
    .then(async () => { const p = (await clips('audio')).filter((c) => c.name.startsWith('fala.wav (')); ok(p[1].trimIn > 2.2 && p[1].trimIn < 2.7, `silêncio detectado e cortado no navegador (2º trecho a partir de ${p[1].trimIn}s)`); })
    .catch(async () => ok(false, 'corte de silêncio no navegador: ' + JSON.stringify((await clips('audio')).map((c) => c.name))));
  await closeSheet();

  console.log('5. Toque na prévia move o elemento');
  await page.getByTestId('time-slider').evaluate((el) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, '1.5'); el.dispatchEvent(new Event('input', { bubbles: true })); });
  await page.waitForTimeout(150);
  const tc = (await clips('text'))[0];
  const cv = await page.locator('[data-testid=preview-canvas]').boundingBox();
  const s0 = (await state()).project.settings;
  const sx = Math.round(cv.x + cv.width / 2 + (tc.transform.x / s0.width) * cv.width), sy = Math.round(cv.y + cv.height / 2 + (tc.transform.y / s0.height) * cv.height);
  const cdp = await ctx.newCDPSession(page);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', sx, sy); for (let i = 1; i <= 6; i++) await touch('touchMove', sx + i * 6, sy + i * 4); await touch('touchEnd');
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(shots, 'mobile-arrastar.png') });
  const tc2 = (await clips('text'))[0];
  ok(Math.abs(tc2.transform.x - tc.transform.x) > 20, `arrastar com o dedo move o texto (x ${Math.round(tc.transform.x)} → ${Math.round(tc2.transform.x)})`);

  console.log('6. Salvar no aparelho e reabrir');
  await page.getByTestId('m-tab-more').tap();
  await page.getByTestId('m-save').tap();
  await page.getByTestId('saveas-name').fill('Meu Short');
  await page.getByTestId('saveas-confirm').tap();
  await page.waitForFunction(() => !window.rafaDebug.getState().dirty, null, { timeout: 10000 });
  ok(true, 'projeto salvo no IndexedDB');
  await page.reload();
  await page.waitForSelector('.loading', { state: 'detached' });
  await page.waitForTimeout(500);
  if (await page.getByTestId('recovery-dialog').count()) await page.getByTestId('recovery-dialog').getByText('Descartar').tap();
  await page.getByTestId('m-tab-more').tap();
  await page.getByTestId('m-open').tap();
  await page.getByTestId('open-item').filter({ hasText: 'Meu Short' }).tap();
  await page.waitForFunction(() => window.rafaDebug.getState().project.name === 'Meu Short' && window.rafaDebug.getState().project.assets.length === 2, null, { timeout: 15000 });
  st = await state();
  await page.getByTestId('m-tab-assets').tap();
  await page.waitForSelector('img.athumb');
  const imgOk = await page.evaluate(() => new Promise((r) => { const i = new Image(); i.onload = () => r(i.width); i.onerror = () => r(0); i.src = document.querySelector('img.athumb').src; }));
  await closeSheet();
  ok(st.project.scenes[0].clips.length >= 4, `reaberto após recarregar a página (${st.project.scenes[0].clips.length} clipes)`);
  ok(imgOk === 720, `mídia recuperada do IndexedDB (imagem ${imgOk}px)`);

  console.log('7. Exportar MP4 no próprio aparelho (WebCodecs)');
  await page.getByTestId('btn-export').tap();
  await page.getByTestId('export-name').fill('short-celular');
  await page.getByTestId('export-start').tap();
  await page.getByTestId('export-done').waitFor({ timeout: 300000 });
  ok((await page.getByTestId('export-path').textContent()).includes('short-celular.mp4'), 'exportação concluída');
  const b64 = await page.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('rafa-studio');
    r.onsuccess = () => { const q = r.result.transaction('files').objectStore('files').get('exports/short-celular.mp4'); q.onsuccess = async () => { const v = q.result; const buf = new Uint8Array(v.__rafaBlob ? v.data : await v.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000)); res(btoa(s)); }; };
  }));
  const out = path.join(shots, 'mobile-export.mp4');
  fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  const pr = ffprobe(out);
  const v = pr.streams?.find((s) => s.codec_type === 'video'), a = pr.streams?.find((s) => s.codec_type === 'audio');
  const dur = Number(pr.format?.duration);
  ok(v?.codec_name === 'h264' && v.width === 1080 && v.height === 1920, `vídeo H.264 1080x1920 (${v?.codec_name} ${v?.width}x${v?.height})`);
  ok(Math.abs(dur - st.project.scenes.reduce((x, s) => x + s.duration, 0)) < 0.3, `duração correta (${dur.toFixed(2)}s)`);
  ok(a && ['aac', 'opus'].includes(a.codec_name), `áudio no MP4 (${a?.codec_name})`);
  const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', out, '-f', 'null', '-'], { encoding: 'utf8' });
  ok(dec.status === 0 && !dec.stderr.trim(), 'arquivo decodifica do início ao fim sem erros');
  const vol = spawnSync('ffmpeg', ['-i', out, '-ss', '0.3', '-t', '0.6', '-af', 'volumedetect', '-vn', '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/mean_volume: (-?[\d.]+)/);
  ok(vol && Number(vol[1]) > -40, `áudio audível no começo (${vol?.[1]} dB)`);
  const fr = frameAt(out, 1, path.join(shots, 'mobile-export-frame.png'));
  ok(meanLuma(fr) > 20, 'quadro exportado tem imagem');
  await page.screenshot({ path: path.join(shots, 'mobile-2-exportado.png') });

  console.log('8. Paisagem e erros');
  await page.setViewportSize({ width: 915, height: 412 });
  await page.waitForTimeout(300);
  ok(await page.getByTestId('mobile').isVisible(), 'layout se adapta à tela deitada');
  await page.screenshot({ path: path.join(shots, 'mobile-3-paisagem.png') });
  const bad = errors.filter((e) => !/favicon|ResizeObserver/.test(e));
  ok(bad.length === 0, 'sem erros no console' + (bad.length ? ': ' + bad.slice(0, 3).join(' | ') : ''));
} catch (e) {
  console.error('ERRO:', e);
  await page.screenshot({ path: path.join(shots, 'mobile-erro.png') }).catch(() => {});
  fail();
} finally {
  await browser.close();
  srv.close();
}
console.log(count() ? `${count()} falha(s)` : 'Todos os testes da versão mobile passaram.');
process.exit(count() ? 1 : 0);
