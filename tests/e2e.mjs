// Teste ponta a ponta da Fase 1 no modo navegador (Chrome via Playwright).
// Fluxo: criar projeto → importar imagem → timeline → posição/escala → keyframes → animação → texto → salvar/abrir → exportar MP4.
import { chromium } from 'playwright';
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rafa-e2e-'));
const shots = path.join(root, 'tests', 'output');
fs.mkdirSync(shots, { recursive: true });
const PORT = 5199;
let failures = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  ✔' : '  ✘'} ${msg}`); if (!cond) failures++; };

// Imagem de teste (gerada pelo FFmpeg): um "dragão" colorido 800x600.
const img = path.join(home, 'dragao.png');
spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=800x600', '-frames:v', '1', img]);

const server = spawn(process.execPath, [path.join(root, 'web/server.js')], { env: { ...process.env, RAFA_HOME: home, RAFA_PORT: String(PORT) }, stdio: 'pipe' });
await new Promise((r) => server.stdout.on('data', (d) => d.toString().includes('http://') && r()));

const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1500, height: 920 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const canvasHash = () => page.evaluate(() => {
  const c = document.querySelector('[data-testid=preview-canvas]');
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) >>> 0; return h;
});
const setField = async (testId, value) => {
  const el = page.getByTestId(testId);
  await el.click(); await el.fill(String(value)); await el.press('Enter');
};
const seekTo = (t) => page.getByTestId('time-slider').evaluate((el, t) => {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  setter.call(el, String(t)); el.dispatchEvent(new Event('input', { bubbles: true }));
}, t);

try {
  console.log('1. Aplicação inicia');
  await page.goto(`http://127.0.0.1:${PORT}/`);
  await page.waitForSelector('.loading', { state: 'detached' });
  ok(await page.getByTestId('preview-canvas').isVisible(), 'preview visível');

  console.log('2. Criar projeto');
  await page.getByTestId('btn-new').click();
  await page.getByTestId('new-name').fill('Teste E2E');
  await page.getByTestId('preset-tiktok').click();
  await page.getByTestId('create-project').click();
  await page.waitForFunction(() => document.querySelector('[data-testid=project-name]').textContent.includes('Teste E2E'), null, { timeout: 5000 }).catch(() => {});
  ok((await page.getByTestId('project-name').textContent()).includes('Teste E2E'), 'projeto "Teste E2E" criado');

  console.log('3. Importar imagem');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('file-input').setInputFiles(img);
  await page.getByTestId('asset').first().waitFor();
  ok(await page.getByTestId('asset').count() === 1, 'asset importado');
  ok((await page.getByTestId('asset-detail').textContent()).includes('800×600'), 'dimensões lidas (800×600)');

  console.log('4. Colocar na timeline');
  await page.getByTestId('btn-add-to-timeline').click();
  ok(await page.locator('[data-testid=clip].image').count() === 1, 'clipe de imagem na timeline');
  const blank = await canvasHash();

  console.log('5. Posição e escala');
  await setField('prop-x', -120);
  await setField('prop-scale', 80);
  ok(await page.getByTestId('prop-x').inputValue() === '-120', 'posição X = -120');
  ok(await page.getByTestId('prop-scale').inputValue() === '80', 'escala = 80%');

  console.log('6. Keyframes (escala 80% → 140% em 3s)');
  await seekTo(0);
  await page.getByTestId('kf-scale').click();
  await seekTo(3);
  await setField('prop-scale', 140);
  ok(await page.locator('[data-testid=kf-diamond]').count() === 2, '2 keyframes visíveis na timeline');
  await seekTo(1.5);
  const mid = Number(await page.getByTestId('prop-scale').inputValue());
  ok(mid > 80 && mid < 140, `valor interpolado em 1,5s = ${mid}%`);

  console.log('7. Animação na prévia');
  await seekTo(0); await page.waitForTimeout(80); const h0 = await canvasHash();
  await seekTo(3); await page.waitForTimeout(80); const h3 = await canvasHash();
  ok(h0 !== h3 && h0 !== blank, 'quadros diferentes em 0s e 3s');
  await seekTo(0);
  await page.getByTestId('btn-play').click();
  await page.waitForTimeout(700);
  await page.keyboard.press('Space');
  const fc = await page.getByTestId('frame-counter').textContent();
  ok(!/Quadro 0 /.test(fc), 'reprodução avançou: ' + fc);

  console.log('8. Texto animado');
  await seekTo(0.5);
  await page.getByTestId('nav-text').click();
  await page.getByTestId('new-text').fill('DRAGÃO VERMELHO');
  await page.getByTestId('add-text-shorts').click();
  ok(await page.locator('[data-testid=clip].text').count() === 1, 'clipe de texto criado');
  await setField('prop-text-size', 110);
  await page.getByTestId('anim-in').selectOption('slideUp');
  await page.getByTestId('kf-rotation').click();
  await seekTo(2.5);
  await setField('prop-rotation', 8);
  ok(await page.locator('[data-testid=kf-diamond]').count() === 4, 'texto com keyframes de rotação');
  await page.screenshot({ path: path.join(shots, 'fase1-editor.png') });

  console.log('9. Desfazer / refazer');
  const before = await page.locator('[data-testid=clip]').count();
  await page.locator('[data-testid=clip].text').first().click();
  await page.keyboard.press('Control+d');
  ok(await page.locator('[data-testid=clip]').count() === before + 1, 'Ctrl+D duplicou');
  await page.keyboard.press('Control+z');
  ok(await page.locator('[data-testid=clip]').count() === before, 'Ctrl+Z desfez');
  await page.keyboard.press('Control+Shift+z');
  ok(await page.locator('[data-testid=clip]').count() === before + 1, 'Ctrl+Shift+Z refez');
  await page.keyboard.press('Delete');
  ok(await page.locator('[data-testid=clip]').count() === before, 'Delete excluiu');

  console.log('10. Cenas');
  await page.getByTestId('nav-scenes').click();
  await page.getByTestId('btn-add-scene').click();
  ok(await page.locator('.sceneitem').count() === 2, 'cena 2 adicionada');

  console.log('11. Salvar e abrir');
  await page.keyboard.press('Control+s');
  await page.getByTestId('saveas-name').fill('Teste E2E');
  await page.getByTestId('saveas-confirm').click();
  const projFile = path.join(home, 'Projetos', 'Teste E2E.rafa');
  await page.waitForFunction(() => document.querySelector('[data-testid=save-status]').textContent.startsWith('Salvo'));
  ok(fs.existsSync(projFile), 'arquivo .rafa criado');
  const saved = JSON.parse(fs.readFileSync(projFile, 'utf8'));
  ok(saved.scenes.length === 2 && saved.scenes[0].clips.length === 2, 'projeto salvo com 2 cenas e 2 clipes');
  ok(fs.readdirSync(path.join(home, 'Projetos', 'Teste E2E_assets')).length === 1, 'asset copiado para Teste E2E_assets');
  await page.reload();
  await page.waitForSelector('.loading', { state: 'detached' });
  if (await page.getByTestId('recovery-dialog').count()) await page.getByText('Descartar').click();
  ok(await page.locator('[data-testid=clip]').count() === 0, 'reiniciado com projeto vazio');
  await page.getByTestId('btn-open').click();
  await page.getByTestId('open-item').first().click();
  await page.locator('[data-testid=clip]').first().waitFor();
  ok(await page.locator('[data-testid=clip]').count() === 2 && await page.locator('[data-testid=kf-diamond]').count() === 4, 'projeto reaberto com clipes e keyframes');

  console.log('12. Exportar MP4');
  await page.getByTestId('btn-export').click();
  await page.getByTestId('export-start').click();
  await page.getByTestId('export-done').waitFor({ timeout: 180000 });
  const out = (await page.getByTestId('export-path').textContent()).trim();
  ok(fs.existsSync(out), 'MP4 salvo em ' + out);
  const probe = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', out], { encoding: 'utf8' }).stdout);
  const v = probe.streams.find((s) => s.codec_type === 'video');
  const a = probe.streams.find((s) => s.codec_type === 'audio');
  ok(v.codec_name === 'h264' && v.width === 1080 && v.height === 1920 && v.pix_fmt === 'yuv420p', `vídeo ${v.codec_name} ${v.width}x${v.height} ${v.pix_fmt}`);
  ok(a && a.codec_name === 'aac', 'áudio AAC presente');
  ok(Math.abs(Number(probe.format.duration) - 8) < 0.15, `duração ${Number(probe.format.duration).toFixed(2)}s (esperado 8s)`);
  ok(Number(v.nb_frames) === 240, `quadros ${v.nb_frames} (esperado 240)`);
  for (const t of [0.2, 1.5, 3]) spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(t), '-i', out, '-frames:v', '1', '-vf', 'scale=360:-1', path.join(shots, `export-${t}s.png`)]);
  const decode = spawnSync('ffmpeg', ['-v', 'error', '-i', out, '-f', 'null', '-'], { encoding: 'utf8' });
  ok(decode.status === 0 && !decode.stderr.trim(), 'arquivo decodifica sem erros');
  await page.screenshot({ path: path.join(shots, 'fase1-export.png') });

  ok(errors.length === 0, 'sem erros no console' + (errors.length ? ': ' + errors.join(' | ') : ''));
} catch (e) {
  failures++;
  console.error('ERRO:', e);
  await page.screenshot({ path: path.join(shots, 'erro.png') }).catch(() => {});
} finally {
  await browser.close();
  server.kill();
}
console.log(failures ? `\n${failures} falha(s)` : '\nTodos os testes passaram.');
process.exit(failures ? 1 : 0);
