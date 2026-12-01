// Teste ponta a ponta da Fase 2: keyframes avançados, handles na prévia, snapping, câmera, efeitos,
// partículas, transições, texto avançado, camadas, desfazer e exportação.
import fs from 'fs';
import path from 'path';
import { checker, ffprobe, frameAt, helpers, makeHome, makeTestImage, meanLuma, shots, startApp } from './lib.mjs';

const home = makeHome('rafa-p2-');
const { ok, fail, count } = checker();
const app = await startApp(home, 5201);
const { page } = app;
const h = helpers(page);
const img = makeTestImage(home, 'objeto.png', '600x600', 'testsrc2');

try {
  console.log('1. Projeto YouTube 16:9 com imagem');
  await h.newProject('Fase 2', 'youtube');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('file-input').setInputFiles(img);
  await page.getByTestId('btn-add-to-timeline').click();
  let st = await h.state();
  const imgId = st.selection.clipId;
  ok(!!imgId, 'imagem na timeline e selecionada');

  console.log('2. Keyframes de Escala X e Desfoque');
  await h.seekTo(0);
  await page.getByTestId('kf-scaleX').click();
  await h.seekTo(2);
  await h.setField('prop-scaleX', 150);
  await h.seekTo(1);
  const mid = Number(await page.getByTestId('prop-scaleX').inputValue());
  ok(mid > 100 && mid < 150, `Escala X interpolada em 1s = ${mid}%`);
  await h.setField('prop-blur', 3);
  st = await h.state();
  ok(st.project.scenes[0].clips[0].transform.blur === 3, 'desfoque (sem keyframe) aplicado como valor base');
  await h.setField('prop-blur', 0);

  console.log('3. Selecionar e mover keyframe arrastando na timeline');
  const diamonds = page.locator('[data-clip] [data-testid=kf-diamond]');
  ok(await diamonds.count() === 2, '2 losangos no clipe');
  const second = diamonds.nth(1);
  await second.scrollIntoViewIfNeeded();
  const b = await second.boundingBox();
  await page.mouse.move(b.x + 5, b.y + 5);
  await page.mouse.down();
  await page.mouse.move(b.x + 65, b.y + 5, { steps: 5 });
  await page.mouse.up();
  st = await h.state();
  const kfx = st.project.scenes[0].clips[0].keyframes.scaleX.map((k) => k.t);
  ok(kfx[1] > 2.5, `keyframe movido de 2s para ${kfx[1]}s`);
  ok(st.selection.key && st.selection.key.owner === 'clip:' + imgId, 'keyframe selecionado');

  console.log('4. Copiar, colar e duplicar keyframes');
  await page.keyboard.press('Control+c');
  await h.seekTo(3.8);
  await page.locator('.stage').click({ position: { x: 3, y: 3 } }); // tira o foco dos campos
  await page.getByTestId('time-slider').focus(); await page.keyboard.press('Escape');
  await page.locator('[data-clip]').first().click({ position: { x: 4, y: 6 } });
  await h.seekTo(3.8);
  await page.locator('body').press('Control+v');
  st = await h.state();
  ok(st.project.scenes[0].clips[0].keyframes.scaleX.length === 3, 'Ctrl+V colou keyframe em 3,8s');
  await page.locator('body').press('Control+d');
  st = await h.state();
  ok(st.project.scenes[0].clips[0].keyframes.scaleX.length >= 3, 'Ctrl+D com keyframe selecionado duplica keyframes');
  await page.locator('body').press('Delete');
  const nAfterDel = (await h.state()).project.scenes[0].clips[0].keyframes.scaleX?.length || 0;
  ok(nAfterDel < st.project.scenes[0].clips[0].keyframes.scaleX.length, 'Delete remove o keyframe selecionado');

  console.log('5. Handles na prévia: girar, redimensionar, mover com ímã');
  await page.locator('[data-clip]').first().click({ position: { x: 20, y: 10 } });
  await h.seekTo(0.5);
  // Limpa keyframes de transformação para testar valores base.
  await page.getByText('Redefinir', { exact: true }).click();
  let it = await h.drawn(imgId);
  const top = { x: it.m[0] * 0 + it.m[2] * (-it.h / 2) + it.m[4], y: it.m[1] * 0 + it.m[3] * (-it.h / 2) + it.m[5] };
  const W = 1920;
  const u = W / (await page.getByTestId('preview-canvas').boundingBox()).width;
  const rotH = await h.frameToClient(top.x, top.y - 28 * u);
  await page.mouse.move(rotH.x, rotH.y);
  await page.mouse.down();
  const ctr = await h.frameToClient(it.m[4], it.m[5]);
  await page.mouse.move(ctr.x + 120, ctr.y, { steps: 6 });
  await page.mouse.up();
  st = await h.state();
  const rot = st.project.scenes[0].clips[0].transform.rotation;
  ok(Math.abs(rot - 90) < 3, `girou pela alça (rotação = ${rot}°)`);
  await h.setField('prop-rotation', 0);
  it = await h.drawn(imgId);
  const corner = await h.frameToClient(it.m[4] + it.w / 2 * it.m[0], it.m[5] + it.h / 2 * it.m[3]);
  await page.mouse.move(corner.x, corner.y);
  await page.mouse.down();
  await page.mouse.move(corner.x + 80, corner.y + 80, { steps: 6 });
  await page.mouse.up();
  st = await h.state();
  ok(st.project.scenes[0].clips[0].transform.scale > 110, `redimensionou pelo canto (escala = ${st.project.scenes[0].clips[0].transform.scale}%)`);
  await h.setField('prop-scale', 50);
  await h.setField('prop-x', -400);
  it = await h.drawn(imgId);
  const c1 = await h.frameToClient(it.m[4], it.m[5]);
  const target = await h.frameToClient(W / 2 + 4, it.m[5]);
  await page.mouse.move(c1.x, c1.y);
  await page.mouse.down();
  await page.mouse.move(target.x, target.y, { steps: 8 });
  await page.mouse.up();
  st = await h.state();
  ok(st.project.scenes[0].clips[0].transform.x === 0, `ímã alinhou ao centro (x = ${st.project.scenes[0].clips[0].transform.x})`);
  await page.getByTestId('align-top').click();
  it = await h.drawn(imgId);
  ok(Math.abs((it.m[5] - it.h / 2 * Math.abs(it.m[3]))) < 2, 'alinhar ao topo');
  await h.setField('prop-y', 0);

  console.log('6. Efeitos com keyframes');
  const hBefore = await h.canvasHash();
  await page.getByTestId('nav-effects').click();
  await page.getByTestId('panel-fx-glow').click();
  await page.getByTestId('panel-fx-rgbSplit').click();
  ok(await page.getByTestId('fx-glow').count() === 1 && await page.getByTestId('fx-rgbSplit').count() === 1, 'glow e RGB split no clipe');
  await page.waitForTimeout(100);
  ok(await h.canvasHash() !== hBefore, 'efeitos alteram a prévia');
  await h.seekTo(0);
  await page.getByTestId('fx-rgbSplit').locator('.kfbtn').first().click();
  await h.seekTo(3);
  await h.setField('fxp-rgbSplit-amount', 60);
  st = await h.state();
  const rs = st.project.scenes[0].clips[0].effects.find((e) => e.type === 'rgbSplit');
  ok(st.project.scenes[0].clips[0].keyframes[`fx.${rs.id}.amount`]?.length === 2, 'parâmetro de efeito com 2 keyframes');

  console.log('7. Câmera virtual');
  await page.getByTestId('cam-block').first().click();
  await page.getByTestId('campreset-zoomIn').click();
  ok(await page.getByTestId('cam-kf').count() === 2, 'preset Zoom In criou keyframes de câmera');
  await h.seekTo(0.01); const cA = await h.canvasHash();
  await h.seekTo(3.9); const cB = await h.canvasHash();
  ok(cA !== cB, 'câmera muda o quadro ao longo do tempo');
  await h.setField('cam-shake', 10);
  st = await h.state();
  ok(st.project.scenes[0].camera.transform.shake === 10, 'tremor de câmera editável');

  console.log('8. Partículas');
  await page.getByTestId('nav-particles').click();
  await page.getByTestId('add-particles-fire').click();
  st = await h.state();
  const fire = st.project.scenes[0].clips.find((c) => c.type === 'particles');
  ok(fire && fire.preset === 'fire', 'emissor de fogo adicionado');
  await h.seekTo(1); const p1 = await h.canvasHash();
  await h.seekTo(1.5); const p2 = await h.canvasHash();
  ok(p1 !== p2, 'partículas animam');
  await h.seekTo(1); ok(await h.canvasHash() === p1, 'partículas determinísticas (mesmo tempo = mesmo quadro)');
  await h.setField('pp-count', 400);
  st = await h.state();
  ok(st.project.scenes[0].clips.find((c) => c.type === 'particles').params.count === 400, 'quantidade editável');

  console.log('9. Texto: peso, espaçamento, gradiente, glitch');
  await page.getByTestId('nav-text').click();
  await page.getByTestId('new-text').fill('MOTION');
  await page.getByTestId('add-text-titulo').click();
  await page.getByTestId('text-weight').selectOption('900');
  await h.setField('prop-text-letterSpacing', 12);
  await page.getByTestId('text-gradient').check();
  await page.getByTestId('anim-in').selectOption('glitch');
  st = await h.state();
  const txt = st.project.scenes[0].clips.find((c) => c.type === 'text');
  ok(txt.style.weight === 900 && txt.style.letterSpacing === 12 && txt.style.gradient.enabled && txt.anim.in === 'glitch', 'estilo e animação do texto aplicados');

  console.log('10. Cena 2 com transição Dissolve');
  await page.getByTestId('nav-scenes').click();
  await page.getByTestId('btn-add-scene').click();
  st = await h.state();
  const s2 = st.project.scenes[1];
  await page.getByTestId('transition-type').selectOption('dissolve');
  await h.seekTo(3.99); const tA = await h.canvasHash();
  await h.seekTo(4.25); const tM = await h.canvasHash();
  await h.seekTo(4.6); const tB = await h.canvasHash();
  ok(tM !== tA && tM !== tB, 'quadro no meio da transição é uma mistura');
  ok((await h.state()).project.scenes[1].transition.type === 'dissolve', 'transição salva na cena 2');

  console.log('11. Camadas');
  await page.getByTestId('trackhead-particles').locator('.tname').click();
  await h.setField('layer-opacity', 50);
  await page.getByTestId('layer-duplicate').click();
  st = await h.state();
  ok(st.project.tracks.filter((t) => t.kind === 'particles').length === 2, 'camada duplicada');
  ok(st.project.scenes[0].clips.filter((c) => c.type === 'particles').length === 2, 'clipes da camada duplicados');
  await page.keyboard.press('Control+z');
  st = await h.state();
  ok(st.project.tracks.filter((t) => t.kind === 'particles').length === 1, 'Ctrl+Z desfez a duplicação');
  await page.screenshot({ path: path.join(shots, 'fase2-editor.png') });

  console.log('12. Salvar, reabrir e exportar');
  await page.keyboard.press('Control+s');
  await page.getByTestId('saveas-name').fill('Fase 2');
  await page.getByTestId('saveas-confirm').click();
  await page.waitForFunction(() => document.querySelector('[data-testid=save-status]').textContent.startsWith('Salvo'));
  const saved = JSON.parse(fs.readFileSync(path.join(home, 'Projetos', 'Fase 2.rafa'), 'utf8'));
  ok(saved.version === 3 && saved.scenes[0].camera.keyframes.zoom?.length === 2 && saved.scenes[0].clips[0].effects.length === 2 && saved.metadata.stats?.scenes === 2, 'formato v3 salvo com câmera, efeitos e estatísticas');
  await page.reload();
  await page.waitForSelector('.loading', { state: 'detached' });
  if (await page.getByTestId('recovery-dialog').count()) await page.getByText('Descartar').click();
  await page.getByTestId('btn-open').click();
  await page.getByTestId('open-item').first().click();
  await page.waitForFunction(() => window.rafaDebug.getState().project.name === 'Fase 2');
  st = await h.state();
  ok(st.project.scenes.length === 2 && st.project.scenes[0].clips.length === 3, 'reaberto com 2 cenas e 3 clipes');

  await page.getByTestId('btn-export').click();
  await page.getByTestId('export-start').click();
  await page.getByTestId('export-done').waitFor({ timeout: 240000 });
  const out = (await page.getByTestId('export-path').textContent()).trim();
  const pr = ffprobe(out);
  const v = pr.streams.find((s) => s.codec_type === 'video');
  ok(v.codec_name === 'h264' && v.width === 1920 && v.height === 1080, `MP4 ${v.width}x${v.height} ${v.codec_name}`);
  ok(Math.abs(Number(pr.format.duration) - 8) < 0.15, `duração ${Number(pr.format.duration).toFixed(2)}s`);
  const f0 = frameAt(out, 0.05, path.join(shots, 'p2-0.png'));
  const f3 = frameAt(out, 3.8, path.join(shots, 'p2-3.8.png'));
  const fT = frameAt(out, 4.25, path.join(shots, 'p2-transicao.png'));
  frameAt(out, 5, path.join(shots, 'p2-cena2.png'));
  const l0 = meanLuma(f0), l3 = meanLuma(f3), lT = meanLuma(fT);
  ok(l0 !== l3, `exportação reflete câmera/partículas (luma ${l0.toFixed(1)} → ${l3.toFixed(1)})`);
  ok(lT > 0, `quadro de transição renderizado (luma ${lT.toFixed(1)})`);
  ok(app.errors.length === 0, 'sem erros no console' + (app.errors.length ? ': ' + app.errors.slice(0, 3).join(' | ') : ''));
} catch (e) {
  fail();
  console.error('ERRO:', e);
  await page.screenshot({ path: path.join(shots, 'erro-p2.png') }).catch(() => {});
} finally {
  await app.close();
}
console.log(count() ? `\n${count()} falha(s)` : '\nTodos os testes da Fase 2 passaram.');
process.exit(count() ? 1 : 0);
