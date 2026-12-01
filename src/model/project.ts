// Operações puras sobre o projeto. Todas recebem um "rascunho" (cópia) e o modificam.
import { ease } from './easing';
import { createScene, uid } from './defaults';
import type { AnimProp, Clip, Keyframe, Project, Scene } from './types';

export const ANIM_PROPS: { id: AnimProp; label: string; unit: string; step: number; min?: number; max?: number }[] = [
  { id: 'x', label: 'Posição X', unit: 'px', step: 1 },
  { id: 'y', label: 'Posição Y', unit: 'px', step: 1 },
  { id: 'scale', label: 'Escala', unit: '%', step: 1, min: 0 },
  { id: 'rotation', label: 'Rotação', unit: '°', step: 1 },
  { id: 'opacity', label: 'Opacidade', unit: '%', step: 1, min: 0, max: 100 },
];

export const MIN_CLIP = 0.1;

export function round3(n: number) { return Math.round(n * 1000) / 1000; }

export function sceneStarts(p: Project): number[] {
  const out: number[] = [];
  let acc = 0;
  for (const s of p.scenes) { out.push(acc); acc += s.duration; }
  return out;
}

export function totalDuration(p: Project): number {
  return p.scenes.reduce((a, s) => a + s.duration, 0);
}

export function totalFrames(p: Project): number {
  return Math.max(1, Math.round(totalDuration(p) * p.settings.fps));
}

export function sceneAt(p: Project, t: number): { scene: Scene; index: number; start: number } {
  const starts = sceneStarts(p);
  for (let i = p.scenes.length - 1; i >= 0; i--) {
    if (t >= starts[i] - 1e-9) return { scene: p.scenes[i], index: i, start: starts[i] };
  }
  return { scene: p.scenes[0], index: 0, start: 0 };
}

export function findClip(p: Project, clipId: string | undefined | null) {
  if (!clipId) return null;
  const starts = sceneStarts(p);
  for (let i = 0; i < p.scenes.length; i++) {
    const idx = p.scenes[i].clips.findIndex((c) => c.id === clipId);
    if (idx >= 0) return { scene: p.scenes[i], sceneIndex: i, sceneStart: starts[i], clip: p.scenes[i].clips[idx], clipIndex: idx };
  }
  return null;
}

// ---------- Keyframes ----------

export function sortedKeys(clip: Clip, prop: AnimProp): Keyframe[] {
  return [...(clip.keyframes[prop] || [])].sort((a, b) => a.t - b.t);
}

/** Valor da propriedade no tempo local (relativo ao clipe). */
export function valueAt(clip: Clip, prop: AnimProp, lt: number): number {
  const keys = sortedKeys(clip, prop);
  if (!keys.length) return clip.transform[prop];
  if (lt <= keys[0].t) return keys[0].value;
  const last = keys[keys.length - 1];
  if (lt >= last.t) return last.value;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    if (lt >= a.t && lt <= b.t) {
      const span = b.t - a.t;
      const p = span <= 0 ? 1 : (lt - a.t) / span;
      return a.value + (b.value - a.value) * ease(a.easing, p);
    }
  }
  return last.value;
}

export function keyAt(clip: Clip, prop: AnimProp, lt: number, fps: number): Keyframe | undefined {
  const tol = 0.5 / fps;
  return (clip.keyframes[prop] || []).find((k) => Math.abs(k.t - lt) <= tol);
}

/**
 * Altera uma propriedade. Se ela já tiver keyframes (cronômetro ligado), cria/atualiza o keyframe
 * no tempo atual; senão altera o valor base.
 */
export function setPropAt(clip: Clip, prop: AnimProp, lt: number, value: number, fps: number) {
  const keys = clip.keyframes[prop];
  if (keys && keys.length) {
    const k = keyAt(clip, prop, lt, fps);
    if (k) k.value = value;
    else keys.push({ id: uid('kf_'), t: round3(clampLt(clip, lt)), value, easing: 'easeInOut' });
    keys.sort((a, b) => a.t - b.t);
  } else {
    clip.transform[prop] = value;
  }
}

function clampLt(clip: Clip, lt: number) { return Math.min(clip.duration, Math.max(0, lt)); }

/** Liga/desliga keyframe no tempo atual (botão ◆ do Inspector). */
export function toggleKeyframe(clip: Clip, prop: AnimProp, lt: number, fps: number): 'added' | 'removed' {
  const existing = keyAt(clip, prop, lt, fps);
  if (existing) {
    const left = (clip.keyframes[prop] || []).filter((k) => k !== existing);
    if (left.length) clip.keyframes[prop] = left;
    else { delete clip.keyframes[prop]; clip.transform[prop] = existing.value; }
    return 'removed';
  }
  const v = valueAt(clip, prop, lt);
  const keys = clip.keyframes[prop] || (clip.keyframes[prop] = []);
  keys.push({ id: uid('kf_'), t: round3(clampLt(clip, lt)), value: v, easing: 'easeInOut' });
  keys.sort((a, b) => a.t - b.t);
  return 'added';
}

export function clearKeyframes(clip: Clip, prop: AnimProp, lt: number) {
  const v = valueAt(clip, prop, lt);
  delete clip.keyframes[prop];
  clip.transform[prop] = v;
}

export function allKeyTimes(clip: Clip): number[] {
  const set = new Set<number>();
  for (const arr of Object.values(clip.keyframes)) for (const k of arr || []) set.add(round3(k.t));
  return [...set].sort((a, b) => a - b);
}

// ---------- Clipes ----------

export function cloneClip(clip: Clip): Clip {
  const c = JSON.parse(JSON.stringify(clip)) as Clip;
  c.id = uid('clp_');
  for (const arr of Object.values(c.keyframes)) for (const k of arr || []) k.id = uid('kf_');
  return c;
}

/** Duplica o clipe logo após o original (na mesma faixa), limitado ao fim da cena. */
export function duplicateClip(p: Project, clipId: string): string | null {
  const f = findClip(p, clipId);
  if (!f) return null;
  const c = cloneClip(f.clip);
  const after = f.clip.start + f.clip.duration;
  c.start = round3(Math.max(0, Math.min(after, f.scene.duration - c.duration)));
  c.name = f.clip.name + ' (cópia)';
  f.scene.clips.splice(f.clipIndex + 1, 0, c);
  return c.id;
}

export function deleteClip(p: Project, clipId: string): boolean {
  const f = findClip(p, clipId);
  if (!f) return false;
  f.scene.clips.splice(f.clipIndex, 1);
  return true;
}

/** Corta o clipe no tempo global t. Retorna o id da segunda parte. */
export function splitClip(p: Project, clipId: string, globalT: number): string | null {
  const f = findClip(p, clipId);
  if (!f) return null;
  const { clip, scene } = f;
  const lt = round3(globalT - f.sceneStart - clip.start);
  if (lt < MIN_CLIP || clip.duration - lt < MIN_CLIP) return null;
  const b = cloneClip(clip);
  for (const prop of Object.keys(clip.keyframes) as AnimProp[]) {
    const v = valueAt(clip, prop, lt);
    const keys = clip.keyframes[prop] || [];
    const aKeys = keys.filter((k) => k.t < lt - 1e-6);
    const easing = (sortedKeys(clip, prop).filter((k) => k.t <= lt).pop() || keys[0]).easing;
    aKeys.push({ id: uid('kf_'), t: lt, value: v, easing });
    clip.keyframes[prop] = aKeys;
    const bKeys = (b.keyframes[prop] || []).filter((k) => k.t > lt + 1e-6).map((k) => ({ ...k, t: round3(k.t - lt) }));
    bKeys.unshift({ id: uid('kf_'), t: 0, value: v, easing });
    b.keyframes[prop] = bKeys;
  }
  b.start = round3(clip.start + lt);
  b.duration = round3(clip.duration - lt);
  clip.duration = lt;
  b.anim = { ...b.anim, in: 'none' };
  clip.anim = { ...clip.anim, out: 'none' };
  if (b.type === 'text' && clip.type === 'text') b.anim.in = 'none';
  scene.clips.splice(f.clipIndex + 1, 0, b);
  return b.id;
}

/** Move um clipe para um novo início global, possivelmente outra cena e outra faixa (do mesmo tipo). */
export function moveClip(p: Project, clipId: string, globalStart: number, trackId?: string) {
  const f = findClip(p, clipId);
  if (!f) return;
  const target = sceneAt(p, Math.max(0, globalStart + 1e-6));
  let local = globalStart - target.start;
  const clip = f.clip;
  if (target.scene !== f.scene) {
    f.scene.clips.splice(f.clipIndex, 1);
    target.scene.clips.push(clip);
  }
  if (clip.duration > target.scene.duration) clip.duration = round3(target.scene.duration);
  local = Math.min(Math.max(0, local), target.scene.duration - clip.duration);
  clip.start = round3(local);
  if (trackId) {
    const tr = p.tracks.find((t) => t.id === trackId);
    if (tr && tr.kind === clip.type) clip.trackId = trackId;
  }
}

/** Redimensiona pela borda: edge 'start' mantém o fim fixo, 'end' mantém o início. */
export function trimClip(p: Project, clipId: string, edge: 'start' | 'end', globalT: number) {
  const f = findClip(p, clipId);
  if (!f) return;
  const c = f.clip;
  const lt = globalT - f.sceneStart;
  if (edge === 'end') {
    const end = Math.min(f.scene.duration, Math.max(c.start + MIN_CLIP, lt));
    c.duration = round3(end - c.start);
  } else {
    const end = c.start + c.duration;
    const ns = Math.max(0, Math.min(end - MIN_CLIP, lt));
    const delta = ns - c.start;
    // Mantém os keyframes no mesmo instante absoluto.
    for (const arr of Object.values(c.keyframes)) for (const k of arr || []) k.t = round3(k.t - delta);
    c.start = round3(ns);
    c.duration = round3(end - ns);
  }
}

// ---------- Cenas ----------

export function addScene(p: Project, afterIndex: number): Scene {
  const s = createScene(p.scenes.length + 1);
  p.scenes.splice(afterIndex + 1, 0, s);
  return s;
}

export function duplicateScene(p: Project, sceneId: string): Scene | null {
  const i = p.scenes.findIndex((s) => s.id === sceneId);
  if (i < 0) return null;
  const s = JSON.parse(JSON.stringify(p.scenes[i])) as Scene;
  s.id = uid('scn_');
  s.name = p.scenes[i].name + ' (cópia)';
  s.clips = p.scenes[i].clips.map(cloneClip);
  p.scenes.splice(i + 1, 0, s);
  return s;
}

export function deleteScene(p: Project, sceneId: string): boolean {
  if (p.scenes.length <= 1) return false;
  const i = p.scenes.findIndex((s) => s.id === sceneId);
  if (i < 0) return false;
  p.scenes.splice(i, 1);
  return true;
}

export function moveScene(p: Project, from: number, to: number) {
  if (to < 0 || to >= p.scenes.length || from === to) return;
  const [s] = p.scenes.splice(from, 1);
  p.scenes.splice(to, 0, s);
}

export function setSceneDuration(scene: Scene, d: number) {
  scene.duration = round3(Math.max(0.5, Math.min(600, d)));
  for (const c of scene.clips) {
    if (c.start > scene.duration - MIN_CLIP) c.start = round3(Math.max(0, scene.duration - Math.min(c.duration, scene.duration)));
    if (c.start + c.duration > scene.duration) c.duration = round3(Math.max(MIN_CLIP, scene.duration - c.start));
  }
}

/** Valida e completa um projeto carregado do disco. */
export function normalizeProject(raw: any): Project {
  if (!raw || raw.format !== 'rafa-studio-project') throw new Error('Arquivo inválido: não é um projeto Rafa Studio.');
  const p = raw as Project;
  p.tracks ||= [];
  p.assets ||= [];
  p.assetFolders ||= [];
  p.scenes = (p.scenes || []).length ? p.scenes : [createScene(1)];
  for (const s of p.scenes) {
    s.clips ||= [];
    for (const c of s.clips) {
      c.keyframes ||= {};
      c.anim ||= { in: 'none', inDuration: 0.4, out: 'none', outDuration: 0.4 };
      if (!p.tracks.find((t) => t.id === c.trackId)) {
        const tr = p.tracks.find((t) => t.kind === c.type);
        if (tr) c.trackId = tr.id;
      }
    }
  }
  return p;
}
