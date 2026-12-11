// Teste ponta a ponta do MEET FLARE: navegadores separados (computador + celular), conta, painel, criação de sala,
// "Pronto para entrar?", chamada pelo LiveKit (SDK falso + sala falsa do meet-server — a mídia real é do LiveKit),
// câmera/microfone/tela, mão levantada, reações, chat (geral e privado), organizador (silenciar, remover, trancar,
// encerrar), limite da sala e a ponte de tela do app Android.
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
const env = { ...process.env, MEET_PORT: String(PORT), MEET_DB: path.join(tmp, 'db.json'), MEET_JWT_SECRET: 'teste-segredo-local', MEET_FAKE_LIVEKIT: '1', LIVEKIT_URL: '', LIVEKIT_API_KEY: '', LIVEKIT_API_SECRET: '' };
delete env.LIVEKIT_URL; delete env.LIVEKIT_API_KEY; delete env.LIVEKIT_API_SECRET;
const srv = spawn(process.execPath, ['--import', 'tsx', path.join(root, 'meet-server/server.js')], { env, stdio: 'pipe', cwd: root });
srv.stderr.on('data', (d) => process.stderr.write(d));
await new Promise((r) => srv.stdout.on('data', (d) => d.toString().includes('Meet Flare local') && r()));

const FLAGS = ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--auto-select-desktop-capture-source=Entire screen', '--enable-usermedia-screen-capturing', '--allow-http-screen-capture'];
const launch = (flags = FLAGS) => chromium.launch({ executablePath: '/usr/bin/google-chrome', args: flags });
const bA = await launch(), bB = await launch(), bC = await launch();
const A = await (await bA.newContext({ viewport: { width: 1400, height: 860 }, permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'] })).newPage();
const B = await (await bB.newContext({ ...devices['Pixel 7'], permissions: ['camera', 'microphone'] })).newPage();
const C = await (await bC.newContext({ viewport: { width: 1200, height: 800 }, permissions: ['camera', 'microphone'] })).newPage();
const errs = [];
for (const [n, p] of [['A', A], ['B', B], ['C', C]]) {
  p.on('pageerror', (e) => errs.push(`${n}: ${e.message}`));
  // sem internet na máquina de teste: fontes do Google viram vazias (o app usa as fontes do sistema)
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
}

const videoOk = (page, sel) => page.waitForFunction((sel) => { const v = document.querySelector(sel + ' video'); return v && v.videoWidth > 0 && v.readyState >= 2 && !v.paused; }, sel, { timeout: 20000 }).then(() => true, () => false);
const framesMoving = (page, sel) => page.evaluate(async (sel) => {
  const v = document.querySelector(sel + ' video'); if (!v) return false;
  const grab = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 36; const x = c.getContext('2d'); x.drawImage(v, 0, 0, 64, 36); return x.getImageData(0, 0, 64, 36).data.join(','); };
  const a = grab(); await new Promise((r) => setTimeout(r, 700)); return a !== grab();
}, sel);
const remoteAudioLevel = (page) => page.evaluate(async () => {
  const els = [...document.querySelectorAll('[data-testid=remote-audio]')]; if (!els.length) return 0;
  const ctx = new AudioContext(); await ctx.resume(); let best = 0;
  for (const el of els) {
    if (!el.srcObject) continue;
    const an = ctx.createAnalyser(); an.fftSize = 2048; ctx.createMediaStreamSource(el.srcObject).connect(an);
    const buf = new Float32Array(2048);
    for (let i = 0; i < 8; i++) { await new Promise((r) => setTimeout(r, 80)); an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; best = Math.max(best, Math.sqrt(s / buf.length)); }
  }
  return best;
});
const people = (page, n) => page.waitForFunction((n) => document.querySelectorAll('[data-testid=tile]').length === n, n, { timeout: 15000 }).then(() => true, () => false);

try {
  console.log('1. Identidade visual e painel');
  await A.goto(BASE + '/meet');
  ok(await A.title() === 'Meet Flare', 'título "Meet Flare"');
  ok(await A.locator('.sidenav img.brandlogo').evaluate((i) => i.complete && i.naturalWidth > 100), 'logo da marca carregada');
  ok(/Conecte\..*Colabore\..*Compartilhe\./.test(await A.locator('h1').textContent()), 'slogan na página inicial');
  ok(await A.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(13, 20, 36)', 'fundo #0D1424 (modo escuro)');
  ok(await A.evaluate(() => getComputedStyle(document.querySelector('.acard.primary')).backgroundImage.includes('255, 77, 46')), 'botão principal no laranja #FF4D2E');
  const man = await (await fetch(BASE + '/meet.webmanifest')).json();
  ok(man.name === 'Meet Flare' && man.icons.length === 2, 'manifesto do app instalável (PWA)');
  await A.screenshot({ path: path.join(shots, 'flare-1-inicio.png') });
  await A.getByTestId('nav-reunioes').click();
  ok(/Entre na sua conta/.test(await A.locator('.panel').textContent()), '"Minhas reuniões" pede login quando sem conta');

  console.log('2. Conta e criação de sala');
  await A.getByTestId('nav-inicio').click();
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
  const link = A.url(), roomId = link.split('/room/')[1];
  ok(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(roomId), 'código de sala aleatório: ' + roomId);
  ok((await A.getByTestId('room-link').textContent()).endsWith('/room/' + roomId), 'link de convite');
  ok(await videoOk(A, '.pv'), 'prévia da câmera');
  await A.screenshot({ path: path.join(shots, 'flare-2-pronto.png') });
  await A.getByTestId('join-room').click();
  await A.getByTestId('call').waitFor();
  ok(await videoOk(A, '[data-testid=tile][data-name=Rafa]'), 'própria câmera publicada no LiveKit');

  console.log('3. Convidado pelo link (celular)');
  await B.goto(link);
  await B.getByTestId('pre-name').fill('Bia');
  await B.getByTestId('join-room').click();
  await B.getByTestId('call').waitFor();
  ok(await people(A, 2) && await people(B, 2), 'os dois se veem na sala');
  ok(await videoOk(A, '[data-testid=tile][data-name=Bia]') && await framesMoving(A, '[data-testid=tile][data-name=Bia]'), 'A recebe o vídeo de B (ao vivo)');
  ok(await videoOk(B, '[data-testid=tile][data-name=Rafa]'), 'B recebe o vídeo de A');
  const lvA = await remoteAudioLevel(A), lvB = await remoteAudioLevel(B);
  ok(lvA > 0.01 && lvB > 0.01, `áudio remoto tocando nos dois (A ${lvA.toFixed(3)}, B ${lvB.toFixed(3)})`);
  ok(/Bia entrou/.test(await A.locator('.toasts').textContent()), 'aviso "Bia entrou"');
  await A.waitForFunction(() => document.querySelector('[data-testid=tile][data-name=Bia]')?.classList.contains('talk'), null, { timeout: 10000 }).then(() => ok(true, 'destaque de quem está falando'), () => ok(false, 'destaque de quem está falando'));
  await A.screenshot({ path: path.join(shots, 'flare-3-chamada.png') });
  await B.screenshot({ path: path.join(shots, 'flare-3-celular.png') });

  console.log('4. Câmera, microfone, mão e reações');
  await B.getByTestId('btn-cam').tap();
  await A.waitForFunction(() => !document.querySelector('[data-testid=tile][data-name=Bia] video'), null, { timeout: 8000 });
  ok(true, 'B desliga a câmera → avatar para os outros');
  await B.getByTestId('btn-cam').tap();
  ok(await videoOk(A, '[data-testid=tile][data-name=Bia]'), 'B religa a câmera → vídeo volta');
  await B.getByTestId('btn-mic').tap();
  await A.waitForFunction(() => document.querySelector('[data-testid=tile][data-name=Bia] .mi:not(.on)'), null, { timeout: 8000 });
  ok((await remoteAudioLevel(A)) < 0.005, 'microfone desligado: ícone e som cortado para os outros');
  await B.getByTestId('btn-mic').tap();
  await A.waitForFunction(() => document.querySelector('[data-testid=tile][data-name=Bia] .mi.on'), null, { timeout: 8000 });
  await A.keyboard.press('m');
  await B.waitForFunction(() => document.querySelector('[data-testid=tile][data-name=Rafa] .mi:not(.on)'), null, { timeout: 8000 });
  ok(true, 'atalho M liga/desliga o microfone');
  await A.keyboard.press('m');
  await B.getByTestId('btn-hand').tap();
  await A.locator('[data-testid=tile][data-name=Bia] [data-testid=hand-up]').waitFor({ timeout: 8000 });
  ok(await A.locator('[data-testid=btn-people] .badge').textContent() === '1', 'mão levantada aparece no quadro e no contador');
  await B.getByTestId('btn-hand').tap();
  await A.locator('[data-testid=hand-up]').waitFor({ state: 'detached', timeout: 8000 });
  await A.getByTestId('btn-react').click();
  await A.getByRole('button', { name: 'Reagir 🎉' }).click();
  await B.waitForFunction(() => [...document.querySelectorAll('.fr')].some((e) => e.textContent.includes('🎉')), null, { timeout: 6000 }).then(() => ok(true, 'reação chega para os outros'), () => ok(false, 'reação chega para os outros'));

  console.log('5. Compartilhamento de tela');
  await A.getByTestId('btn-screen').click();
  const shared = await videoOk(B, '[data-testid=tile-screen]');
  ok(shared, 'B vê a tela compartilhada de A');
  if (shared) {
    ok(/Rafa está apresentando/.test(await B.getByTestId('sharing-label').textContent()), 'mostra quem está apresentando');
    ok(await B.locator('.stage.has .big [data-testid=tile-screen]').count() === 1, 'tela em destaque, câmeras na faixa');
    ok(await videoOk(B, '[data-testid=tile][data-name=Rafa]'), 'câmera de A continua durante a apresentação');
    ok((await remoteAudioLevel(B)) > 0.01, 'som continua durante a apresentação');
    await B.screenshot({ path: path.join(shots, 'flare-4-tela-celular.png') });
    await A.getByTestId('btn-screen').click();
    await B.waitForFunction(() => !document.querySelector('[data-testid=tile-screen]'), null, { timeout: 10000 });
    ok(true, 'parar volta para a grade');
    await A.getByTestId('btn-screen').click();
    ok(await videoOk(B, '[data-testid=tile-screen]') && await videoOk(A, '[data-testid=tile-screen]'), 'compartilhar de novo funciona (e A vê a própria tela)');
    await A.getByTestId('btn-screen').click();
  }
  ok(await B.evaluate(() => document.querySelector('[data-testid=btn-screen]')?.classList.contains('dim')), 'no celular o botão de tela explica a limitação');

  console.log('5b. Tela do celular pelo app Android (ponte simulada)');
  await B.evaluate(() => {
    const st = { calls: [], timer: 0 }; window.__android = st;
    window.RafaAndroid = {
      startScreen(max, fps) {
        st.calls.push(['start', max, fps]);
        setTimeout(() => {
          window.postMessage('RAFA:S:started', '*');
          const c = document.createElement('canvas'); c.width = 360; c.height = 640; const g = c.getContext('2d'); let n = 0;
          st.timer = setInterval(() => { g.fillStyle = `hsl(${(n++ * 30) % 360} 80% 50%)`; g.fillRect(0, 0, 360, 640); window.postMessage('RAFA:F:' + c.toDataURL('image/jpeg', 0.7).split(',')[1], '*'); }, 100);
        }, 200);
      },
      stopScreen() { st.calls.push(['stop']); clearInterval(st.timer); },
      isSharing() { return false; }, version() { return 'teste'; },
    };
  });
  await B.getByTestId('btn-mic').tap(); await B.getByTestId('btn-mic').tap();
  await B.waitForFunction(() => !document.querySelector('[data-testid=btn-screen]').classList.contains('dim'));
  await B.getByTestId('btn-screen').tap();
  await B.waitForFunction(() => document.querySelector('[data-testid=btn-screen]').getAttribute('aria-pressed') === 'true', null, { timeout: 10000 }).catch(() => {});
  ok(await videoOk(A, '[data-testid=tile-screen]') && /Bia está apresentando/.test(await A.getByTestId('sharing-label').textContent()), 'tela do celular (app Android) publicada');
  ok((await B.evaluate(() => window.__android.calls[0])).join() === 'start,1280,10', 'pede ao app no máximo 1280 px a 10 quadros/s');
  await B.getByTestId('btn-screen').tap();
  await A.waitForFunction(() => !document.querySelector('[data-testid=tile-screen]'), null, { timeout: 10000 });
  ok((await B.evaluate(() => window.__android.calls.filter((c) => c[0] === 'stop').length)) >= 1, 'parar pela chamada manda o app parar');
  await B.evaluate(() => { delete window.RafaAndroid; });

  console.log('6. Chat');
  await B.getByTestId('btn-chat').tap();
  await B.getByTestId('chat-input').fill('Oi Rafa! 👋 https://exemplo.com');
  await B.getByTestId('chat-send').tap();
  await A.waitForFunction(() => document.querySelector('[data-testid=btn-chat] .badge'), null, { timeout: 8000 });
  ok(true, 'A recebe aviso de mensagem nova');
  await A.keyboard.press('c');
  const chatA = await A.getByTestId('chat-msgs').textContent();
  ok(/Bia/.test(chatA) && /Oi Rafa! 👋/.test(chatA) && /\d{2}:\d{2}/.test(chatA), 'mensagem com nome e horário (atalho C abre)');
  ok(await A.locator('[data-testid=chat-msgs] a[href="https://exemplo.com"]').count() === 1, 'link vira clicável');
  await B.getByTestId('chat-input').fill('segunda');
  await B.keyboard.press('Enter');
  await A.waitForFunction(() => /segunda/.test(document.querySelector('[data-testid=chat-msgs]').textContent));
  ok(true, 'Enter envia');
  await B.getByRole('button', { name: 'Fechar painel' }).tap();

  console.log('7. Terceira pessoa, mensagem privada e organizador');
  await C.goto(link);
  await C.getByTestId('pre-name').fill('Caio');
  await C.getByTestId('join-audio').click();
  await C.getByTestId('call').waitFor();
  ok(await people(A, 3) && await people(C, 3), 'entrada só com áudio: 3 na sala');
  ok(await C.locator('[data-testid=tile][data-name=Caio] video').count() === 0, 'quem entrou só com áudio aparece com avatar');
  const caioId = await A.evaluate(() => [...window.__lkRooms.at(-1).remoteParticipants.values()].find((p) => p.name === 'Caio').identity);
  await A.getByTestId('chat-to').selectOption(caioId);
  await A.getByTestId('chat-input').fill('só pro Caio');
  await A.getByTestId('chat-send').click();
  await C.getByTestId('btn-chat').click();
  await C.waitForFunction(() => /só pro Caio/.test(document.querySelector('[data-testid=chat-msgs]').textContent), null, { timeout: 8000 });
  ok(/privado/.test(await C.getByTestId('chat-msgs').textContent()), 'Caio recebe a mensagem privada');
  await B.waitForTimeout(600);
  ok(!(await B.evaluate(() => document.body.textContent.includes('só pro Caio'))), 'Bia não recebe a mensagem privada');
  await C.getByRole('button', { name: 'Fechar painel' }).click();

  await A.getByTestId('btn-people').click();
  await A.waitForFunction(() => document.querySelectorAll('[data-testid=person]').length === 3);
  ok(true, 'painel lista os 3 participantes');
  if (await C.getByTestId('btn-mic').getAttribute('aria-pressed') !== 'true') await C.getByTestId('btn-mic').click(); // Caio com microfone ligado
  await A.waitForFunction(() => document.querySelector('[data-testid=tile][data-name=Caio] .mi.on'), null, { timeout: 8000 });
  await A.getByRole('button', { name: 'Silenciar Caio' }).click();
  await C.waitForFunction(() => document.querySelector('[data-testid=btn-mic]').getAttribute('aria-pressed') === 'false', null, { timeout: 8000 }).then(() => ok(true, 'organizador silencia um participante'), () => ok(false, 'organizador silencia um participante'));
  ok(await C.locator('[data-testid=mute-person]').count() === 0 && await C.locator('[data-testid=btn-end]').count() === 0, 'participante comum não vê os controles de organizador');
  const forged = await C.evaluate(async (room) => {
    const r = await fetch('/functions/v1/livekit-token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room, action: 'end' }) });
    return r.status;
  }, roomId);
  ok(forged === 403, 'pedido de moderação de quem não é organizador é recusado pelo servidor (403)');
  await B.getByTestId('btn-mic').tap(); await B.getByTestId('btn-mic').tap();
  await A.getByTestId('mute-all').click();
  await B.waitForFunction(() => document.querySelector('[data-testid=btn-mic]').getAttribute('aria-pressed') === 'false', null, { timeout: 8000 }).then(() => ok(true, '"Silenciar todos"'), () => ok(false, '"Silenciar todos"'));
  ok(await A.getByTestId('btn-mic').getAttribute('aria-pressed') === 'true', 'silenciar todos não silencia o próprio organizador');
  await A.getByTestId('lock-room').click();
  await A.waitForFunction(() => /trancada/.test(document.querySelector('.cname').textContent));
  const D = await (await bC.newContext({ permissions: ['camera', 'microphone'] })).newPage();
  await D.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await D.goto(link);
  ok(/trancada/i.test(await D.getByTestId('room-msg').textContent()), 'sala trancada bloqueia novas entradas');
  ok(/trancada/.test(await B.locator('.cname').textContent()), 'todos veem que a sala foi trancada');
  await A.getByTestId('lock-room').click();
  await A.waitForFunction(() => !/trancada/.test(document.querySelector('.cname').textContent));
  A.once('dialog', (d) => d.accept());
  await A.getByRole('button', { name: 'Remover Caio' }).click();
  await C.getByTestId('call-ended').waitFor({ timeout: 10000 });
  ok(/removido/.test(await C.getByTestId('call-ended').textContent()), 'organizador remove participante');
  ok(await people(A, 2), 'removido some da sala');
  await A.screenshot({ path: path.join(shots, 'flare-5-organizador.png') });

  console.log('8. Diagnóstico, configurações e erros amigáveis');
  await A.getByTestId('btn-settings').click();
  await A.getByTestId('btn-diag').click();
  await A.getByTestId('diag-out').waitFor();
  const dj = JSON.parse(await A.evaluate(() => navigator.clipboard.readText()));
  ok(dj.sala === roomId && dj.outros.length === 1 && dj.eu.faixas.length >= 2, 'diagnóstico copiado com sala, faixas e participantes');
  await A.keyboard.press('Escape');
  if (await A.locator('.mback').count()) await A.getByRole('button', { name: 'Fechar', exact: true }).click();
  const bX = await launch(['--no-sandbox']);
  const X = await (await bX.newContext()).newPage();
  await X.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await X.goto(link);
  await X.waitForSelector('.pvoff, .err', { timeout: 15000 });
  const msg = await X.locator('.pvoff, .err').first().textContent();
  ok(/bloquead|Não encontrei|Não foi possível/.test(msg), 'sem permissão de câmera: mensagem amigável — ' + msg.trim().slice(0, 70));
  await bX.close();

  console.log('9. Limite da sala, histórico e encerrar para todos');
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
  A.once('dialog', (d) => d.accept());
  await A.getByTestId('btn-end').click();
  await B.getByTestId('call-ended').waitFor({ timeout: 10000 });
  ok(/encerrou/.test(await B.getByTestId('call-ended').textContent()), 'reunião encerrada para todos');
  await B.goto(small);
  ok(/encerrada/.test(await B.getByTestId('room-msg').textContent()), 'sala encerrada não aceita entrar de novo');
  await A.waitForURL(/\/meet$/);
  await A.getByTestId('nav-reunioes').click();
  await A.getByTestId('my-rooms').waitFor();
  const hist = await A.getByTestId('my-rooms').textContent();
  ok(/Sala pequena/.test(hist) && /encerrada/.test(hist) && /Reunião de teste/.test(hist), '"Minhas reuniões" mostra o histórico com o estado');
  await A.screenshot({ path: path.join(shots, 'flare-6-minhas-reunioes.png') });
  A.once('dialog', (d) => d.accept());
  await A.getByTestId('delete-room').first().click();
  await A.waitForFunction(() => document.querySelectorAll('[data-testid=my-rooms] .ritem').length === 1, null, { timeout: 8000 }).then(() => ok(true, 'apagar reunião do histórico'), () => ok(false, 'apagar reunião do histórico'));
  await A.getByTestId('nav-config').click();
  await A.getByTestId('profile-name').fill('Rafa Flare');
  await A.getByTestId('profile-save').click();
  await A.waitForFunction(() => /Rafa Flare/.test(document.querySelector('[data-testid=profile-btn]').textContent));
  ok(true, 'perfil editado em Configurações');

  console.log('10. Celular: navegação por abas');
  await B.goto(BASE + '/meet');
  ok(await B.locator('.tabbar').isVisible() && !(await B.locator('.sidenav').isVisible()), 'no celular: barra de abas embaixo, sem barra lateral');
  await B.screenshot({ path: path.join(shots, 'flare-7-inicio-celular.png') });
  ok(errs.length === 0, 'sem erros de JavaScript' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
} catch (e) {
  fail();
  console.error('ERRO:', e);
  for (const [n, p] of [['A', A], ['B', B], ['C', C]]) await p.screenshot({ path: path.join(shots, `meet-erro-${n}.png`) }).catch(() => {});
} finally {
  await bA.close(); await bB.close(); await bC.close();
  srv.kill();
}
console.log(count() ? `\n${count()} falha(s)` : '\nTodos os testes do Meet Flare passaram.');
process.exit(count() ? 1 : 0);
