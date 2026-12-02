import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planChat } from '../../src/ai/chat';
import { planDirector, splitBeats } from '../../src/ai/director';
import { applyOps } from '../../src/ai/executor';
import { parsePlan } from '../../src/ai/providers/llm';
import { buildContext } from '../../src/ai/context';
import { createImageClip, createProject, createTextClip } from '../../src/model/defaults';
import { totalDuration } from '../../src/model/project';
import type { Asset, Project } from '../../src/model/types';

const dragon: Asset = { id: 'drag', name: 'dragao.png', file: 'd.png', kind: 'image', mime: 'image/png', size: 1, folder: '', width: 1200, height: 800 };
const music: Asset = { id: 'mus', name: 'trilha.mp3', file: 'm.mp3', kind: 'audio', mime: 'audio/mpeg', size: 1, folder: '', duration: 60 };
const env = (p: Project, sel: string | null = null, time = 0) => ({ time, selectedClipId: sel });
const PROMPT = 'Crie um vídeo vertical de 20 segundos sobre um dragão vermelho voando sobre uma cidade. Comece mostrando o olho do dragão, faça um zoom para trás, revele o corpo inteiro, faça ele abrir as asas e voar sobre a cidade. Coloque fumaça, fogo e iluminação cinematográfica.';

test('Director divide o roteiro em momentos', () => {
  const b = splitBeats(PROMPT);
  assert.ok(b.some((x) => /olho do drag/.test(x)));
  assert.ok(b.some((x) => /zoom para trás/.test(x)));
  assert.ok(b.some((x) => /abrir as asas/.test(x)));
});

test('Director: exemplo do dragão vira cenas reais', () => {
  const p = createProject('youtube');
  p.assets.push(dragon);
  const plan = planDirector(PROMPT, p, { replace: true });
  const r = applyOps(p, plan.ops, env(p));
  assert.equal(p.settings.presetId, 'tiktok');
  assert.ok(Math.abs(totalDuration(p) - 20) < 0.2, `total ${totalDuration(p)}`);
  assert.ok(p.scenes.length >= 4, `cenas: ${p.scenes.length}`);
  assert.deepEqual(r.warnings, []);
  // 1ª cena: olho do dragão → câmera "revelar" focada no dragão (zoom alto no início)
  assert.ok(p.scenes[0].camera.keyframes.zoom[0].value > 300);
  assert.ok(p.scenes.every((s) => s.clips.some((c) => c.type === 'image' && c.assetId === 'drag')), 'dragão em todas as cenas');
  for (const s of p.scenes) {
    const presets = s.clips.filter((c) => c.type === 'particles').map((c) => (c as { preset: string }).preset);
    assert.ok(presets.includes('fire') && presets.includes('smoke'), 'fogo e fumaça em todas as cenas');
    assert.ok(s.effects.some((e) => e.type === 'vignette'), 'iluminação cinematográfica');
  }
  assert.ok(p.scenes.slice(1).every((s) => s.transition.type !== 'none'), 'transições entre cenas');
  const fly = p.scenes.find((s) => /voar/.test(s.notes || ''))!;
  assert.ok(fly.clips.some((c) => c.keyframes.x?.length === 2), 'dragão atravessa a tela ao voar');
  // o título vai para a primeira cena sem close (o zoom no olho cortaria o texto)
  const ti = p.scenes.findIndex((s) => s.clips.some((c) => c.type === 'text'));
  assert.ok(ti >= 0 && (p.scenes[ti].camera.keyframes.zoom || []).every((k) => k.value < 200), 'título numa cena sem close');
});

test('Director sem imagem avisa o que falta (não inventa)', () => {
  const p = createProject();
  const plan = planDirector('Crie uma cena de um carro esportivo vermelho correndo à noite em uma cidade futurista.', p, { replace: true });
  applyOps(p, plan.ops, env(p));
  assert.ok(plan.missingVisuals.length > 0);
  assert.match(plan.reply, /Não encontrei imagem/);
  assert.equal(p.scenes[0].background, '#120a2e');
});

function chatProject() {
  const p = createProject('tiktok');
  p.assets.push(dragon, music);
  const txt = createTextClip(p.tracks.find((t) => t.kind === 'text')!.id, 0, 3, 'Título');
  const img = createImageClip(p.tracks.find((t) => t.kind === 'image')!.id, dragon, 0, 4);
  img.keyframes.x = [{ id: 'a', t: 0, value: 0, easing: 'linear' }, { id: 'b', t: 2, value: 200, easing: 'linear' }];
  p.scenes[0].clips.push(txt, img);
  applyOps(p, [{ op: 'addScene', duration: 4 }, { op: 'addScene', duration: 4 }], env(p));
  return { p, txt, img };
}

const run = (msg: string, p: Project, sel: string | null = null) => { const plan = planChat(msg, p, env(p, sel)); const r = applyOps(p, plan.ops, env(p, sel)); return { plan, r }; };

test('chat: "Deixa o texto maior"', () => {
  const { p, txt } = chatProject();
  run('Deixa o texto maior', p);
  assert.equal(txt.style.size, 120);
});

test('chat: personagem mais para a direita (pelo nome)', () => {
  const { p, img } = chatProject();
  run('Coloca o dragão mais para a direita', p);
  assert.equal(img.keyframes.x[0].value, 130); // tinha keyframes: altera o keyframe no tempo atual
});

test('chat: câmera dá zoom e fica mais rápida', () => {
  const { p } = chatProject();
  run('Faça a câmera dar zoom', p);
  assert.equal(p.scenes[0].camera.keyframes.zoom.length, 2);
  const before = p.scenes[0].camera.keyframes.zoom[1].t;
  run('Faça a câmera se mover mais rápido', p);
  assert.ok(p.scenes[0].camera.keyframes.zoom[1].t < before);
});

test('chat: mais cinematográfica, música e transição entre cenas', () => {
  const { p } = chatProject();
  run('Deixe a cena mais cinematográfica', p);
  assert.ok(p.scenes[0].effects.some((e) => e.type === 'vignette'));
  run('Adicione uma música', p);
  assert.ok(p.scenes[0].clips.some((c) => c.type === 'audio' && c.assetId === 'mus' && c.duration === 12));
  run('Adicione uma transição entre a cena 2 e a 3', p);
  assert.equal(p.scenes[2].transition.type, 'dissolve');
  run('coloca um wipe entre a cena 1 e a 2', p);
  assert.equal(p.scenes[1].transition.type, 'wipe');
});

test('chat: animação durar 5 segundos reescala keyframes', () => {
  const { p, img } = chatProject();
  run('Faça essa animação durar 5 segundos', p, img.id);
  assert.equal(img.duration, 5);
  assert.equal(p.scenes[0].duration, 5);
  assert.equal(img.keyframes.x[1].t, 2.5);
});

test('chat: sem música nos assets explica em vez de fingir', () => {
  const { p } = chatProject();
  p.assets = p.assets.filter((a) => a.kind !== 'audio');
  const { plan } = run('adicione uma música', p);
  assert.equal(plan.ops.length, 0);
  assert.match(plan.reply, /Importe/);
});

test('chat: formato Shorts, apagar cena, desfazer e cor', () => {
  const { p, txt } = chatProject();
  p.settings = { presetId: 'youtube', width: 1920, height: 1080, fps: 30 };
  run('Faz uma versão para Shorts', p);
  assert.equal(p.settings.height, 1920);
  run('apague a cena 3', p);
  assert.equal(p.scenes.length, 2);
  assert.deepEqual(planChat('desfaça', p, env(p)).actions, ['undo']);
  run('muda a cor do texto para amarelo', p);
  assert.equal(txt.style.color, '#ffe14d');
  run('cria uma abertura de 3 segundos', p);
  assert.equal(p.scenes[0].name, 'Abertura');
});

test('LLM: plano validado (operações desconhecidas descartadas) e contexto do projeto', () => {
  const plan = parsePlan('texto antes {"reply":"ok","ops":[{"op":"addScene","duration":3},{"op":"rm -rf"}],"actions":["export","shell"]}', 'openai');
  assert.equal(plan.ops.length, 1);
  assert.deepEqual(plan.actions, ['export']);
  const { p } = chatProject();
  const ctx = buildContext(p, env(p));
  assert.equal(ctx.scenes.length, 3);
  assert.equal(ctx.scenes[0].clips[0].text, 'Título');
  assert.equal(ctx.assets.length, 2);
});
