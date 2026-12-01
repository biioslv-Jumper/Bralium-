// Propriedades animáveis genéricas: o mesmo sistema de keyframes serve para clipes, câmera, efeitos, texto e volume.
import { ease } from '../model/easing';
import { uid } from '../model/defaults';
import type { Effect, Keyframe, KeyframeMap, PropPath } from '../model/types';

export interface Animatable {
  keyframes: KeyframeMap;
  transform?: object;
  effects?: Effect[];
  style?: object;
  volume?: number;
  duration?: number;
}

export interface PropDef { id: PropPath; label: string; unit: string; step: number; min?: number; max?: number; precision?: number }

export const CLIP_PROPS: PropDef[] = [
  { id: 'x', label: 'Posição X', unit: 'px', step: 1 },
  { id: 'y', label: 'Posição Y', unit: 'px', step: 1 },
  { id: 'scale', label: 'Escala', unit: '%', step: 1, min: 0 },
  { id: 'scaleX', label: 'Escala X', unit: '%', step: 1 },
  { id: 'scaleY', label: 'Escala Y', unit: '%', step: 1 },
  { id: 'rotation', label: 'Rotação', unit: '°', step: 1 },
  { id: 'opacity', label: 'Opacidade', unit: '%', step: 1, min: 0, max: 100 },
  { id: 'blur', label: 'Desfoque', unit: 'px', step: 0.5, min: 0, max: 200, precision: 1 },
];

export const CAMERA_PROPS: PropDef[] = [
  { id: 'x', label: 'Câmera X', unit: 'px', step: 1 },
  { id: 'y', label: 'Câmera Y', unit: 'px', step: 1 },
  { id: 'zoom', label: 'Zoom', unit: '%', step: 1, min: 5, max: 2000 },
  { id: 'rotation', label: 'Rotação', unit: '°', step: 0.5, precision: 1 },
  { id: 'shake', label: 'Tremor', unit: 'px', step: 1, min: 0, max: 400 },
];

export const TEXT_PROPS: PropDef[] = [
  { id: 'text.size', label: 'Tamanho', unit: 'px', step: 1, min: 4, max: 800 },
  { id: 'text.letterSpacing', label: 'Espaçamento', unit: 'px', step: 0.5, min: -50, max: 200, precision: 1 },
];

export const MIN_GAP = 1e-6;
export function round3(n: number) { return Math.round(n * 1000) / 1000; }

export function getBase(obj: Animatable, path: PropPath): number {
  if (path.startsWith('fx.')) {
    const [, id, key] = path.split('.');
    const fx = obj.effects?.find((e) => e.id === id);
    const v = fx?.params[key];
    return typeof v === 'number' ? v : 0;
  }
  if (path.startsWith('text.')) {
    const v = (obj.style as Record<string, unknown> | undefined)?.[path.slice(5)];
    return typeof v === 'number' ? v : 0;
  }
  if (path === 'volume') return obj.volume ?? 100;
  return (obj.transform as Record<string, number> | undefined)?.[path] ?? 0;
}

export function setBase(obj: Animatable, path: PropPath, value: number) {
  if (path.startsWith('fx.')) {
    const [, id, key] = path.split('.');
    const fx = obj.effects?.find((e) => e.id === id);
    if (fx) fx.params[key] = value;
  } else if (path.startsWith('text.')) {
    if (obj.style) (obj.style as Record<string, unknown>)[path.slice(5)] = value;
  } else if (path === 'volume') obj.volume = value;
  else if (obj.transform) (obj.transform as Record<string, number>)[path] = value;
}

export function sortedKeys(obj: Animatable, path: PropPath): Keyframe[] {
  return [...(obj.keyframes[path] || [])].sort((a, b) => a.t - b.t);
}

export function isAnimated(obj: Animatable, path: PropPath) { return !!obj.keyframes[path]?.length; }

/** Valor da propriedade no tempo local. */
export function valueAt(obj: Animatable, path: PropPath, lt: number): number {
  const keys = obj.keyframes[path];
  if (!keys || !keys.length) return getBase(obj, path);
  const ks = keys.length > 1 ? sortedKeys(obj, path) : keys;
  if (lt <= ks[0].t) return ks[0].value;
  const last = ks[ks.length - 1];
  if (lt >= last.t) return last.value;
  for (let i = 0; i < ks.length - 1; i++) {
    const a = ks[i], b = ks[i + 1];
    if (lt >= a.t && lt <= b.t) {
      const span = b.t - a.t;
      const p = span <= 0 ? 1 : (lt - a.t) / span;
      return a.value + (b.value - a.value) * ease(a.easing, p);
    }
  }
  return last.value;
}

export function keyAt(obj: Animatable, path: PropPath, lt: number, fps: number): Keyframe | undefined {
  const tol = 0.5 / fps;
  return (obj.keyframes[path] || []).find((k) => Math.abs(k.t - lt) <= tol);
}

function clampT(obj: Animatable, lt: number) { return Math.min(obj.duration ?? Infinity, Math.max(0, lt)); }

/** Altera a propriedade: com keyframes ativos cria/atualiza um keyframe no tempo; senão muda o valor base. */
export function setPropAt(obj: Animatable, path: PropPath, lt: number, value: number, fps: number) {
  const keys = obj.keyframes[path];
  if (keys && keys.length) {
    const k = keyAt(obj, path, lt, fps);
    if (k) k.value = value;
    else keys.push({ id: uid('kf_'), t: round3(clampT(obj, lt)), value, easing: 'easeInOut' });
    keys.sort((a, b) => a.t - b.t);
  } else setBase(obj, path, value);
}

export function addKeyframe(obj: Animatable, path: PropPath, lt: number, value?: number, easing: Keyframe['easing'] = 'easeInOut') {
  const v = value ?? valueAt(obj, path, lt);
  const keys = obj.keyframes[path] || (obj.keyframes[path] = []);
  const t = round3(clampT(obj, lt));
  const existing = keys.find((k) => Math.abs(k.t - t) < 1e-4);
  if (existing) { existing.value = v; existing.easing = easing; return existing; }
  const k = { id: uid('kf_'), t, value: v, easing };
  keys.push(k);
  keys.sort((a, b) => a.t - b.t);
  return k;
}

export function removeKeyframe(obj: Animatable, path: PropPath, id: string) {
  const keys = obj.keyframes[path] || [];
  const k = keys.find((x) => x.id === id);
  const left = keys.filter((x) => x.id !== id);
  if (left.length) obj.keyframes[path] = left;
  else { delete obj.keyframes[path]; if (k) setBase(obj, path, k.value); }
}

/** Liga/desliga keyframe no tempo atual (botão ◆). */
export function toggleKeyframe(obj: Animatable, path: PropPath, lt: number, fps: number): 'added' | 'removed' {
  const existing = keyAt(obj, path, lt, fps);
  if (existing) { removeKeyframe(obj, path, existing.id); return 'removed'; }
  addKeyframe(obj, path, lt);
  return 'added';
}

export function clearKeyframes(obj: Animatable, path: PropPath, lt: number) {
  const v = valueAt(obj, path, lt);
  delete obj.keyframes[path];
  setBase(obj, path, v);
}

export function allKeyTimes(obj: Animatable): number[] {
  const set = new Set<number>();
  for (const arr of Object.values(obj.keyframes)) for (const k of arr || []) set.add(round3(k.t));
  return [...set].sort((a, b) => a - b);
}

/** Move todos os keyframes que estão no tempo `from` para `to` (arrastar o losango na timeline). */
export function moveKeyframesAt(obj: Animatable, from: number, to: number, fps: number) {
  const tol = 0.5 / fps;
  const t = round3(clampT(obj, to));
  for (const [path, arr] of Object.entries(obj.keyframes)) {
    const moving = arr.filter((k) => Math.abs(k.t - from) <= tol);
    if (!moving.length) continue;
    // Um keyframe existente no destino é substituído.
    obj.keyframes[path] = arr.filter((k) => moving.includes(k) || Math.abs(k.t - t) > tol);
    for (const k of moving) k.t = t;
    obj.keyframes[path].sort((a, b) => a.t - b.t);
  }
}

export interface CopiedKey { path: PropPath; value: number; easing: Keyframe['easing']; dt: number }

/** Copia os keyframes em um tempo (todas as propriedades). */
export function copyKeysAt(obj: Animatable, t: number, fps: number): CopiedKey[] {
  const tol = 0.5 / fps;
  const out: CopiedKey[] = [];
  for (const [path, arr] of Object.entries(obj.keyframes)) {
    for (const k of arr) if (Math.abs(k.t - t) <= tol) out.push({ path, value: k.value, easing: k.easing, dt: 0 });
  }
  return out;
}

/** Cola keyframes copiados no tempo `t` (só em propriedades que existem no destino). */
export function pasteKeys(obj: Animatable, keys: CopiedKey[], t: number): number {
  let n = 0;
  for (const c of keys) {
    if (c.path.startsWith('fx.') && !obj.effects?.find((e) => e.id === c.path.split('.')[1])) continue;
    if (c.path.startsWith('text.') && !obj.style) continue;
    addKeyframe(obj, c.path, t + c.dt, c.value, c.easing);
    n++;
  }
  return n;
}

/** Remove keyframes de efeitos que não existem mais. */
export function pruneKeyframes(obj: Animatable) {
  for (const path of Object.keys(obj.keyframes)) {
    if (path.startsWith('fx.') && !obj.effects?.find((e) => e.id === path.split('.')[1])) delete obj.keyframes[path];
    else if (!obj.keyframes[path]?.length) delete obj.keyframes[path];
  }
}

export function propLabel(path: PropPath, effects?: Effect[]): string {
  const all = [...CLIP_PROPS, ...TEXT_PROPS];
  const d = all.find((p) => p.id === path);
  if (d) return d.label;
  if (path === 'volume') return 'Volume';
  if (path === 'zoom') return 'Zoom';
  if (path === 'shake') return 'Tremor';
  if (path.startsWith('fx.')) {
    const [, id, key] = path.split('.');
    const fx = effects?.find((e) => e.id === id);
    return `${fx ? fx.type : 'efeito'} · ${key}`;
  }
  return path;
}
