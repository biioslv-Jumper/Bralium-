// Ações da Fase 2: keyframes (selecionar, mover, copiar, colar, duplicar), efeitos, câmera, partículas,
// transições, camadas e alinhamento.
import {
  Animatable, CopiedKey, copyKeysAt, moveKeyframesAt, pasteKeys, pruneKeyframes, round3, setPropAt, valueAt,
} from '../animation/props';
import { applyCameraPreset, CameraPresetId } from '../camera/camera';
import { createEffect } from '../effects/registry';
import { getDrawn } from '../engine/drawnCache';
import { applyMatrix, invertPoint } from '../engine/render';
import { cloneClip as cloneClipFn } from '../model/project';
import { createParticleClip, createTrack, uid } from '../model/defaults';
import { cameraOf, findClip, sceneAt, sceneStarts } from '../model/project';
import type { Clip, EffectType, ParticlePreset, Project, TransitionType } from '../model/types';
import { presetParams } from '../particles/particles';
import { ensureTrack, seek, select } from './actions';
import { commit, getState, setState, toast } from './store';

// ---------- Donos de keyframes ----------

export interface KeyOwner { obj: Animatable; start: number; duration: number; label: string }

/** Resolve 'clip:<id>' ou 'cam:<sceneId>' dentro de um projeto (rascunho ou atual). */
export function resolveOwner(p: Project, owner: string): KeyOwner | null {
  if (owner.startsWith('clip:')) {
    const f = findClip(p, owner.slice(5));
    return f ? { obj: f.clip, start: f.sceneStart + f.clip.start, duration: f.clip.duration, label: f.clip.name } : null;
  }
  if (owner.startsWith('cam:')) {
    const i = p.scenes.findIndex((s) => s.id === owner.slice(4));
    if (i < 0) return null;
    return { obj: cameraOf(p.scenes[i]), start: sceneStarts(p)[i], duration: p.scenes[i].duration, label: `Câmera · ${p.scenes[i].name}` };
  }
  return null;
}

export function currentOwner(): string | null {
  const s = getState().selection;
  if (s.clipId) return 'clip:' + s.clipId;
  if (s.cameraSceneId) return 'cam:' + s.cameraSceneId;
  return null;
}

export function selectKey(owner: string, t: number) {
  const p = getState().project;
  const o = resolveOwner(p, owner);
  if (!o) return;
  if (owner.startsWith('clip:')) select({ clipId: owner.slice(5), key: { owner, t } });
  else select({ cameraSceneId: owner.slice(4), key: { owner, t } });
  seek(o.start + t);
}

export function moveKeys(owner: string, from: number, to: number, mergeKey: string) {
  const fps = getState().project.settings.fps;
  const snapped = Math.round(to * fps) / fps;
  commit('Mover keyframe', (p) => { const o = resolveOwner(p, owner); if (o) moveKeyframesAt(o.obj, from, snapped, fps); }, { merge: mergeKey });
  setState({ selection: { ...getState().selection, key: { owner, t: round3(Math.max(0, snapped)) } } });
}

export function deleteSelectedKeys() {
  const k = getState().selection.key;
  if (!k) return;
  const fps = getState().project.settings.fps;
  commit('Excluir keyframes', (p) => {
    const o = resolveOwner(p, k.owner);
    if (!o) return;
    for (const path of Object.keys(o.obj.keyframes)) {
      const left = o.obj.keyframes[path].filter((x) => Math.abs(x.t - k.t) > 0.5 / fps);
      if (left.length) o.obj.keyframes[path] = left; else delete o.obj.keyframes[path];
    }
  });
  setState({ selection: { ...getState().selection, key: null } });
}

// ---------- Área de transferência ----------

let clipboard: { kind: 'keys'; keys: CopiedKey[] } | { kind: 'clip'; clip: Clip } | null = null;

export function copySelection() {
  const s = getState();
  const fps = s.project.settings.fps;
  if (s.selection.key) {
    const o = resolveOwner(s.project, s.selection.key.owner);
    if (!o) return;
    const keys = copyKeysAt(o.obj, s.selection.key.t, fps);
    clipboard = { kind: 'keys', keys };
    toast(`${keys.length} keyframe(s) copiado(s)`);
  } else if (s.selection.clipId) {
    const f = findClip(s.project, s.selection.clipId);
    if (f) { clipboard = { kind: 'clip', clip: JSON.parse(JSON.stringify(f.clip)) }; toast('Clipe copiado'); }
  }
}

export function hasClipboard() { return clipboard?.kind; }

export function paste() {
  const s = getState();
  if (!clipboard) { toast('Nada copiado.'); return; }
  if (clipboard.kind === 'keys') {
    const owner = currentOwner();
    if (!owner) { toast('Selecione um clipe ou a câmera para colar keyframes.'); return; }
    const o = resolveOwner(s.project, owner)!;
    const lt = s.time - o.start;
    if (lt < -1e-6 || lt > o.duration + 1e-6) { toast('Posicione o cursor dentro do clipe para colar.'); return; }
    const keys = clipboard.keys;
    let n = 0;
    commit('Colar keyframes', (p) => { const oo = resolveOwner(p, owner); if (oo) n = pasteKeys(oo.obj, keys, lt); });
    setState({ selection: { ...getState().selection, key: { owner, t: round3(lt) } } });
    toast(`${n} keyframe(s) colado(s)`);
  } else {
    const src = clipboard.clip;
    let id = '';
    commit('Colar clipe', (p) => {
      const { scene, start } = sceneAt(p, s.time);
      const c = cloneClipFn(src);
      c.start = round3(Math.max(0, Math.min(s.time - start, scene.duration - Math.min(c.duration, scene.duration))));
      c.duration = Math.min(c.duration, scene.duration);
      if (!p.tracks.find((t) => t.id === c.trackId)) c.trackId = ensureTrack(p, c.type);
      scene.clips.push(c);
      id = c.id;
    });
    select({ clipId: id });
  }
}

export function duplicateSelectedKeys() {
  const s = getState();
  const k = s.selection.key;
  if (!k) return;
  const o = resolveOwner(s.project, k.owner);
  if (!o) return;
  const fps = s.project.settings.fps;
  const lt = s.time - o.start;
  const target = Math.abs(lt - k.t) < 0.5 / fps ? k.t + 0.5 : lt;
  if (target > o.duration) { toast('O destino fica fora do clipe.'); return; }
  const keys = copyKeysAt(o.obj, k.t, fps);
  commit('Duplicar keyframes', (p) => { const oo = resolveOwner(p, k.owner); if (oo) pasteKeys(oo.obj, keys, target); });
  selectKey(k.owner, round3(target));
}

// ---------- Efeitos ----------

export type FxTarget = { clipId: string } | { sceneId: string };

function fxHost(p: Project, target: FxTarget) {
  if ('clipId' in target) { const c = findClip(p, target.clipId)?.clip; return c ? { obj: c as Animatable, effects: c.effects } : null; }
  const s = p.scenes.find((x) => x.id === target.sceneId);
  return s ? { obj: cameraOf(s), effects: s.effects } : null;
}

export function addEffect(target: FxTarget, type: EffectType) {
  commit('Adicionar efeito', (p) => { fxHost(p, target)?.effects.push(createEffect(type)); });
}

export function removeEffect(target: FxTarget, fxId: string) {
  commit('Remover efeito', (p) => {
    const h = fxHost(p, target);
    if (!h) return;
    const i = h.effects.findIndex((e) => e.id === fxId);
    if (i >= 0) h.effects.splice(i, 1);
    pruneKeyframes(h.obj);
  });
}

export function updateEffect(target: FxTarget, fxId: string, fn: (fx: Clip['effects'][number]) => void, merge?: string) {
  commit('Editar efeito', (p) => { const fx = fxHost(p, target)?.effects.find((e) => e.id === fxId); if (fx) fn(fx); }, { merge });
}

export function moveEffect(target: FxTarget, fxId: string, dir: -1 | 1) {
  commit('Ordem dos efeitos', (p) => {
    const list = fxHost(p, target)?.effects;
    if (!list) return;
    const i = list.findIndex((e) => e.id === fxId), j = i + dir;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
  });
}

/** Valor numérico de parâmetro de efeito, respeitando keyframes (caminho fx.<id>.<param>). */
export function setEffectParam(target: FxTarget, fxId: string, key: string, value: number, lt: number, merge?: string) {
  commit('Parâmetro do efeito', (p) => {
    const h = fxHost(p, target);
    if (h) setPropAt(h.obj, `fx.${fxId}.${key}`, lt, value, p.settings.fps);
  }, { merge });
}

// ---------- Partículas ----------

export function addParticles(preset: ParticlePreset) {
  const s = getState();
  let id = '';
  commit('Adicionar partículas', (p) => {
    const { scene, start } = sceneAt(p, s.time);
    const local = Math.max(0, Math.min(s.time - start, scene.duration - 0.5));
    const st = local < 0.05 ? 0 : round3(local);
    const params = presetParams(preset, p.settings.width, p.settings.height);
    const c = createParticleClip(ensureTrack(p, 'particles'), st, round3(scene.duration - st), preset, params);
    c.name = ({ smoke: 'Fumaça', fire: 'Fogo', rain: 'Chuva', snow: 'Neve', dust: 'Poeira', sparks: 'Faíscas', stars: 'Estrelas', magic: 'Mágicas' } as Record<string, string>)[preset];
    if (preset === 'fire' || preset === 'smoke' || preset === 'sparks') c.transform.y = Math.round(p.settings.height * 0.3);
    scene.clips.push(c);
    id = c.id;
  });
  select({ clipId: id });
}

// ---------- Câmera e transições ----------

export function cameraPreset(sceneId: string, preset: CameraPresetId, focus?: { x: number; y: number }, intensity = 1) {
  commit('Câmera: ' + preset, (p) => { const sc = p.scenes.find((x) => x.id === sceneId); if (sc) applyCameraPreset(p, sc, preset, focus, intensity); });
  select({ cameraSceneId: sceneId });
}

export function resetCamera(sceneId: string) {
  commit('Redefinir câmera', (p) => {
    const sc = p.scenes.find((x) => x.id === sceneId);
    if (sc) { for (const k of Object.keys(sc.camera.keyframes)) if (!k.startsWith('fx.')) delete sc.camera.keyframes[k]; Object.assign(sc.camera.transform, { x: 0, y: 0, zoom: 100, rotation: 0, shake: 0 }); }
  });
}

export function setTransition(sceneId: string, type: TransitionType, duration?: number, merge?: string) {
  commit('Transição', (p) => {
    const sc = p.scenes.find((x) => x.id === sceneId);
    if (!sc) return;
    sc.transition.type = type;
    if (duration != null) sc.transition.duration = round3(Math.max(0.1, Math.min(sc.duration, duration)));
  }, { merge });
}

// ---------- Camadas ----------

export function duplicateTrack(trackId: string) {
  let newId = '';
  commit('Duplicar camada', (p) => {
    const i = p.tracks.findIndex((t) => t.id === trackId);
    if (i < 0) return;
    const t = { ...p.tracks[i], id: uid('trk_'), name: p.tracks[i].name + ' (cópia)' };
    p.tracks.splice(i, 0, t);
    newId = t.id;
    for (const s of p.scenes) {
      for (const c of s.clips.filter((x) => x.trackId === trackId)) { const n = cloneClipFn(c); n.trackId = t.id; s.clips.push(n); }
    }
  });
  if (newId) select({ trackId: newId });
}

export function addLayer(kind: 'image' | 'text' | 'particles') {
  let id = '';
  commit('Nova camada', (p) => { const t = createTrack(kind, p.tracks.filter((x) => x.kind === kind).length + 1); p.tracks.unshift(t); id = t.id; });
  select({ trackId: id });
}

// ---------- Alinhamento ----------

export type AlignMode = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';

/** Alinha o clipe selecionado ao quadro usando a caixa realmente desenhada na prévia (considera câmera e rotação). */
export function alignSelected(mode: AlignMode) {
  const s = getState();
  const id = s.selection.clipId;
  const it = getDrawn(id);
  const f = findClip(s.project, id);
  if (!it || !f) { toast('Selecione um elemento visível na prévia.'); return; }
  const { width: W, height: H } = s.project.settings;
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => applyMatrix(it.m, (x * it.w) / 2, (y * it.h) / 2));
  const minX = Math.min(...corners.map((c) => c.x)), maxX = Math.max(...corners.map((c) => c.x));
  const minY = Math.min(...corners.map((c) => c.y)), maxY = Math.max(...corners.map((c) => c.y));
  let dx = 0, dy = 0;
  if (mode === 'left') dx = -minX;
  if (mode === 'right') dx = W - maxX;
  if (mode === 'hcenter') dx = W / 2 - (minX + maxX) / 2;
  if (mode === 'top') dy = -minY;
  if (mode === 'bottom') dy = H - maxY;
  if (mode === 'vcenter') dy = H / 2 - (minY + maxY) / 2;
  // Converte o deslocamento do quadro para o mundo (desfaz zoom/rotação da câmera).
  const o = invertPoint(it.pm, it.pm[4] + dx, it.pm[5] + dy);
  const lt = s.time - f.sceneStart - f.clip.start;
  commit('Alinhar', (p) => {
    const c = findClip(p, id)!.clip;
    setPropAt(c, 'x', lt, Math.round(valueAt(c, 'x', lt) + o.x), p.settings.fps);
    setPropAt(c, 'y', lt, Math.round(valueAt(c, 'y', lt) + o.y), p.settings.fps);
  });
}
