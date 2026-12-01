// Teste ponta a ponta da Fase 3: vídeo, áudio (waveform, fades, volume), legendas (sincronizadas, SRT, TTS),
// conversão AVI, fila/histórico de exportação e exportação em 1920x1080, 1080x1920, 1080x1080 e 4K com AAC.
import { spawnSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { checker, ffprobe, frameAt, helpers, makeHome, shots, startApp } from './lib.mjs';

process.env.RAFA_TTS_TEST = '1'; // duplo de teste do TTS (gera um tom), pois este ambiente não tem mecanismo de voz
const home = makeHome('rafa-p3-');
const { ok, fail, count } = checker();
const ff = (...a) => spawnSync('ffmpeg', ['-y', '-loglevel', 'error', ...a]);
const media = path.join(home, 'midia');
fs.mkdirSync(media);
const vid = path.join(media, 'clipe.mp4');
ff('-f', 'lavfi', '-i', 'testsrc2=s=640x360:d=6:r=30', '-f', 'lavfi', '-i', 'sine=f=660:d=6', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', vid);
const avi = path.join(media, 'antigo.avi');
ff('-f', 'lavfi', '-i', 'smptebars=s=320x240:d=2:r=25', '-c:v', 'mpeg4', avi);
const music = path.join(media, 'musica.mp3');
ff('-f', 'lavfi', '-i', 'sine=f=440:d=10', '-f', 'lavfi', '-i', 'sine=f=554:d=10', '-filter_complex', 'amix=inputs=2', '-c:a', 'libmp3lame', music);
const voice = path.join(media, 'voz.wav');
ff('-f', 'lavfi', '-i', 'sine=f=300:d=1.5', '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=mono:d=1.5', '-f', 'lavfi', '-i', 'sine=f=350:d=1.5', '-filter_complex', '[0]aresample=44100[a];[2]aresample=44100[c];[a][1][c]concat=n=3:v=0:a=1', voice);
const srt = path.join(media, 'legendas.srt');
fs.writeFileSync(srt, '1\n00:00:00,500 --> 00:00:01,800\nLegenda importada\n\n2\n00:00:02,000 --> 00:00:03,000\nDo arquivo SRT\n');

const app = await startApp(home, 5203);
const { page } = app;
const h = helpers(page);
const clips = async (type) => (await h.state()).project.scenes.flatMap((s) => s.clips).filter((c) => !type || c.type === type);

try {
  console.log('1. Importar vídeo, AVI, música, voz e SRT');
  await h.newProject('Fase 3', 'tiktok');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('file-input').setInputFiles([vid, avi, music, voice]);
  await page.waitForFunction(() => window.rafaDebug.getState().project.assets.length === 4, null, { timeout: 60000 });
  let st = await h.state();
  const A = Object.fromEntries(st.project.assets.map((a) => [a.name, a]));
  ok(A['clipe.mp4'].duration > 5.9 && A['clipe.mp4'].width === 640, `vídeo importado (${A['clipe.mp4'].duration?.toFixed(2)}s, ${A['clipe.mp4'].width}x${A['clipe.mp4'].height})`);
  ok(A['antigo.avi'].mime === 'video/mp4' && A['antigo.avi'].duration > 1.9 && /-conv\.mp4$/.test(A['antigo.avi'].file), 'AVI convertido para MP4 pelo FFmpeg');
  ok(A['musica.mp3'].kind === 'audio' && A['musica.mp3'].duration > 9.9, 'MP3 importado');
  await page.getByTestId('file-input').setInputFiles(srt);
  await page.waitForTimeout(400);
  ok((await clips('subtitle')).length === 2, 'SRT importado como 2 legendas');

  console.log('2. Vídeo na timeline: velocidade, início, corte, crop');
  await page.getByTestId('asset').filter({ hasText: 'clipe.mp4' }).click();
  await page.getByTestId('btn-add-to-timeline').click();
  let v = (await clips('video'))[0];
  ok(v && v.duration === 4, `clipe de vídeo criado (${v?.duration}s, limitado à cena)`);
  await h.setField('video-trimin', 1);
  await h.setField('video-speed', 1.5);
  await h.seekTo(1); await page.waitForTimeout(300);
  const vh1 = await h.canvasHash();
  await h.seekTo(2.5); await page.waitForTimeout(300);
  ok(vh1 !== await h.canvasHash(), 'prévia mostra quadros diferentes do vídeo');
  await page.locator('[data-clip]').filter({ hasText: 'clipe.mp4' }).click({ position: { x: 10, y: 8 } });
  await h.seekTo(2);
  await page.locator('body').press('Control+b');
  const vids = await clips('video');
  ok(vids.length === 2 && Math.abs(vids[1].trimIn - 4) < 0.01, `vídeo cortado; 2ª parte começa em ${vids[1].trimIn}s do arquivo`);

  console.log('3. Música com waveform, fade e volume');
  await page.getByTestId('asset').filter({ hasText: 'musica.mp3' }).click();
  await h.seekTo(0);
  await page.getByTestId('btn-add-music').click();
  const mus = (await clips('audio'))[0];
  ok(mus && mus.duration === 4, `música na faixa de música (${mus?.duration}s — o projeto tem 4s)`);
  await page.waitForFunction(() => {
    const c = document.querySelector('[data-testid=waveform]');
    if (!c || !c.width) return false;
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    return n > 100;
  }, null, { timeout: 15000 }).then(() => ok(true, 'waveform desenhado a partir do áudio real')).catch(() => ok(false, 'waveform desenhado'));
  await h.setField('audio-fadein', 0.5);
  await h.setField('audio-fadeout', 1);
  await h.setField('prop-volume', 70);
  st = await h.state();
  const m2 = st.project.scenes[0].clips.find((c) => c.type === 'audio');
  ok(m2.fadeIn === 0.5 && m2.fadeOut === 1 && m2.volume === 70, 'fade in/out e volume aplicados');

  console.log('4. Cena 2 e música atravessando cenas');
  await page.getByTestId('nav-scenes').click();
  await page.getByTestId('btn-add-scene').click();
  await page.locator('[data-clip]').filter({ hasText: 'musica.mp3' }).click({ position: { x: 30, y: 30 } });
  const musEl = page.locator('[data-clip]').filter({ hasText: 'musica.mp3' });
  const mb = await musEl.boundingBox();
  await page.mouse.move(mb.x + mb.width - 3, mb.y + mb.height / 2);
  await page.mouse.down();
  await page.mouse.move(mb.x + mb.width + 200, mb.y + mb.height / 2, { steps: 6 });
  await page.mouse.up();
  const m3 = (await clips('audio'))[0];
  ok(m3.duration > 6, `música estendida para a cena 2 (${m3.duration}s)`);

  console.log('5. Reprodução com áudio');
  await h.seekTo(0);
  await page.getByTestId('btn-play').click();
  await page.waitForTimeout(1200);
  await page.keyboard.press('Space');
  st = await h.state();
  ok(st.time > 0.7 && st.time < 2, `reprodução avançou para ${st.time.toFixed(2)}s com o relógio do áudio`);

  console.log('6. Voz + legendas sincronizadas com a fala');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('asset').filter({ hasText: 'voz.wav' }).click();
  await h.seekTo(4);
  await page.getByTestId('btn-add-voice').click();
  const vz = (await clips('audio')).find((c) => c.name === 'voz.wav');
  ok(!!vz, 'narração na faixa de voz');
  await page.getByTestId('nav-captions').click();
  await page.getByTestId('caption-script').fill('Primeira parte da fala aqui. Segunda parte depois do silêncio.');
  await page.getByTestId('caption-mode').selectOption('audio:' + vz.id);
  await page.getByTestId('caption-generate').click();
  await page.waitForFunction(() => window.rafaDebug.getState().project.scenes[1].clips.filter((c) => c.type === 'subtitle').length >= 2, null, { timeout: 20000 });
  st = await h.state();
  const caps = st.project.scenes[1].clips.filter((c) => c.type === 'subtitle');
  const allWords = caps.flatMap((c) => c.words.map((w) => ({ s: 4 + c.start + w.start })));
  const inSilence = allWords.filter((w) => w.s > 4 + 1.55 && w.s < 4 + 2.95);
  ok(caps.length >= 2 && inSilence.length === 0, `${caps.length} legendas sincronizadas; nenhuma palavra começa no silêncio (1,5–3,0s da voz)`);
  await page.locator('[data-clip]').filter({ hasText: 'Primeira' }).first().click({ position: { x: 8, y: 8 } });
  await page.getByTestId('capstyle-tiktok').click();
  await page.getByTestId('caption-anim').selectOption('karaoke');
  st = await h.state();
  const c1 = st.project.scenes[1].clips.find((c) => c.type === 'subtitle' && c.text.startsWith('Primeira'));
  ok(c1.captionStyle === 'tiktok' && c1.captionAnim === 'karaoke', 'estilo TikTok + karaokê');

  console.log('7. Narração TTS com legendas');
  await page.getByTestId('nav-audio').click();
  await page.getByTestId('tts-text').fill('Hoje vamos descobrir fatos sobre o oceano');
  await h.seekTo(0.2);
  await page.getByTestId('tts-generate').click();
  await page.waitForFunction(() => window.rafaDebug.getState().project.assets.some((a) => (a.source || '').startsWith('tts')), null, { timeout: 20000 });
  await page.waitForFunction(() => window.rafaDebug.getState().project.scenes[0].clips.some((c) => c.type === 'subtitle' && c.text.includes('oceano')), null, { timeout: 20000 }).catch(() => {});
  st = await h.state();
  ok(st.project.assets.some((a) => a.source === 'tts:test'), 'arquivo de narração gerado e importado');
  ok(st.project.scenes[0].clips.some((c) => c.type === 'subtitle' && c.text.includes('oceano')), 'legendas da narração criadas');
  await page.screenshot({ path: path.join(shots, 'fase3-editor.png') });

  console.log('8. Desfazer e salvar');
  const before = (await clips()).length;
  await page.locator('body').press('Control+z');
  ok((await clips()).length < before, 'Ctrl+Z desfaz a geração de legendas');
  await page.locator('body').press('Control+Shift+z');
  ok((await clips()).length === before, 'Ctrl+Shift+Z refaz');
  await page.keyboard.press('Control+s');
  await page.getByTestId('saveas-name').fill('Fase 3');
  await page.getByTestId('saveas-confirm').click();
  await page.waitForFunction(() => document.querySelector('[data-testid=save-status]').textContent.startsWith('Salvo'));

  console.log('9. Fila de exportação com áudio');
  await page.getByTestId('btn-export').click();
  await page.getByTestId('export-resolution').selectOption('0.5');
  await page.getByTestId('export-enqueue').click();
  await page.getByTestId('btn-export').click();
  await page.getByTestId('export-start').click();
  await page.getByTestId('export-done').waitFor({ timeout: 300000 });
  const out = (await page.getByTestId('export-path').textContent()).trim();
  const pr = ffprobe(out);
  const vs = pr.streams.find((s) => s.codec_type === 'video'), as = pr.streams.find((s) => s.codec_type === 'audio');
  ok(vs.width === 1080 && vs.height === 1920 && vs.codec_name === 'h264', `vídeo ${vs.width}x${vs.height} h264`);
  ok(as && as.codec_name === 'aac' && as.sample_rate === '48000', 'áudio AAC 48 kHz');
  const vol = spawnSync('ffmpeg', ['-hide_banner', '-i', out, '-af', 'volumedetect', '-vn', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const mean = Number(/mean_volume: (-?[\d.]+)/.exec(vol)?.[1] ?? -99);
  ok(mean > -40, `mixagem com som real (volume médio ${mean} dB)`);
  frameAt(out, 1.0, path.join(shots, 'p3-video.png'));
  frameAt(out, 5.2, path.join(shots, 'p3-legenda.png'));
  await page.getByText('Fechar', { exact: true }).click();
  await page.getByTestId('btn-queue').click();
  await page.waitForFunction(() => [...document.querySelectorAll('[data-testid=queue-item] .qstatus')].filter((e) => e.textContent === 'Concluído').length === 2, null, { timeout: 300000 });
  ok(await page.getByTestId('queue-item').count() === 2, '2 trabalhos na fila, ambos concluídos');
  await page.waitForFunction(() => document.querySelectorAll('[data-testid=export-history] .hitem').length >= 2);
  ok(true, 'histórico registrado');
  await page.getByText('Fechar', { exact: true }).click();

  console.log('10. Exportações de formato (1920x1080, 1080x1920, 1080x1080, 3840x2160)');
  await h.newProject('Formatos', 'youtube');
  await page.getByTestId('nav-text').click();
  await page.getByTestId('new-text').fill('RAFA STUDIO');
  await page.getByTestId('add-text-titulo').click();
  await page.getByTestId('nav-scenes').click();
  await page.locator('.scene-block').first().click();
  await h.setField('scene-duration', 1.5);
  for (const [preset, W, H] of [['youtube', 1920, 1080], ['tiktok', 1080, 1920], ['square', 1080, 1080], ['youtube4k', 3840, 2160]]) {
    await page.getByTestId('btn-export').click();
    await page.getByTestId('export-preset-' + preset).click();
    await page.getByTestId('export-name').fill('formato-' + preset);
    await page.getByTestId('export-start').click();
    await page.getByTestId('export-done').waitFor({ timeout: 300000 });
    const f = (await page.getByTestId('export-path').textContent()).trim();
    const p2 = ffprobe(f);
    const v2 = p2.streams.find((s) => s.codec_type === 'video'), a2 = p2.streams.find((s) => s.codec_type === 'audio');
    const dec = spawnSync('ffmpeg', ['-v', 'error', '-i', f, '-f', 'null', '-'], { encoding: 'utf8' });
    ok(v2.width === W && v2.height === H && v2.codec_name === 'h264' && a2?.codec_name === 'aac' && dec.status === 0 && !dec.stderr.trim(), `${W}x${H}: H.264 + AAC, reproduz sem erros`);
    await page.getByText('Fechar', { exact: true }).click();
  }
  ok(app.errors.length === 0, 'sem erros no console' + (app.errors.length ? ': ' + app.errors.slice(0, 3).join(' | ') : ''));
} catch (e) {
  fail();
  console.error('ERRO:', e);
  await page.screenshot({ path: path.join(shots, 'erro-p3.png') }).catch(() => {});
} finally {
  await app.close();
}
console.log(count() ? `\n${count()} falha(s)` : '\nTodos os testes da Fase 3 passaram.');
process.exit(count() ? 1 : 0);
