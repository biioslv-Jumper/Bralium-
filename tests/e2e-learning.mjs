// Teste ponta a ponta do APRENDIZADO: notas 👍/👎 com motivos, correções que viram padrão,
// perfil aplicado no Director, contexto enviado a um LLM e exportação dos dados de treino.
import fs from 'fs';
import http from 'http';
import path from 'path';
import { checker, helpers, makeHome, makeTestImage, shots, startApp } from './lib.mjs';

const home = makeHome('rafa-learn-');
const { ok, fail, count } = checker();
const dragon = makeTestImage(home, 'dragao.png', '900x600', 'mandelbrot');
const PROMPT = 'Vídeo de 12 segundos sobre um dragão voando com fumaça e fogo';

const seen = [];
const mock = http.createServer((req, res) => {
  let body = ''; req.on('data', (d) => { body += d; });
  req.on('end', () => {
    seen.push(JSON.parse(body || '{}'));
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ reply: 'ok', ops: [{ op: 'addText', scene: 'current', text: 'LLM' }], actions: [] }) } }] }));
  });
});
await new Promise((r) => mock.listen(5297, '127.0.0.1', r));

const app = await startApp(home, 5206);
const { page } = app;
const h = helpers(page);
const clips = async () => (await h.state()).project.scenes.flatMap((s) => s.clips);
const lastScene = async () => (await h.state()).project.scenes.at(-1).clips;
const parts = async (preset) => (await lastScene()).filter((c) => c.type === 'particles' && (!preset || c.preset === preset));
const subj = async () => (await clips()).filter((c) => c.type === 'image' && !c.name.startsWith('Cenário')).at(-1);
const direct = async () => {
  const n = (await h.state()).project.aiHistory.length;
  await page.getByTestId('director-prompt').fill(PROMPT);
  await page.getByTestId('director-run').click();
  await page.waitForFunction((n) => window.rafaDebug.getState().project.aiHistory.length > n, n);
  await page.getByTestId('director-reply').waitFor();
};
const learn = () => page.evaluate(() => window.rafaDebug.getState().settings.learning || {});

try {
  console.log('1. Resultado base do Director');
  await page.getByTestId('nav-assets').click();
  await page.getByTestId('file-input').setInputFiles(dragon);
  await page.getByTestId('asset').first().waitFor();
  await page.getByTestId('nav-ai').click();
  await direct();
  const base = { scale: (await subj()).transform.scale, smoke: (await parts('smoke'))[0].transform.opacity, fire: (await parts('fire')).length };
  ok(base.fire > 0 && (await parts('smoke')).length > 0, `base: personagem ${base.scale}%, fumaça ${base.smoke}%`);
  ok(await page.getByTestId('feedback').isVisible(), 'barra 👍/👎 aparece depois do Director');

  console.log('2. 👎 com motivos → vale na hora');
  await page.getByTestId('fb-down').click();
  await page.getByTestId('fb-tag-smoke-much').click();
  await page.getByTestId('fb-tag-subject-small').click();
  await page.getByTestId('fb-note').fill('o dragão sumia no meio da fumaça');
  await page.getByTestId('fb-send').click();
  await page.getByTestId('feedback-done').waitFor();
  ok(/Fumaça demais/.test(await page.getByTestId('feedback-done').textContent()), 'confirma o que aprendeu');
  await page.waitForFunction(() => Object.keys(window.rafaDebug.getState().settings.learning?.rules || {}).length >= 2);
  await direct();
  const s2 = (await subj()).transform.scale, sm2 = (await parts('smoke'))[0].transform.opacity;
  ok(s2 > base.scale * 1.15, `personagem maior no próximo (${base.scale}% → ${s2}%)`);
  ok(sm2 < base.smoke * 0.7, `fumaça mais leve no próximo (${base.smoke}% → ${sm2}%)`);
  ok(/Ajustado ao seu gosto/.test(await page.getByTestId('director-reply').textContent() + (await h.state()).chat.at(-1).text), 'avisa que ajustou');

  console.log('3. Correções repetidas viram padrão (apagar o fogo 2×)');
  const removeFire = () => page.evaluate(() => {
    const s = window.rafaDebug.getState();
    // simula a pessoa apagando o fogo na timeline (mesmo caminho do store)
    const ids = s.project.scenes.flatMap((sc) => sc.clips).filter((c) => c.type === 'particles' && c.preset === 'fire').map((c) => c.id);
    return ids;
  });
  for (let k = 0; k < 2; k++) {
    for (const id of await removeFire()) { await page.evaluate((id) => { document.activeElement?.blur(); window.rafaDebug.select({ clipId: id }); }, id); await page.keyboard.press('Delete'); }
    ok((await clips()).filter((c) => c.type === 'particles' && c.preset === 'fire').length === 0, `apaguei o fogo (${k + 1}ª vez)`);
    await direct();
  }
  ok((await parts('fire')).length === 0, 'depois de 2 correções, o Director já vem sem fogo');
  const L = await learn();
  ok(L.rules['particles.fire.removed']?.n >= 2, 'regra "não usar fogo" registrada');

  console.log('4. 👍 guarda exemplo; tela de Aprendizado');
  await page.getByTestId('fb-up').click();
  await page.getByTestId('feedback-done').waitFor();
  await page.waitForFunction(() => (window.rafaDebug.getState().settings.learning?.examples || []).length >= 1);
  await page.getByTestId('btn-settings').click();
  await page.getByTestId('settings-tab-learning').click();
  const rulesTxt = await page.getByTestId('learn-rules').textContent();
  ok(/personagem maior/.test(rulesTxt) && /não usar fogo/.test(rulesTxt) && /fumaça mais leve/.test(rulesTxt), 'lista o que aprendeu: ' + rulesTxt.replace(/\s+/g, ' ').slice(0, 140));
  await page.screenshot({ path: path.join(shots, 'learning-tab.png') });
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('learn-export').click()]);
  const file = path.join(home, 'dados.jsonl'); await dl.saveAs(file);
  const lines = fs.readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  ok(lines.length >= 4 && lines.some((l) => l.rating === -1 && l.note) && lines.some((l) => l.corrections?.length), `exporta ${lines.length} linhas JSONL com notas e correções`);
  await page.getByTestId('learn-forget-particles.fire.removed').click();
  await page.waitForFunction(() => !window.rafaDebug.getState().settings.learning.rules['particles.fire.removed']);
  ok(true, '"esquecer" remove uma regra');
  await page.keyboard.press('Escape');

  console.log('5. Perfil vai junto para a IA (LLM)');
  await page.evaluate(async () => {
    const { saveSettings } = window.rafaDebug;
    await saveSettings({ ai: { active: { text: 'custom' }, providers: { custom: { baseUrl: 'http://127.0.0.1:5297/v1', model: 'teste' } } } });
  });
  await direct();
  const sys = seen.at(-1)?.messages?.[0]?.content || '';
  ok(/PREFERÊNCIAS APRENDIDAS/.test(sys) && /personagem maior/.test(sys) && /APROVOU/.test(sys), 'system prompt leva preferências e exemplos aprovados');

  console.log('6. Desligar o aprendizado');
  await page.evaluate(async () => { await window.rafaDebug.saveSettings({ ai: { active: { text: 'local' } } }); });
  await page.getByTestId('btn-settings').click();
  await page.getByTestId('settings-tab-learning').click();
  await page.getByTestId('learn-enabled').click();
  await page.waitForFunction(() => window.rafaDebug.getState().settings.learning.enabled === false);
  await page.keyboard.press('Escape');
  await direct();
  ok((await subj()).transform.scale === base.scale, 'desligado: volta ao resultado padrão');
  ok(app.errors.length === 0, 'sem erros no console' + (app.errors.length ? ': ' + app.errors.slice(0, 3).join(' | ') : ''));
} catch (e) {
  fail();
  console.error('ERRO:', e);
  await page.screenshot({ path: path.join(shots, 'erro-learning.png') }).catch(() => {});
} finally {
  await app.close();
  mock.close();
}
console.log(count() ? `\n${count()} falha(s)` : '\nTodos os testes de aprendizado passaram.');
process.exit(count() ? 1 : 0);
