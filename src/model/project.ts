// Operações puras sobre o projeto. Todas recebem um "rascunho" (cópia) e o modificam.
import {
  Animatable, addKeyframe, allKeyTimes, CLIP_PROPS, clearKeyframes, keyAt, round3, setPropAt, sortedKeys, toggleKeyframe, valueAt,
} from '../animation/props';
import { APP_VERSION, baseTransform, createScene, createTrack, DEFAULT_TEXT_STYLE, defaultCamera, NO_CROP, uid } from './defaults';
import type { Clip, Project, Scene, Track } from './types';

// Reexporta a API de keyframes (usada pela interface desde a Fase 1).
export { allKeyTimes, clearKeyframes, keyAt, round3, setPropAt, sortedKeys, toggleKeyframe, valueAt };
export const ANIM_PROPS = CLIP_PROPS;
export const MIN_CLIP = 0.1;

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

/**
 * Até onde um clipe pode ir, em tempo local da cena. Áudio pode atravessar as cenas seguintes
 * (uma música cobre o vídeo inteiro); os demais clipes ficam dentro da própria cena.
 */
export function clipLimit(p: Project, sceneIndex: number, clip: Clip): number {
  const scene = p.scenes[sceneIndex];
  if (clip.type !== 'audio') return scene.duration;
  return totalDuration(p) - sceneStarts(p)[sceneIndex];
}

/** Que tipo de clipe cada faixa aceita. */
export function trackAccepts(track: Track, clip: Clip) { return track.kind === clip.type; }

export function isVisual(c: Clip) { return c.type !== 'audio'; }

// ---------- Clipes ----------

/** Copia um clipe com novos ids (inclusive dos efeitos, reescrevendo os caminhos de keyframes 'fx.<id>.*'). */
export function cloneClip(clip: Clip): Clip {
  const c = JSON.parse(JSON.stringify(clip)) as Clip;
  c.id = uid('clp_');
  const remap: Record<string, string> = {};
  for (const fx of c.effects || []) { const n = uid('fx_'); remap[fx.id] = n; fx.id = n; }
  const kf: Clip['keyframes'] = {};
  for (const [path, arr] of Object.entries(c.keyframes)) {
    let np = path;
    if (path.startsWith('fx.')) { const [, id, key] = path.split('.'); np = `fx.${remap[id] || id}.${key}`; }
    kf[np] = arr.map((k) => ({ ...k, id: uid('kf_') }));
  }
  c.keyframes = kf;
  return c;
}

/** Duplica o clipe logo após o original (na mesma faixa), limitado ao fim da cena. */
export function duplicateClip(p: Project, clipId: string): string | null {
  const f = findClip(p, clipId);
  if (!f) return null;
  const c = cloneClip(f.clip);
  const after = f.clip.start + f.clip.duration;
  c.start = round3(Math.max(0, Math.min(after, clipLimit(p, f.sceneIndex, f.clip) - c.duration)));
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
  // Mapa de ids de efeito do original -> cópia (mesma ordem).
  const fxMap: Record<string, string> = {};
  clip.effects.forEach((fx, i) => { fxMap[fx.id] = b.effects[i].id; });
  b.keyframes = {};
  for (const path of Object.keys(clip.keyframes)) {
    const v = valueAt(clip, path, lt);
    const keys = sortedKeys(clip, path);
    const easing = (keys.filter((k) => k.t <= lt).pop() || keys[0]).easing;
    const aKeys = keys.filter((k) => k.t < lt - 1e-6);
    aKeys.push({ id: uid('kf_'), t: lt, value: v, easing });
    const bKeys = keys.filter((k) => k.t > lt + 1e-6).map((k) => ({ ...k, id: uid('kf_'), t: round3(k.t - lt) }));
    bKeys.unshift({ id: uid('kf_'), t: 0, value: v, easing });
    clip.keyframes[path] = aKeys;
    let bp = path;
    if (path.startsWith('fx.')) { const [, id, key] = path.split('.'); bp = `fx.${fxMap[id] || id}.${key}`; }
    b.keyframes[bp] = bKeys;
  }
  b.start = round3(clip.start + lt);
  b.duration = round3(clip.duration - lt);
  clip.duration = lt;
  b.anim = { ...b.anim, in: 'none' };
  clip.anim = { ...clip.anim, out: 'none' };
  // Mídia: a segunda parte começa mais adiante no arquivo de origem.
  if ((b.type === 'video' || b.type === 'audio') && (clip.type === 'video' || clip.type === 'audio')) {
    const speed = b.type === 'video' ? b.speed : 1;
    if (b.type === 'video' && b.reverse) { /* reverso: a 1ª parte mostra o fim da origem */ (clip as typeof b).trimIn = round3(clip.trimIn + b.duration * speed); }
    else b.trimIn = round3(clip.trimIn + lt * speed);
    if (b.type === 'audio' && clip.type === 'audio') { b.fadeIn = 0; clip.fadeOut = 0; }
  }
  if (b.type === 'subtitle' && clip.type === 'subtitle') {
    b.words = clip.words.filter((w) => w.start >= lt - 1e-6).map((w) => ({ ...w, start: round3(w.start - lt), end: round3(w.end - lt) }));
    clip.words = clip.words.filter((w) => w.start < lt - 1e-6).map((w) => ({ ...w, end: Math.min(w.end, lt) }));
    b.text = b.words.map((w) => w.text).join(' ') || b.text;
    clip.text = clip.words.map((w) => w.text).join(' ') || clip.text;
  }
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
  const limit = clipLimit(p, target.index, clip);
  if (clip.duration > limit) clip.duration = round3(limit);
  local = Math.min(Math.max(0, local), limit - clip.duration);
  clip.start = round3(local);
  if (trackId) {
    const tr = p.tracks.find((t) => t.id === trackId);
    if (tr && trackAccepts(tr, clip) && !tr.locked) clip.trackId = trackId;
  }
}

/** Redimensiona pela borda: edge 'start' mantém o fim fixo, 'end' mantém o início. */
export function trimClip(p: Project, clipId: string, edge: 'start' | 'end', globalT: number) {
  const f = findClip(p, clipId);
  if (!f) return;
  const c = f.clip;
  const lt = globalT - f.sceneStart;
  if (edge === 'end') {
    let end = Math.min(clipLimit(p, f.sceneIndex, c), Math.max(c.start + MIN_CLIP, lt));
    // Mídia não pode passar do fim do arquivo de origem.
    const srcDur = (c.type === 'video' || c.type === 'audio') ? p.assets.find((a) => a.id === c.assetId)?.duration : undefined;
    if (srcDur && c.type === 'audio') end = Math.min(end, c.start + Math.max(MIN_CLIP, srcDur - c.trimIn));
    if (srcDur && c.type === 'video' && !c.reverse) end = Math.min(end, c.start + Math.max(MIN_CLIP, (srcDur - c.trimIn) / c.speed));
    c.duration = round3(end - c.start);
  } else {
    const end = c.start + c.duration;
    let ns = Math.max(0, Math.min(end - MIN_CLIP, lt));
    // Mídia não pode começar antes do início do arquivo.
    if ((c.type === 'video' || c.type === 'audio')) {
      const speed = c.type === 'video' ? c.speed : 1;
      ns = Math.max(ns, c.start - c.trimIn / speed);
    }
    const delta = ns - c.start;
    for (const arr of Object.values(c.keyframes)) for (const k of arr || []) k.t = round3(k.t - delta);
    if (c.type === 'subtitle') for (const w of c.words) { w.start = round3(w.start - delta); w.end = round3(w.end - delta); }
    if (c.type === 'video' || c.type === 'audio') c.trimIn = round3(Math.max(0, c.trimIn + delta * (c.type === 'video' ? c.speed : 1)));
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
  // Efeitos da cena também ganham ids novos.
  const remap: Record<string, string> = {};
  for (const fx of s.effects) { const n = uid('fx_'); remap[fx.id] = n; fx.id = n; }
  for (const path of Object.keys(s.camera.keyframes)) {
    if (path.startsWith('fx.')) {
      const [, id, key] = path.split('.');
      s.camera.keyframes[`fx.${remap[id]}.${key}`] = s.camera.keyframes[path];
      delete s.camera.keyframes[path];
    }
  }
  p.scenes.splice(i + 1, 0, s);
  return s;
}

export function deleteScene(p: Project, sceneId: string): boolean {
  if (p.scenes.length <= 1) return false;
  const i = p.scenes.findIndex((s) => s.id === sceneId);
  if (i < 0) return false;
  p.scenes.splice(i, 1);
  if (p.scenes[0]) p.scenes[0].transition = { ...p.scenes[0].transition, type: 'none' };
  return true;
}

export function moveScene(p: Project, from: number, to: number) {
  if (to < 0 || to >= p.scenes.length || from === to) return;
  const [s] = p.scenes.splice(from, 1);
  p.scenes.splice(to, 0, s);
}

export function setSceneDuration(scene: Scene, d: number) {
  scene.duration = round3(Math.max(0.5, Math.min(600, d)));
  scene.camera.keyframes = Object.fromEntries(Object.entries(scene.camera.keyframes).map(([k, arr]) => [k, arr.filter((x) => x.t <= scene.duration + 1e-6)]).filter(([, arr]) => (arr as unknown[]).length));
  for (const c of scene.clips) {
    if (c.type === 'audio') continue; // áudio pode atravessar cenas
    if (c.start > scene.duration - MIN_CLIP) c.start = round3(Math.max(0, scene.duration - Math.min(c.duration, scene.duration)));
    if (c.start + c.duration > scene.duration) c.duration = round3(Math.max(MIN_CLIP, scene.duration - c.start));
  }
}

// ---------- Câmera ----------

/** A câmera usa o mesmo sistema de keyframes; o "dono" é a cena (duração = duração da cena). */
export function cameraOf(scene: Scene): Animatable {
  // Objeto-ponte: compartilha keyframes/transform da câmera e os efeitos da cena (mutações vão para a cena).
  return { keyframes: scene.camera.keyframes, transform: scene.camera.transform, effects: scene.effects, duration: scene.duration };
}

export { addKeyframe };

// ---------- Migração / validação ----------

/** Valida e completa um projeto carregado do disco, migrando versões antigas do formato. */
export function normalizeProject(raw: any): Project {
  if (!raw || raw.format !== 'rafa-studio-project') throw new Error('Arquivo inválido: não é um projeto Rafa Studio.');
  if (raw.version > 2) throw new Error(`Este projeto foi criado por uma versão mais nova do Rafa Studio (formato v${raw.version}).`);
  const p = raw as Project;
  p.version = 2;
  p.tracks ||= [];
  p.assets ||= [];
  p.assetFolders ||= [];
  p.characters ||= [];
  p.aiHistory ||= [];
  p.metadata = { ...(p.metadata || {}), app: 'Rafa Studio AI', appVersion: APP_VERSION };
  for (const t of p.tracks) {
    t.opacity ??= 100;
    t.blend ||= 'normal';
    if (t.kind === 'audio') { t.role ||= 'music'; t.volume ??= 100; t.muted ??= false; }
  }
  if (!p.tracks.some((t) => t.kind === 'particles')) {
    const idx = Math.max(0, p.tracks.findIndex((t) => t.kind === 'image'));
    p.tracks.splice(idx, 0, createTrack('particles', 1));
  }
  p.scenes = (p.scenes || []).length ? p.scenes : [createScene(1)];
  for (const s of p.scenes) {
    s.clips ||= [];
    s.camera ||= defaultCamera();
    s.camera.keyframes ||= {};
    s.camera.shakeSpeed ??= 10;
    s.effects ||= [];
    s.transition ||= { type: 'none', duration: 0.5 };
    for (const c of s.clips as any[]) {
      c.keyframes ||= {};
      c.effects ||= [];
      c.anim ||= { in: 'none', inDuration: 0.4, out: 'none', outDuration: 0.4 };
      c.transform = { ...baseTransform(), ...(c.transform || {}) };
      if (c.type === 'image' || c.type === 'video') c.crop ||= { ...NO_CROP };
      if (c.type === 'text' || c.type === 'subtitle') {
        c.style = { ...DEFAULT_TEXT_STYLE, ...c.style, gradient: { ...DEFAULT_TEXT_STYLE.gradient, ...(c.style?.gradient || {}) } };
        if (c.style.weight == null) c.style.weight = c.style.bold ? 700 : 400;
      }
      if (!p.tracks.find((t) => t.id === c.trackId && t.kind === c.type)) {
        let tr = p.tracks.find((t) => t.kind === c.type);
        if (!tr) { tr = createTrack(c.type, 1); p.tracks.push(tr); }
        c.trackId = tr.id;
      }
    }
  }
  return p;
}
