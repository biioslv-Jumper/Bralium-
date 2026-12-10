// Teste ponta a ponta do RAFA MEET com navegadores separados (computador + celular), WebRTC real,
// câmera/microfone simulados do Chrome, compartilhamento de tela, chat, organizador, reconexão e limites.
import { chromium, devices } from 'playwright';
import { spawn, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { checker, root, shots } from './lib.mjs';

const { ok, fail, count } = checker();
spawnSync(process.execPath, [path.join(root, 'scripts/build.mjs'), '--target=browser'], { stdio: 'inherit' });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'meet-'));
const PORT = 5181, BASE = `http://127.0.0.1:${PORT}`;
const env = { ...process.env, MEET_PORT: String(PORT), MEET_DB: path.join(tmp, 'db.json'), MEET_JWT_SECRET: 'teste-segredo-local' };
let srv;
const startServer = async () => {
  srv = spawn(process.execPath, [path.join(root, 'meet-server/server.js')], { env, stdio: 'pipe' });
  srv.stderr.on('data', (d) => process.stderr.write(d));
  await new Promise((r) => srv.stdout.on('data', (d) => d.toString().includes('Rafa Meet local') && r()));
};
await startServer();

const FLAGS = ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--auto-select-desktop-capture-source=Entire screen', '--enable-usermedia-screen-capturing', '--allow-http-screen-capture'];
const launch = (flags = FLAGS) => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: flags });
const bA = await launch(), bB = await launch(), bC = await launch();
const A = await (await bA.newContext({ viewport: { width: 1400, height: 860 }, permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'] })).newPage();
const B = await (await bB.newContext({ ...devices['Pixel 7'], permissions: ['camera', 'microphone'] })).newPage();
const C = await (await bC.newContext({ viewport: { width: 1200, height: 800 }, permissions: ['camera', 'microphone'] })).newPage();
const errs = [];
for (const [n, p] of [['A', A], ['B', B], ['C', C]]) p.on('pageerror', (e) => errs.push(`${n}: ${e.message}`));

/** Vídeo realmente tocando (quadros chegando) num quadro com o nome dado. */
const videoOk = (page, sel) => page.waitForFunction((sel) => {
  const v = document.querySelector(sel + ' video');
  return v && v.videoWidth > 0 && v.readyState >= 2 && !v.paused;
}, sel, { timeout: 35000 }).then(() => true, () => false);
const framesMoving = (page, sel) => page.evaluate(async (sel) => {
  const v = document.querySelector(sel + ' video');
  if (!v) return false;
  const grab = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d'); x.drawImage(v, 0, 0, 64, 36); return x.getImageData(0, 0, 64, 36).data.join(','); };
  const a = grab(); await new Promise((r) => setTimeout(r, 600)); return a !== grab();
}, sel);
/** Nível do áudio remoto recebido (o microfone falso do Chrome emite um bipe). */
const remoteAudioLevel = (page) => page.evaluate(async () => {
  const els = [...document.querySelectorAll('[data-testid=remote-audio]')];
  if (!els.length) return 0;
  const ctx = new AudioContext(); await ctx.resume();
  let best = 0;
  for (const el of els) {
    const an = ctx.createAnalyser(); an.fftSize = 2048;
    ctx.createMediaStreamSource(el.srcObject).connect(an);
    const buf = new Float32Array(2048);
    for (let i = 0; i < 12; i++) { await new Promise((r) => setTimeout(r, 100)); an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; best = Math.max(best, Math.sqrt(s / buf.length)); }
  }
  return best;
});
const peersConnected = (page, n) => page.waitForFunction((n) => { const m = window.meetDebug?.mesh; return m && [...m.peers.values()].filter((p) => p.pc.connectionState === 'connected').length >= n; }, n, { timeout: 25000 }).then(() => true, () => false);

try {
  console.log('1. Conta e criação de sala (computador)');
  await A.goto(BASE + '/meet');
  await A.getByTestId('create-btn').click();
  await A.getByTestId('auth-submit').waitFor();
  await A.getByRole('button', { name: 'Criar conta' }).first().click();
  await A.getByTestId('auth-name').fill('Rafa');
  await A.getByTestId('auth-email').fill('rafa@teste.com');
  await A.getByTestId('auth-pass').fill('senha-forte-123');
  await A.getByTestId('auth-submit').click();
  await A.getByTestId('profile-btn').waitFor();
  ok(true, 'cadastro e login');
  await A.getByTestId('create-btn').click();
  await A.getByTestId('room-name').fill('Reunião de teste');
  await A.getByTestId('room-create').click();
  await A.waitForURL(/\/room\/[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  const link = A.url();
  const roomId = link.split('/room/')[1];
  ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(roomId), 'ID de sala aleatório e difícil de adivinhar: ' + roomId);
  ok((await A.getByTestId('room-link').textContent()).endsWith('/room/' + roomId), 'link de convite gerado');
  ok(await videoOk(A, '.pv'), 'pré-visualização da câmera funcionando');
  await A.getByTestId('join-room').click();
  await A.getByTestId('call').waitFor();

  console.log('2. Convidado entra pelo link (celular)');
  await B.goto(link);
  await B.getByTestId('pre-name').fill('Bia');
  await B.getByTestId('join-room').click();
  await B.getByTestId('call').waitFor();
  ok(await peersConnected(A, 1) && await peersConnected(B, 1), 'conexão WebRTC estabelecida entre os dois');
  ok(await videoOk(A, '[data-testid=tile][data-name=Bia]'), 'A vê o vídeo de B');
  const bva = await videoOk(B, '[data-testid=tile][data-name=Rafa]');
  if (!bva) for (const [n, p] of [['A', A], ['B', B]]) console.log('   DIAG', n, await p.evaluate(() => { const m = window.meetDebug.mesh; return [...m.peers.values()].map((x) => `${x.pc.connectionState} sig=${x.pc.signalingState} polite=${x.polite} added=${x.tracksAdded} cam=${!!x.cam} ids=${JSON.stringify(x.streamIds)} streams=${[...(x._streams?.keys() || [])]} senders=${[...x.senders.keys()]} recv=${x.pc.getReceivers().map((r) => r.track.kind + ':' + r.track.readyState + ':' + (r.track.muted ? 'mudo' : 'som')).join(',')} trans=${x.pc.getTransceivers().map((t) => t.mid + ':' + t.currentDirection).join(',')}`).join(' | ') + ' camStream=' + m.camStream.id + ' tiles=' + [...document.querySelectorAll('[data-testid=tile]')].map((t) => t.dataset.name + ':' + !!t.querySelector('video') + ':' + (t.querySelector('video')?.videoWidth || 0) + ':' + (t.querySelector('video')?.paused)).join(','); }));
  ok(bva, 'B vê o vídeo de A');
  ok(await framesMoving(B, '[data-testid=tile][data-name=Rafa]'), 'os quadros do vídeo estão mudando (vídeo ao vivo)');
  const lvA = await remoteAudioLevel(A), lvB = await remoteAudioLevel(B);
  ok(lvA > 0.01 && lvB > 0.01, `áudio chegando nos dois lados (A ${lvA.toFixed(3)}, B ${lvB.toFixed(3)})`);
  await A.screenshot({ path: path.join(shots, 'meet-1-computador.png') });
  await B.screenshot({ path: path.join(shots, 'meet-1-celular.png') });

  console.log('3. Câmera/microfone liga-desliga');
  await B.getByTestId('btn-cam').tap();
  await A.waitForFunction(() => !document.querySelector('[data-testid=tile][data-name=Bia] video'), null, { timeout: 8000 });
  ok(true, 'B desliga a câmera → A vê o avatar no lugar');
  await B.getByTestId('btn-cam').tap();
  ok(await videoOk(A, '[data-testid=tile][data-name=Bia]'), 'B religa a câmera → vídeo volta');
  await B.getByTestId('btn-mic').tap();
  await A.waitForFunction(() => document.querySelector('[data-testid=tile][data-name=Bia] .mi.off'), null, { timeout: 8000 });
  ok(true, 'status de microfone desligado aparece para os outros');
  await B.getByTestId('btn-mic').tap();

  console.log('4. Compartilhamento de tela');
  await A.getByTestId('btn-screen').click();
  const shared = await B.waitForFunction(() => document.querySelector('[data-testid=tile-screen] video')?.videoWidth > 0, null, { timeout: 20000 }).then(() => true, () => false);
  if (!shared) {
    const why = await A.evaluate(() => document.querySelector('.toast')?.textContent || '');
    ok(false, 'B vê a tela de A' + (why ? ' — ' + why : ''));
  } else {
    ok(true, 'B vê a tela compartilhada de A');
    ok(/Rafa está compartilhando a tela/.test(await B.getByTestId('sharing-label').textContent()), 'mostra quem está compartilhando');
    ok(await B.locator('.stage.spot .big [data-testid=tile-screen]').count() === 1, 'tela em destaque, participantes na faixa lateral');
    ok(await videoOk(B, '[data-testid=tile][data-name=Rafa]'), 'câmera de A continua ativa durante o compartilhamento');
    await B.screenshot({ path: path.join(shots, 'meet-2-tela-celular.png') });
    await A.getByTestId('btn-screen').click();
    await B.waitForFunction(() => !document.querySelector('[data-testid=tile-screen]'), null, { timeout: 10000 });
    ok(true, 'parar o compartilhamento volta para a grade');
    // compartilhar de novo (antes, o vídeo podia ficar preto na segunda vez)
    await A.getByTestId('btn-screen').click();
    const notBlack = () => { const v = document.querySelector('[data-testid=tile-screen] video'); if (!v || !v.videoWidth || v.readyState < 2) return false; const c = document.createElement('canvas'); c.width = 32; c.height = 18; const g = c.getContext('2d'); g.drawImage(v, 0, 0, 32, 18); const d = g.getImageData(0, 0, 32, 18).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) > 6; };
    const again = await B.waitForFunction(notBlack, null, { timeout: 20000 }).then(() => true, () => false);
    const selfOk = await A.waitForFunction(notBlack, null, { timeout: 10000 }).then(() => true, () => false);
    ok(again && selfOk, 'compartilhar de novo: imagem aparece (não preta) para B e na prévia de A');
    // diagnóstico: VP8 na tela e números de envio/recebimento
    await A.getByTestId('btn-settings').click();
    await A.getByTestId('btn-diag').click();
    await A.getByTestId('diag-out').waitFor();
    const diagTxt = await A.evaluate(() => navigator.clipboard.readText().catch(() => document.querySelector('[data-testid=diag-out]').textContent));
    const dj = JSON.parse(diagTxt);
    const env = dj.conexoes.flatMap((c) => c.enviados);
    ok(dj.tela && dj.tela.estado === 'live' && env.some((e) => /VP8/i.test(e.codec || '') && e.enviados > 0), 'diagnóstico copiado: tela ao vivo, vídeo indo em VP8 (' + env.map((e) => e.codec).join(', ') + ')');
    await A.keyboard.press('Escape');
    { const la = await remoteAudioLevel(A), lb = await remoteAudioLevel(B); console.log('   som durante a tela:', la.toFixed(4), lb.toFixed(4)); ok(la > 0.005 && lb > 0.005, 'durante o compartilhamento de tela, os dois continuam se ouvindo'); }
    await A.getByTestId('btn-screen').click();
    await B.waitForFunction(() => !document.querySelector('[data-testid=tile-screen]'), null, { timeout: 10000 });
  }
  ok(await B.evaluate(() => document.querySelector('[data-testid=btn-screen]')?.classList.contains('dim')), 'no celular o botão de tela explica que celular não compartilha (em vez de falhar)');

  console.log('4b. Tela do celular pelo app Android (ponte simulada)');
  await B.evaluate(() => {
    // imita o app: depois da permissão, manda quadros JPEG coloridos (como a MediaProjection faria)
    const st = { calls: [], timer: 0 };
    window.__android = st;
    window.RafaAndroid = {
      startScreen(max, fps) {
        st.calls.push(['start', max, fps]);
        setTimeout(() => {
          window.postMessage('RAFA:S:started', '*');
          const c = document.createElement('canvas'); c.width = 360; c.height = 640; const g = c.getContext('2d'); let n = 0;
          st.timer = setInterval(() => { g.fillStyle = `hsl(${(n++ * 30) % 360} 80% 50%)`; g.fillRect(0, 0, 360, 640); g.fillStyle = '#fff'; g.fillRect(40, 40 + (n % 10) * 20, 200, 60); window.postMessage('RAFA:F:' + c.toDataURL('image/jpeg', 0.7).split(',')[1], '*'); }, 100);
        }, 200);
      },
      stopScreen() { st.calls.push(['stop']); clearInterval(st.timer); },
      isSharing() { return false; }, version() { return 'teste'; },
    };
  });
  await B.getByTestId('btn-mic').tap(); await B.getByTestId('btn-mic').tap(); // força redesenhar a barra
  await B.waitForFunction(() => !document.querySelector('[data-testid=btn-screen]').classList.contains('dim'));
  await B.getByTestId('btn-screen').tap();
  const notBlackA = () => { const v = document.querySelector('[data-testid=tile-screen] video'); if (!v || !v.videoWidth || v.readyState < 2) return false; const c = document.createElement('canvas'); c.width = 32; c.height = 18; const g = c.getContext('2d'); g.drawImage(v, 0, 0, 32, 18); const d = g.getImageData(0, 0, 32, 18).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return s / (d.length / 4) > 30; };
  const sawPhone = await A.waitForFunction(notBlackA, null, { timeout: 20000 }).then(() => true, () => false);
  ok(sawPhone && /Bia está compartilhando a tela/.test(await A.getByTestId('sharing-label').textContent()), 'A vê a tela do celular de B (pelo app Android)');
  ok(await framesMoving(A, '[data-testid=tile-screen]'), 'tela do celular ao vivo (quadros mudando)');
  ok((await B.evaluate(() => window.__android.calls[0])).join() === 'start,1280,10', 'pede ao app no máximo 1280 px a 10 quadros/s');
  await A.screenshot({ path: path.join(shots, 'meet-tela-android.png') });
  // parar pela notificação do Android
  await B.evaluate(() => { clearInterval(window.__android.timer); window.postMessage('RAFA:S:stopped', '*'); });
  await A.waitForFunction(() => !document.querySelector('[data-testid=tile-screen]'), null, { timeout: 10000 });
  ok(!(await B.getByTestId('btn-screen').getAttribute('aria-pressed') === 'true'), 'parar pela notificação do Android encerra o compartilhamento na chamada');
  // parar pelo botão da chamada → avisa o app
  await B.getByTestId('btn-screen').tap();
  await A.waitForFunction(notBlackA, null, { timeout: 20000 });
  await B.getByTestId('btn-screen').tap();
  await A.waitForFunction(() => !document.querySelector('[data-testid=tile-screen]'), null, { timeout: 10000 });
  ok((await B.evaluate(() => window.__android.calls.filter((c) => c[0] === 'stop').length)) >= 1, 'parar pelo botão da chamada manda o app parar a gravação');
  await B.evaluate(() => { delete window.RafaAndroid; });

  console.log('5. Chat em tempo real');
  await B.getByTestId('btn-chat').tap();
  await B.getByTestId('chat-input').fill('Oi Rafa! 👋');
  await B.getByTestId('chat-send').tap();
  await A.waitForFunction(() => document.querySelector('[data-testid=btn-chat] .bdg'), null, { timeout: 8000 });
  ok(true, 'A recebe aviso de mensagem nova');
  await A.getByTestId('btn-chat').click();
  const chatA = await A.getByTestId('chat-list').textContent();
  ok(/Bia/.test(chatA) && /Oi Rafa! 👋/.test(chatA) && /\d{2}:\d{2}/.test(chatA), 'mensagem com nome e horário');
  ok(/Bia entrou na chamada/.test(chatA), 'mensagem do sistema "entrou na chamada"');
  await B.getByTestId('chat-input').fill('segunda');
  await B.keyboard.press('Enter');
  await A.waitForFunction(() => /segunda/.test(document.querySelector('[data-testid=chat-list]').textContent));
  ok(true, 'Enter envia');
  await B.getByRole('button', { name: 'Fechar painel' }).tap();

  console.log('6. Terceira pessoa, organizador e permissões');
  await C.goto(link);
  await C.getByTestId('pre-name').fill('Caio');
  await C.getByTestId('join-audio').click();
  await C.getByTestId('call').waitFor();
  const c3 = await peersConnected(C, 2);
  if (!c3) for (const [n, p] of [['A', A], ['B', B], ['C', C]]) console.log('   ', n, await p.evaluate(() => [...window.meetDebug.mesh.peers.values()].map((x) => `${x.id.slice(-4)}:${x.pc.connectionState}/${x.pc.signalingState}/${x.pc.iceConnectionState}/${x.pc.iceGatheringState}`).join(' ') + ' | eu=' + window.meetDebug.selfId.slice(-4) + ' pessoas=' + window.meetDebug.people().map((q) => q.id.slice(-4)).join(',')));
  ok(c3, 'entrada só com áudio conecta com os dois');
  ok(await C.locator('[data-testid=tile-self] video').count() === 0, 'quem entrou só com áudio aparece com avatar');
  await A.getByTestId('btn-people').click();
  await A.waitForFunction(() => document.querySelectorAll('[data-testid=person]').length === 3, null, { timeout: 10000 });
  ok(true, 'painel lista os 3 participantes');
  await A.locator('[data-testid=person][data-name=Caio] [data-testid=adm-mute]').click();
  await C.waitForFunction(() => document.querySelector('[data-testid=btn-mic]').getAttribute('aria-pressed') === 'false', null, { timeout: 8000 });
  ok(true, 'organizador silencia um participante');
  // participante comum não consegue comandar (comando falso é ignorado)
  await C.evaluate(() => window.meetDebug.rt.send('admin', { action: 'mute', target: window.meetDebug.people().find((p) => p.name === 'Rafa').id, by: window.meetDebug.selfId }));
  await A.waitForTimeout(800);
  ok(await A.getByTestId('btn-mic').getAttribute('aria-pressed') === 'true', 'comando de quem não é organizador é ignorado');
  await A.getByTestId('adm-lock').click();
  await A.waitForFunction(() => /trancada/.test(document.querySelector('.cname').textContent));
  const D = await (await bC.newContext({ permissions: ['camera', 'microphone'] })).newPage();
  await D.goto(link);
  ok(/trancada/i.test(await D.getByTestId('room-msg').textContent()), 'sala trancada bloqueia novas entradas');
  await A.getByTestId('adm-lock').click();
  await A.waitForFunction(() => !/trancada/.test(document.querySelector('.cname').textContent));
  await A.locator('[data-testid=person][data-name=Caio] [data-testid=adm-kick]').click();
  await C.getByTestId('call-ended').waitFor({ timeout: 10000 });
  ok(/removido/.test(await C.getByTestId('call-ended').textContent()), 'organizador remove participante');
  await C.goto(link);
  ok(/não permitida/.test(await C.getByTestId('room-msg').textContent()), 'removido não consegue voltar');
  // regra "não permitir tela": B não consegue compartilhar
  await A.getByTestId('adm-allow-screen').click();
  await A.waitForFunction(() => !document.querySelector('[data-testid=adm-allow-screen]').checked);
  await B.waitForTimeout(800);
  await B.getByTestId('btn-screen').count() && await B.getByTestId('btn-screen').tap().catch(() => {});
  ok(!(await B.locator('[data-testid=tile-screen]').count()), 'compartilhamento bloqueado pelo organizador');
  await A.getByTestId('adm-allow-screen').click();
  await A.getByRole('button', { name: 'Fechar painel' }).click();

  console.log('7. Reconexão (servidor de sinalização reinicia)');
  srv.kill(); await new Promise((r) => setTimeout(r, 800));
  await A.getByTestId('reconnecting').waitFor({ timeout: 30000 }).then(() => ok(true, 'aviso "Reconectando…"'), () => ok(false, 'aviso "Reconectando…"'));
  await startServer();
  await A.waitForFunction(() => !document.querySelector('[data-testid=reconnecting]'), null, { timeout: 30000 });
  ok(await peersConnected(A, 1), 'mídia continua conectada');
  await B.getByTestId('btn-chat').tap();
  await B.getByTestId('chat-input').fill('voltei');
  await B.getByTestId('chat-send').tap();
  await A.getByTestId('btn-chat').click();
  await A.waitForFunction(() => /voltei/.test(document.querySelector('[data-testid=chat-list]')?.textContent || ''), null, { timeout: 15000 });
  ok(true, 'sinalização reconectada (chat volta a funcionar)');

  console.log('8. Erros amigáveis e limite da sala');
  const bX = await launch(['--no-sandbox']);
  const X = await (await bX.newContext()).newPage();
  await X.goto(link);
  await X.waitForSelector('.pvoff, .err', { timeout: 15000 });
  const msg = await X.locator('.pvoff, .err').first().textContent();
  ok(/bloquead|Não encontrei|Não foi possível/.test(msg), 'sem permissão de câmera: mensagem amigável — ' + msg.trim().slice(0, 70));
  await bX.close();
  // sala com limite de 2
  await A.getByTestId('btn-leave').click();
  await A.getByTestId('create-btn').click();
  await A.getByTestId('room-name').fill('Sala pequena');
  await A.getByTestId('room-max').fill('2');
  await A.getByTestId('room-create').click();
  await A.waitForURL(/\/room\//);
  const small = A.url();
  await A.getByTestId('join-room').click(); await A.getByTestId('call').waitFor();
  await B.goto(small); await B.getByTestId('pre-name').fill('Bia'); await B.getByTestId('join-room').click(); await B.getByTestId('call').waitFor();
  await D.goto(small); await D.getByTestId('pre-name').fill('Dan'); await D.getByTestId('join-room').click();
  await D.getByTestId('call-ended').waitFor({ timeout: 15000 });
  ok(/cheia/.test(await D.getByTestId('call-ended').textContent()), 'limite de participantes respeitado');

  console.log('9. Encerrar para todos');
  await A.getByTestId('btn-people').click();
  await A.getByTestId('adm-end').click();
  await A.getByTestId('adm-end-confirm').click();
  await B.getByTestId('call-ended').waitFor({ timeout: 10000 });
  ok(/encerrou/.test(await B.getByTestId('call-ended').textContent()), 'reunião encerrada para todos');
  await B.goto(small);
  ok(/encerrada/.test(await B.getByTestId('room-msg').textContent()), 'sala encerrada não aceita entrar de novo');
  ok(errs.length === 0, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} catch (e) {
  fail();
  console.error('ERRO:', e);
  for (const [n, p] of [['A', A], ['B', B], ['C', C]]) await p.screenshot({ path: path.join(shots, `meet-erro-${n}.png`) }).catch(() => {});
} finally {
  await bA.close(); await bB.close(); await bC.close();
  srv.kill();
}
console.log(count() ? `\n${count()} falha(s)` : '\nTodos os testes do Rafa Meet passaram.');
process.exit(count() ? 1 : 0);
