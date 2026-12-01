import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMotion, createCharacter, lipSyncSwaps } from '../../src/characters/characters';
import { solveFK, solveTwoBoneIK } from '../../src/characters/rig';
import { imageAssetAt } from '../../src/engine/render';
import { addPunchIns, cutSilence, detectBeats, findPeaks, jumpCuts, keptSourceSegments, snapScenesToBeats } from '../../src/autoedit/autoedit';
import { applyOps } from '../../src/ai/executor';
import { createAudioClip, createImageClip, createProject, createTextClip } from '../../src/model/defaults';
import { addScene, findClip, totalDuration } from '../../src/model/project';
import { valueAt } from '../../src/animation/props';
import { BUILTIN_TEMPLATES, extractPlaceholders, fillTemplate, parseBatch, templateOps } from '../../src/templates/templates';
import { localScript, narrationText, shortOps } from '../../src/templates/shorts';
import type { Asset } from '../../src/model/types';

const A = (id: string, kind: 'image' | 'audio' = 'image', duration?: number): Asset => ({ id, name: id + (kind === 'image' ? '.png' : '.wav'), file: id, kind, mime: '', size: 1, folder: '', width: 500, height: 500, duration });
const env = { time: 0, selectedClipId: null };

test('personagem: troca de imagem no tempo e lip sync pela energia', () => {
  const p = createProject();
  const c = createImageClip(p.tracks.find((t) => t.kind === 'image')!.id, A('base'), 0, 4);
  c.swaps = [{ t: 1, assetId: 'feliz' }, { t: 2.5, assetId: 'triste' }];
  assert.equal(imageAssetAt(c, 0.5), 'base');
  assert.equal(imageAssetAt(c, 1.2), 'feliz');
  assert.equal(imageAssetAt(c, 3), 'triste');
  const energy = [0, 0, 0.5, 0.6, 0.5, 0, 0, 0, 0.7, 0.8, 0, 0];
  const sw = lipSyncSwaps(energy, 0.1, { openId: 'aberta', closedId: 'fechada', offset: 0, duration: 4 });
  assert.deepEqual(sw.map((s) => s.assetId), ['fechada', 'aberta', 'fechada', 'aberta', 'fechada']);
  assert.equal(sw[1].t, 0.2);
  const ch = createCharacter('Dragão', 'base', 'vermelho');
  assert.equal(ch.poses.length, 1);
});

test('personagem: andar gera passos (balanço) e deslocamento', () => {
  const p = createProject();
  const c = createImageClip(p.tracks.find((t) => t.kind === 'image')!.id, A('base'), 0, 3);
  applyMotion(c, 'walk', 1080, 1920);
  assert.ok(valueAt(c, 'x', 0) < 0 && valueAt(c, 'x', 3) > 0);
  assert.ok(c.keyframes.y.length > 10);
  applyMotion(c, 'jump', 1080, 1920);
  assert.ok(Math.min(...c.keyframes.y.map((k) => k.value)) < -300);
});

test('rig: FK encadeado e IK de 2 ossos alcançando o alvo', () => {
  const fk = solveFK([{ id: 'a', parent: null, x: 0, y: 0, rotation: 0, length: 10 }, { id: 'b', parent: 'a', x: 0, y: 0, rotation: 90, length: 10 }]);
  const b = fk.get('b')!;
  assert.ok(Math.abs(b.tipX - 10) < 1e-9 && Math.abs(b.tipY - 10) < 1e-9);
  const ik = solveTwoBoneIK(0, 0, 10, 10, 12, 5);
  const fk2 = solveFK([{ id: 'u', parent: null, x: 0, y: 0, rotation: ik.upper, length: 10 }, { id: 'l', parent: 'u', x: 0, y: 0, rotation: ik.lower, length: 10 }]);
  assert.ok(Math.hypot(fk2.get('l')!.tipX - 12, fk2.get('l')!.tipY - 5) < 1e-6);
  assert.equal(solveTwoBoneIK(0, 0, 10, 10, 50, 0).reachable, false);
});

test('auto edição: cortar silêncio junta os trechos com fala', () => {
  assert.deepEqual(keptSourceSegments({ trimIn: 0, duration: 10 }, [{ start: 1, end: 2 }, { start: 2.1, end: 3 }, { start: 6, end: 7 }], 0), [{ start: 1, end: 3 }, { start: 6, end: 7 }]);
  const p = createProject();
  const at = p.tracks.find((t) => t.kind === 'audio')!;
  const a = createAudioClip(at.id, A('voz', 'audio', 8), 0, 4);
  p.scenes[0].clips.push(a);
  const r = cutSilence(p, a.id, [{ start: 0.5, end: 1.5 }, { start: 2.5, end: 3.5 }]);
  assert.equal(r.pieces.length, 2);
  const [x, y] = r.pieces.map((id) => findClip(p, id)!.clip as typeof a);
  assert.equal(x.start, 0);
  assert.equal(x.trimIn, 0.42);
  assert.equal(y.start, x.duration);
  assert.ok(r.removed > 1.5);
});

test('auto edição: picos, batidas, cortes na batida, zoom e cortes rápidos', () => {
  const e = Array.from({ length: 100 }, (_, i) => (i === 20 || i === 60 ? 1 : 0.1));
  assert.deepEqual(findPeaks(e, 0.05, 2), [1, 3]);
  const pulses = Array.from({ length: 200 }, (_, i) => (i % 10 === 0 ? 0.9 : 0.05));
  const beats = detectBeats(pulses, 0.05);
  assert.ok(beats.length >= 15 && Math.abs(beats[1] - beats[0] - 0.5) < 0.06, `batidas ${beats.slice(0, 4)}`);
  const p = createProject();
  addScene(p, 0); addScene(p, 1);
  p.scenes[0].duration = 3.8;
  assert.ok(snapScenesToBeats(p, [1, 2, 3, 4, 5, 6, 7, 8]) >= 1);
  assert.equal(p.scenes[0].duration, 4);
  assert.equal(addPunchIns(p, [2]), 1);
  assert.equal(Math.max(...p.scenes[0].camera.keyframes.zoom.map((k) => k.value)), 114);
  assert.ok(jumpCuts(p.scenes[1], 1, 116, 30) >= 4);
});

test('templates: estrutura Título→Gancho→Principal→Informação→CTA e campos', () => {
  const p = createProject();
  p.assets.push(A('fundo'));
  const t = BUILTIN_TEMPLATES.find((x) => x.id === 'terror')!;
  const r = applyOps(p, templateOps(t, { titulo: 'A CASA', imagens: 'fundo' }, { duration: 20 }), env);
  assert.deepEqual(r.warnings, []);
  assert.deepEqual(p.scenes.map((s) => s.name), ['Título', 'Gancho', 'Cena principal', 'Informação', 'CTA']);
  assert.ok(Math.abs(totalDuration(p) - 20) < 0.3);
  assert.ok(p.scenes.every((s) => s.effects.some((e) => e.type === 'vignette')));
  assert.equal(p.scenes[0].clips.find((c) => c.type === 'text')!.type === 'text' && (p.scenes[0].clips.find((c) => c.type === 'text') as { text: string }).text, 'A CASA');
  assert.equal(BUILTIN_TEMPLATES.length, 10);
});

test('templates do usuário: {{campos}} e lote CSV', () => {
  const p = createProject();
  p.name = 'Vídeo {{titulo}}';
  p.scenes[0].clips.push(createTextClip('t', 0, 2, '{{titulo}} — {{ preco }}'));
  assert.deepEqual(extractPlaceholders(p).sort(), ['preco', 'titulo']);
  const f = fillTemplate(p, { titulo: 'Tênis', preco: 'R$ 99' });
  assert.equal((f.scenes[0].clips[0] as { text: string }).text, 'Tênis — R$ 99');
  assert.equal(p.name, 'Vídeo {{titulo}}', 'original intacto');
  const rows = parseBatch('Titulo;Preco\n"Tênis; azul";R$ 99\nBoné;"R$ ""50"""');
  assert.deepEqual(rows, [{ titulo: 'Tênis; azul', preco: 'R$ 99' }, { titulo: 'Boné', preco: 'R$ "50"' }]);
});

test('Shorts: roteiro do usuário, estrutura modelo e cenas', () => {
  const s = localScript('Minecraft', 30, 'Gancho forte\nPonto A\nPonto B\nSiga!');
  assert.deepEqual([s.hook, s.points, s.cta, s.source], ['Gancho forte', ['Ponto A', 'Ponto B'], 'Siga!', 'usuario']);
  const m = localScript('Minecraft', 30);
  assert.equal(m.source, 'modelo');
  assert.ok(m.points.every((x) => /edite este texto/.test(x)));
  assert.equal(narrationText(m), `${m.hook} ${m.cta}`);
  const p = createProject('youtube');
  applyOps(p, shortOps(s, 'gaming', 30, 'shorts', [], false), env);
  assert.equal(p.settings.presetId, 'shorts');
  assert.equal(p.scenes.length, 4);
  assert.ok(Math.abs(totalDuration(p) - 30) < 0.5);
});
