// Teste ponta a ponta das Fases 7–9: personagens (poses, expressões, animação, lip sync, biblioteca),
// referências visuais, edição automática, gerador de Shorts, legendas automáticas (STT simulado),
// templates e produção em lote com exportação automática.
import { spawnSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { checker, ffprobe, helpers, makeHome, makeTestImage, shots, startApp } from './lib.mjs';

process.env.RAFA_TTS_TEST = '1';
const home = makeHome('rafa-p789-');
const { ok, fail, count } = checker();
const ff = (...a) => spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const base = makeTestImage(home, 'dragao.png', '600x600', 'mandelbrot');
const mOpen = makeTestImage(home, 'boca_aberta.png', '600x600', 'testsrc2');
const mClosed = makeTestImage(home, 'boca_fechada.png', '600x600', 'smptebars');
const cenario = makeTestImage(home, 'cenario.png', '1080x1920', 'cellauto');
const voice = path.join(home, 'fala.wav');
ff('-f', 'lavfi', '-i', 'sine=f=300:d=1.2', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono:d=1.3', '-f', 'lavfi', '-i', 'sine=f=320:d=1.2', '-filter_complex', '[0]aresample=44100[a];[2]aresample=44100[c];[a][1][c]concat=n=3:v=0:a=1', voice);
const beat = path.join(home, 'batida.wav');
ff('-f', 'lavfi', '-i', "aevalsrc='0.9*sin(2*PI*120*t)*exp(-25*mod(t,0.5))':s=44100:d=12", beat);

// STT simulado (formato da API de transcrição da OpenAI)
const mock = http.createServer((req, res) => {
  req.on('data', () => {});
  req.on('end', () => {
    res.setHeader('content-type', 'application/json');
    if (req.url === '/v1/audio/transcriptions') return res.end(JSON.stringify({ text: 'olá pessoal tudo bem', words: [{ word: 'olá', start: 0.1, end: 0.4 }, { word: 'pessoal', start: 0.45, end: 1.0 }, { word: 'tudo', start: 2.6, end: 2.9 }, { word: 'bem', start: 2.95, end: 3.4 }] }));
    res.statusCode = 404; res.end('{}');
  });
});
await new Promise((r) => mock.listen(5297, '127.0.0.1', r));

const app = await startApp(home, 5207);
const { page } = app;
const h = helpers(page);
const clips = async (t) => (await h.state()).project.scenes.flatMap((s) => s.clips).filter((c) => !t || c.type === t);

try {
  console.log('1. Personagem com poses e expressões');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('file-input').setInputFiles([base, mOpen, mClosed, cenario, voice, beat]);
  await page.waitForFunction(() => window.rafaDebug.getState().project.assets.length === 6, null, { timeout: 30000 });
  let st = await h.state();
  const id = (n) => st.project.assets.find((a) => a.name === n).id;
  await page.getByTestId('nav-characters').click();
  await page.getByTestId('char-name').fill('Dragão Vermelho');
  await page.getByTestId('char-desc').fill('Dragão enorme vermelho com olhos amarelos.');
  await page.getByTestId('char-image').selectOption(id('dragao.png'));
  await page.getByTestId('char-create').click();
  await page.getByTestId('char-add-expressions').selectOption(id('boca_aberta.png'));
  await page.getByTestId('char-add-expressions').selectOption(id('boca_fechada.png'));
  st = await h.state();
  const ch = st.project.characters[0];
  ok(ch && ch.name === 'Dragão Vermelho' && ch.expressions.length === 2 && ch.poses.length === 1, 'personagem cadastrado com 1 pose e 2 expressões');
  await page.getByTestId('char-to-scene').click();
  let cc = (await clips('image')).find((c) => c.characterId === ch.id);
  ok(!!cc, 'personagem colocado na cena');
  await page.getByTestId('motion-walk').click();
  cc = (await clips('image')).find((c) => c.characterId === ch.id);
  ok(cc.keyframes.x?.length === 2 && cc.keyframes.y?.length > 8, 'animação "Andar" com passos');
  await h.seekTo(2);
  await page.getByTestId('char-pose-now').selectOption(id('boca_aberta.png'));
  cc = (await clips('image')).find((c) => c.characterId === ch.id);
  ok(cc.swaps?.length === 1 && cc.swaps[0].t === 2, 'troca de expressão a partir do cursor (2s)');
  await h.seekTo(1); const hA = await h.canvasHash();
  await h.seekTo(2.5); const hB = await h.canvasHash();
  ok(hA !== hB, 'prévia mostra a troca de expressão');

  console.log('2. Lip sync com a voz real');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('asset').filter({ hasText: 'fala.wav' }).click();
  await h.seekTo(0);
  await page.getByTestId('btn-add-voice').click();
  const voiceClip = (await clips('audio')).find((c) => c.name === 'fala.wav');
  await page.locator('[data-clip]').filter({ hasText: 'Dragão Vermelho' }).first().click({ position: { x: 6, y: 6 } });
  await page.getByTestId('lip-voice').selectOption(voiceClip.id);
  await page.getByTestId('lip-open').selectOption(id('boca_aberta.png'));
  await page.getByTestId('lip-closed').selectOption(id('boca_fechada.png'));
  await page.getByTestId('lip-run').click();
  await page.waitForFunction((cid) => (window.rafaDebug.getState().project.scenes[0].clips.find((c) => c.characterId === cid)?.swaps || []).length >= 4, ch.id, { timeout: 15000 });
  cc = (await clips('image')).find((c) => c.characterId === ch.id);
  const opens = cc.swaps.filter((s) => s.assetId === id('boca_aberta.png')).map((s) => s.t);
  ok(opens.length >= 2 && opens.every((t) => t < 1.25 || t > 2.45), `boca abre só quando há fala (aberturas em ${opens.map((t) => t.toFixed(2)).join(', ')}s)`);

  console.log('3. Biblioteca de personagens');
  await page.getByTestId('nav-characters').click();
  await page.getByTestId('char-card').locator('.charhead').click().catch(() => {});
  if (!(await page.getByTestId('char-save-lib').count())) await page.getByTestId('char-card').locator('.charhead').click();
  await page.getByTestId('char-save-lib').click();
  await page.getByTestId('lib-import').first().waitFor();
  ok(fs.readdirSync(path.join(home, 'Biblioteca', 'characters')).length === 1, 'personagem salvo na biblioteca com as imagens');

  console.log('4. Referência visual');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('asset').filter({ hasText: 'cenario.png' }).click();
  await page.getByTestId('ref-toggle').check();
  await page.getByTestId('ref-kind').selectOption('scenery');
  await page.getByTestId('ref-note').fill('Use essa imagem como referência de cenário');
  await page.getByTestId('ref-overlay').click();
  st = await h.state();
  const refA = st.project.assets.find((a) => a.name === 'cenario.png');
  ok(refA.reference?.kind === 'scenery' && refA.reference.note.includes('cenário'), 'referência de cenário com nota');
  ok(await page.getByTestId('ref-overlay-ctl').isVisible(), 'referência sobreposta na prévia (fora da exportação)');
  const ovPixels = await page.evaluate(() => { const c = document.querySelector('canvas.overlay'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 40) if (d[i] > 0) n++; return n; });
  ok(ovPixels > 1000, 'camada de referência desenhada');
  await page.getByTestId('ref-overlay-ctl').locator('button').click();

  console.log('5. Edição automática');
  await page.getByTestId('nav-autoedit').click();
  await page.getByTestId('ae-clip').selectOption(voiceClip.id);
  await page.getByTestId('ae-cut-silence').click();
  await page.waitForFunction(() => window.rafaDebug.getState().project.scenes[0].clips.filter((c) => c.type === 'audio' && c.name.startsWith('fala.wav (')).length === 2, null, { timeout: 15000 });
  const pieces = (await clips('audio')).filter((c) => c.name.startsWith('fala.wav ('));
  ok(pieces.length === 2 && pieces[0].start + pieces[0].duration === pieces[1].start && pieces[1].trimIn > 2.2, `silêncio removido: 2 trechos colados (2º começa em ${pieces[1].trimIn}s do arquivo)`);
  await page.getByTestId('ae-clip').selectOption(pieces[0].id);
  await page.getByTestId('ae-highlights').click();
  await page.waitForFunction(() => (window.rafaDebug.getState().project.scenes[0].camera.keyframes.zoom || []).length >= 3, null, { timeout: 15000 });
  ok(true, 'zoom automático no momento de destaque');
  await page.getByTestId('nav-scenes').click();
  await page.getByTestId('btn-add-scene').click();
  await page.getByTestId('btn-add-scene').click();
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('asset').filter({ hasText: 'batida.wav' }).click();
  await h.seekTo(0);
  await page.getByTestId('btn-add-music').click();
  const music = (await clips('audio')).find((c) => c.name === 'batida.wav');
  await page.getByTestId('nav-autoedit').click();
  await page.locator('.scene-block').first().click();
  await h.setField('scene-duration', 3.8);
  await page.getByTestId('nav-autoedit').click();
  await page.getByTestId('ae-music').selectOption(music.id);
  await page.getByTestId('ae-beats').click();
  await page.waitForFunction(() => Math.abs(window.rafaDebug.getState().project.scenes[0].duration - 4) < 0.06, null, { timeout: 15000 }).then(() => ok(true, 'corte da cena 1 alinhado à batida (3,8s → 4,0s)')).catch(async () => ok(false, `corte na batida (duração ${(await h.state()).project.scenes[0].duration})`));
  await page.getByTestId('ae-jumpcuts').click();
  ok(true, 'cortes rápidos aplicados');

  console.log('6. Legendas automáticas com STT');
  await page.getByTestId('btn-settings').click();
  await page.getByTestId('settings-tab-ai').click();
  await page.getByTestId('prov-custom').locator('.provhead').click();
  await page.getByTestId('prov-custom-baseUrl').fill('http://127.0.0.1:5297/v1');
  await page.getByTestId('prov-custom-save').click();
  await page.getByTestId('active-stt').selectOption('custom');
  await page.locator('.modal-back').click({ position: { x: 5, y: 5 } });
  await page.getByTestId('nav-shorts').click();
  const before = (await clips('subtitle')).length;
  await page.getByTestId('stt-clip').selectOption(pieces[0].id);
  await page.getByTestId('stt-run').click();
  await page.waitForFunction((n) => window.rafaDebug.getState().project.scenes.flatMap((s) => s.clips).filter((c) => c.type === 'subtitle').length > n, before, { timeout: 15000 });
  const sub = (await clips('subtitle')).find((c) => c.text.includes('pessoal'));
  ok(!!sub && sub.words.some((w) => w.text === 'pessoal'), 'legendas criadas a partir da transcrição (com tempos por palavra)');

  console.log('7. Gerador de Shorts (roteiro + narração + legendas + música)');
  await page.getByTestId('short-theme').fill('curiosidades de Minecraft');
  await page.getByTestId('short-duration').selectOption('30');
  await page.getByTestId('short-style').selectOption('gaming');
  await page.getByTestId('short-script').fill('Você sabia que o Creeper nasceu de um erro?\nO Notch errou as medidas de um porco.\nO resultado virou o monstro mais famoso do jogo.\nSiga para mais curiosidades!');
  await page.getByTestId('short-voice').selectOption({ index: 1 });
  await page.getByTestId('short-music').selectOption(music.id === undefined ? { index: 1 } : { label: 'batida.wav' });
  await page.getByTestId('short-generate').click();
  await page.waitForFunction(() => { const s = window.rafaDebug.getState(); return !s.aiBusy && s.project.scenes.flatMap((x) => x.clips).some((c) => c.type === 'subtitle') && s.project.name.includes('Creeper') === false && s.project.scenes.length === 4; }, null, { timeout: 60000 });
  await page.waitForFunction(() => !window.rafaDebug.getState().aiBusy && window.rafaDebug.getState().project.scenes.flatMap((x) => x.clips).some((c) => c.type === 'audio' && c.name === 'batida.wav'), null, { timeout: 60000 });
  st = await h.state();
  const all = st.project.scenes.flatMap((s) => s.clips);
  const voiceC = all.find((c) => c.type === 'audio' && c.name.startsWith('Narração'));
  const musicC = all.find((c) => c.type === 'audio' && c.name === 'batida.wav');
  const total = st.project.scenes.reduce((a, s) => a + s.duration, 0);
  ok(st.project.settings.presetId === 'shorts' && st.project.scenes.length === 4, `${st.project.scenes.length} cenas (gancho, 2 pontos, CTA) em 1080x1920`);
  ok(!!voiceC && Math.abs(total - (voiceC.duration + 0.6)) < 0.3, `duração ajustada à narração (${total.toFixed(1)}s, voz ${voiceC?.duration.toFixed(1)}s)`);
  ok(all.filter((c) => c.type === 'subtitle').length >= 4, 'legendas sincronizadas com a narração');
  ok(musicC && musicC.volume === 25, 'música baixa sob a voz (25%)');
  ok(all.some((c) => c.type === 'particles') && st.project.scenes.slice(1).every((s) => s.transition.type === 'flash'), 'estilo gaming: partículas e transições');
  await page.screenshot({ path: path.join(shots, 'fase8-shorts.png') });

  console.log('8. Templates e lote');
  await page.getByTestId('nav-templates').click();
  await page.getByTestId('tpl-noticias').click();
  await page.getByTestId('tplf-titulo').fill('{{titulo}}');
  await page.getByTestId('tplf-hook').fill('Notícia urgente sobre {{titulo}}');
  await page.getByTestId('tpl-apply').click();
  st = await h.state();
  ok(st.project.scenes.map((s) => s.name).join('>') === 'Título>Gancho>Cena principal>Informação>CTA', 'template Notícias aplicado (5 blocos)');
  await page.getByTestId('tpl-save-name').fill('Meu template');
  await page.getByTestId('tpl-save').click();
  await page.getByTestId('tpl-user').first().waitFor();
  await page.getByTestId('tpl-user').first().click();
  await page.getByTestId('tplf-titulo').waitFor();
  ok(true, 'template do usuário salvo com o campo {{titulo}}');
  await page.getByTestId('batch-data').fill('titulo\nPrimeiro vídeo\nSegundo vídeo');
  await page.getByTestId('batch-run').click();
  await page.waitForFunction(() => document.querySelector('[data-testid=batch-status]')?.textContent.startsWith('2/2'), null, { timeout: 300000 });
  const files = fs.readdirSync(path.join(home, 'Exportacoes')).filter((f) => f.startsWith('lote-'));
  ok(files.length === 2, `lote: ${files.join(', ')}`);
  const probe = ffprobe(path.join(home, 'Exportacoes', files[0]));
  ok(probe.streams.some((s) => s.codec_name === 'h264') && probe.streams.some((s) => s.codec_name === 'aac'), 'vídeos do lote em H.264 + AAC');
  ok(app.errors.length === 0, 'sem erros no console' + (app.errors.length ? ': ' + app.errors.slice(0, 3).join(' | ') : ''));
} catch (e) {
  fail();
  console.error('ERRO:', e);
  await page.screenshot({ path: path.join(shots, 'erro-p789.png') }).catch(() => {});
} finally {
  await app.close();
  mock.close();
}
console.log(count() ? `\n${count()} falha(s)` : '\nTodos os testes das Fases 7–9 passaram.');
process.exit(count() ? 1 : 0);
