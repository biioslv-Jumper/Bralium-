import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ease, EASINGS } from '../../src/model/easing';
import { createImageClip, createProject, createTextClip } from '../../src/model/defaults';
import {
  addScene, deleteScene, duplicateClip, duplicateScene, findClip, moveClip, moveScene, normalizeProject,
  sceneAt, setPropAt, splitClip, toggleKeyframe, totalDuration, trimClip, valueAt,
} from '../../src/model/project';
import { hitTest, resolveClip } from '../../src/engine/render';
import type { Asset } from '../../src/model/types';

const asset: Asset = { id: 'a1', name: 'dragao.png', file: 'x-dragao.png', kind: 'image', mime: 'image/png', size: 1, folder: '', width: 800, height: 600 };

function setup() {
  const p = createProject('tiktok', 30);
  p.assets.push(asset);
  const imgTrack = p.tracks.find((t) => t.kind === 'image')!;
  const txtTrack = p.tracks.find((t) => t.kind === 'text')!;
  const img = createImageClip(imgTrack.id, asset, 0, 4);
  const txt = createTextClip(txtTrack.id, 1, 2, 'Olá');
  p.scenes[0].clips.push(img, txt);
  return { p, img, txt };
}

test('todas as curvas de easing começam em 0 e terminam em 1', () => {
  for (const e of EASINGS) {
    assert.ok(Math.abs(ease(e.id, 0)) < 1e-9, e.id);
    assert.ok(Math.abs(ease(e.id, 1) - 1) < 1e-9, e.id);
  }
  assert.ok(ease('back', 0.8) > 1, 'back ultrapassa o alvo');
});

test('keyframes interpolam escala 100% → 140% em 3s', () => {
  const { p, img } = setup();
  toggleKeyframe(img, 'scale', 0, 30);
  setPropAt(img, 'scale', 3, 140, 30);
  img.keyframes.scale!.forEach((k) => (k.easing = 'linear'));
  assert.equal(valueAt(img, 'scale', 0), 100);
  assert.equal(valueAt(img, 'scale', 1.5), 120);
  assert.equal(valueAt(img, 'scale', 3), 140);
  assert.equal(valueAt(img, 'scale', 3.9), 140);
  // Desligar o keyframe do meio volta ao valor base.
  assert.equal(toggleKeyframe(img, 'scale', 3, 30), 'removed');
  assert.equal(img.keyframes.scale!.length, 1);
  assert.equal(p.scenes[0].clips.length, 2);
});

test('sem keyframes, editar altera o valor base', () => {
  const { img } = setup();
  setPropAt(img, 'x', 2, 250, 30);
  assert.equal(img.transform.x, 250);
  assert.equal(img.keyframes.x, undefined);
});

test('cenas: adicionar, duplicar, reordenar, excluir, tempo global', () => {
  const { p, img } = setup();
  const s2 = addScene(p, 0);
  s2.duration = 3;
  assert.equal(totalDuration(p), 7);
  assert.equal(sceneAt(p, 5).scene.id, s2.id);
  const dup = duplicateScene(p, p.scenes[0].id)!;
  assert.equal(dup.clips.length, 2);
  assert.notEqual(dup.clips[0].id, img.id);
  moveScene(p, 2, 0);
  assert.equal(p.scenes[0].id, s2.id);
  assert.ok(deleteScene(p, s2.id));
  assert.equal(p.scenes.length, 2);
});

test('mover clipe entre cenas e cortar preserva animação', () => {
  const { p, img } = setup();
  const s2 = addScene(p, 0);
  s2.duration = 4;
  toggleKeyframe(img, 'x', 0, 30);
  setPropAt(img, 'x', 4, 400, 30);
  img.keyframes.x!.forEach((k) => (k.easing = 'linear'));
  const before = valueAt(img, 'x', 1);
  const bId = splitClip(p, img.id, 2)!;
  const b = findClip(p, bId)!.clip;
  assert.equal(img.duration, 2);
  assert.equal(b.start, 2);
  assert.equal(valueAt(img, 'x', 1), before);
  assert.equal(valueAt(b, 'x', 0), 200);
  assert.equal(valueAt(b, 'x', 2), 400);
  moveClip(p, bId, 5);
  const moved = findClip(p, bId)!;
  assert.equal(moved.scene.id, s2.id);
  assert.equal(moved.clip.start, 1);
});

test('duplicar e aparar clipes', () => {
  const { p, txt } = setup();
  const id = duplicateClip(p, txt.id)!;
  assert.equal(findClip(p, id)!.clip.start, 2);
  trimClip(p, txt.id, 'end', 2.5);
  assert.equal(txt.duration, 1.5);
  trimClip(p, txt.id, 'start', 1.5);
  assert.equal(txt.start, 1.5);
  assert.equal(txt.duration, 1);
});

test('animação de entrada pop e typewriter', () => {
  const { txt } = setup();
  const s0 = resolveClip(txt, 0, 1080, 1920);
  assert.ok(Math.abs(s0.scale) < 1e-9);
  const s1 = resolveClip(txt, 1, 1080, 1920);
  assert.equal(s1.scale, 1);
  txt.anim.in = 'typewriter';
  txt.anim.inDuration = 1;
  assert.equal(resolveClip(txt, 0.5, 1080, 1920).chars, 0.5);
});

test('hit test considera rotação', () => {
  const items = [{ clipId: 'a', cx: 100, cy: 100, w: 200, h: 20, rotation: 90 }];
  assert.equal(hitTest(items, 100, 180), 'a');
  assert.equal(hitTest(items, 180, 100), null);
});

test('normalizeProject rejeita arquivos estranhos e aceita projeto salvo', () => {
  assert.throws(() => normalizeProject({ foo: 1 }));
  const { p } = setup();
  const again = normalizeProject(JSON.parse(JSON.stringify(p)));
  assert.equal(again.scenes[0].clips.length, 2);
});
