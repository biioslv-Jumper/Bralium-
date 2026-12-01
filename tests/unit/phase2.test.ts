import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addKeyframe, copyKeysAt, moveKeyframesAt, pasteKeys, setPropAt, toggleKeyframe, valueAt } from '../../src/animation/props';
import { applyCameraPreset, resolveCamera } from '../../src/camera/camera';
import { createEffect } from '../../src/effects/registry';
import { filterString } from '../../src/effects/apply';
import { ease } from '../../src/model/easing';
import { createImageClip, createProject, createTextClip } from '../../src/model/defaults';
import { cameraOf, cloneClip, findClip, normalizeProject, splitClip } from '../../src/model/project';
import { presetParams, sampleParticles } from '../../src/particles/particles';
import type { Asset } from '../../src/model/types';

const asset: Asset = { id: 'a1', name: 'x.png', file: 'x.png', kind: 'image', mime: 'image/png', size: 1, folder: '', width: 800, height: 600 };
function setup() {
  const p = createProject('youtube', 30);
  p.assets.push(asset);
  const img = createImageClip(p.tracks.find((t) => t.kind === 'image')!.id, asset, 0, 4);
  p.scenes[0].clips.push(img);
  return { p, img };
}

test('easing bounce termina em 1 e passa por valores intermediários', () => {
  assert.equal(ease('bounce', 1), 1);
  assert.ok(ease('bounce', 0.5) > 0 && ease('bounce', 0.5) < 1);
});

test('keyframes genéricos: escala X, desfoque, parâmetro de efeito e propriedade de texto', () => {
  const { img } = setup();
  addKeyframe(img, 'scaleX', 0, 100, 'linear');
  addKeyframe(img, 'scaleX', 2, 200, 'linear');
  assert.equal(valueAt(img, 'scaleX', 1), 150);
  setPropAt(img, 'blur', 0, 6, 30);
  assert.equal(img.transform.blur, 6);
  const fx = createEffect('glow');
  img.effects.push(fx);
  addKeyframe(img, `fx.${fx.id}.radius`, 0, 0, 'linear');
  addKeyframe(img, `fx.${fx.id}.radius`, 4, 40, 'linear');
  assert.equal(valueAt(img, `fx.${fx.id}.radius`, 2), 20);
  const txt = createTextClip('t', 0, 3, 'Oi');
  addKeyframe(txt, 'text.size', 0, 50, 'linear');
  addKeyframe(txt, 'text.size', 3, 110, 'linear');
  assert.equal(valueAt(txt, 'text.size', 1.5), 80);
});

test('mover, copiar e colar keyframes', () => {
  const { img } = setup();
  toggleKeyframe(img, 'x', 0, 30);
  addKeyframe(img, 'x', 1, 300);
  addKeyframe(img, 'y', 1, -50);
  moveKeyframesAt(img, 1, 2, 30);
  assert.deepEqual(img.keyframes.x.map((k) => k.t), [0, 2]);
  assert.equal(img.keyframes.y[0].t, 2);
  const copied = copyKeysAt(img, 2, 30);
  assert.equal(copied.length, 2);
  assert.equal(pasteKeys(img, copied, 3.5), 2);
  assert.equal(valueAt(img, 'x', 3.9), 300);
  assert.equal(img.keyframes.x.length, 3);
});

test('clonar e cortar clipe remapeia ids de efeitos nos keyframes', () => {
  const { p, img } = setup();
  const fx = createEffect('blur');
  img.effects.push(fx);
  addKeyframe(img, `fx.${fx.id}.amount`, 0, 0, 'linear');
  addKeyframe(img, `fx.${fx.id}.amount`, 4, 20, 'linear');
  const c = cloneClip(img);
  assert.notEqual(c.effects[0].id, fx.id);
  assert.ok(c.keyframes[`fx.${c.effects[0].id}.amount`]);
  const bId = splitClip(p, img.id, 2)!;
  const b = findClip(p, bId)!.clip;
  assert.equal(valueAt(b, `fx.${b.effects[0].id}.amount`, 0), 10);
  assert.equal(valueAt(b, `fx.${b.effects[0].id}.amount`, 2), 20);
});

test('presets de câmera geram keyframes reais', () => {
  const { p } = setup();
  const s = p.scenes[0];
  applyCameraPreset(p, s, 'zoomIn');
  assert.equal(resolveCamera(s, 0).zoom, 1);
  assert.ok(resolveCamera(s, s.duration).zoom > 1.3);
  applyCameraPreset(p, s, 'reveal', { x: 200, y: -100 });
  assert.equal(valueAt(cameraOf(s), 'x', 0), 200);
  assert.ok(resolveCamera(s, 0).zoom > 4);
  applyCameraPreset(p, s, 'shake');
  const a = resolveCamera(s, 0.3), b = resolveCamera(s, 0.6);
  assert.notEqual(a.shakeX, b.shakeX);
});

test('partículas são determinísticas e respeitam a quantidade', () => {
  const params = presetParams('snow', 1080, 1920);
  const a = sampleParticles(params, 2.5), b = sampleParticles(params, 2.5);
  assert.deepEqual(a, b);
  assert.ok(Math.abs(a.length - params.count) < params.count * 0.5, `vivas=${a.length}`);
  const c = sampleParticles({ ...params, count: 0 }, 1);
  assert.equal(c.length, 0);
});

test('filtro nativo combina blur, brilho e sombra', () => {
  const fx = [createEffect('brightness'), createEffect('shadow')];
  const f = filterString(fx, (e, k) => Number(e.params[k]), 0.5, 4);
  assert.match(f, /^blur\(2px\) brightness\(120%\) drop-shadow\(/);
});

test('migração de projeto v1 (Fase 1) para v2', () => {
  const v1 = {
    format: 'rafa-studio-project', version: 1, id: 'p', name: 'Antigo', createdAt: '',
    settings: { presetId: 'tiktok', width: 1080, height: 1920, fps: 30 },
    tracks: [{ id: 't1', kind: 'text', name: 'Texto 1', hidden: false, locked: false }, { id: 'i1', kind: 'image', name: 'Imagem 1', hidden: false, locked: false }],
    scenes: [{ id: 's1', name: 'Cena 1', duration: 4, background: '#000', clips: [
      { id: 'c1', type: 'text', name: 'Oi', trackId: 't1', start: 0, duration: 2, text: 'Oi',
        style: { font: 'Arial', size: 90, color: '#fff', bold: true, italic: false, align: 'center', strokeColor: '#000', strokeWidth: 0, shadow: false, shadowColor: '#000', shadowBlur: 0, lineHeight: 1.1, boxColor: null, maxWidth: 80 },
        transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 }, keyframes: { scale: [{ id: 'k', t: 0, value: 100, easing: 'linear' }] }, anim: { in: 'none', inDuration: 0.4, out: 'none', outDuration: 0.4 } },
    ] }],
    assets: [], assetFolders: [],
  };
  const p = normalizeProject(v1);
  assert.equal(p.version, 3);
  const c = p.scenes[0].clips[0];
  assert.equal(c.transform.scaleX, 100);
  assert.deepEqual(c.effects, []);
  assert.equal(c.type === 'text' && c.style.weight, 700);
  assert.ok(p.scenes[0].camera && p.scenes[0].transition.type === 'none');
  assert.ok(p.tracks.some((t) => t.kind === 'particles'));
  assert.throws(() => normalizeProject({ ...v1, version: 9 }));
});
