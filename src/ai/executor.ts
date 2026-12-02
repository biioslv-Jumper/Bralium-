// Executor de comandos: aplica operações da IA ao rascunho do projeto, usando as mesmas funções do editor.
// Tudo acontece dentro de um único commit, então cada ação da IA pode ser desfeita com Ctrl+Z.
import { addKeyframe, round3, setPropAt, valueAt } from '../animation/props';
import { applyCameraPreset } from '../camera/camera';
import { createEffect, effectDef } from '../effects/registry';
import { CAPTION_STYLES } from '../engine/captions';
import {
  createAudioClip, createImageClip, createParticleClip, createScene, createSubtitleClip, createTextClip, createTrack, FORMAT_PRESETS, TEXT_STYLE_PRESETS,
} from '../model/defaults';
import {
  cameraOf, cloneClip, deleteClip, duplicateScene, findClip, sceneAt, sceneStarts, setSceneDuration, totalDuration,
} from '../model/project';
import type { AudioRole, Clip, Project, Scene, TrackKind } from '../model/types';
import { presetParams } from '../particles/particles';
import { chunkWords, timeWords } from '../subtitles/timing';
import type { ApplyResult, ClipRef, NumOrRel, Op, SceneRef } from './types';

export interface ExecEnv { time: number; selectedClipId: string | null }

const PARTICLE_NAMES: Record<string, string> = { smoke: 'Fumaça', fire: 'Fogo', rain: 'Chuva', snow: 'Neve', dust: 'Poeira', sparks: 'Faíscas', stars: 'Estrelas', magic: 'Mágicas' };

function rel(base: number, v: NumOrRel | undefined): number {
  if (v == null) return base;
  if (typeof v === 'number') return v;
  const s = String(v).trim();
  const n = parseFloat(s.slice(1));
  if (s.startsWith('+')) return base + n;
  if (s.startsWith('-')) return base - n;
  if (s.startsWith('*') || s.startsWith('x')) return base * n;
  return Number(s);
}

/** Faixa do tipo pedido onde o intervalo [start, end) da cena não colide com outro clipe (senão cria uma faixa nova). */
function track(p: Project, kind: TrackKind, role?: AudioRole, scene?: Scene, start = 0, end = Infinity): string {
  const candidates = p.tracks.filter((x) => x.kind === kind && !x.locked && (!role || x.role === role));
  const free = candidates.find((t) => !scene || !scene.clips.some((c) => c.trackId === t.id && c.start < end - 1e-6 && c.start + c.duration > start + 1e-6));
  const t = free || (scene ? null : candidates[0]);
  if (t) return t.id;
  const nt = createTrack(kind, candidates.length + 1, role);
  if (kind === 'audio') p.tracks.push(nt); else p.tracks.unshift(nt);
  return nt.id;
}

/** Faixa com nome fixo em posição de fundo: 'Cenário' fica abaixo de tudo; 'Atrás' (partículas) fica logo acima do cenário. */
function layerTrack(p: Project, kind: TrackKind, name: string, scene: Scene, start: number, end: number): string {
  const free = p.tracks.find((t) => t.kind === kind && t.name === name && !t.locked && !scene.clips.some((c) => c.trackId === t.id && c.start < end - 1e-6 && c.start + c.duration > start + 1e-6));
  if (free) return free.id;
  const nt = createTrack(kind, 1);
  nt.name = name;
  const bg = p.tracks.findIndex((t) => t.name === 'Cenário');
  const firstAudio = p.tracks.findIndex((t) => t.kind === 'audio');
  const at = name === 'Cenário' ? (firstAudio < 0 ? p.tracks.length : firstAudio) : bg >= 0 ? bg : firstAudio < 0 ? p.tracks.length : firstAudio;
  p.tracks.splice(at, 0, nt);
  return nt.id;
}

export function applyOps(p: Project, ops: Op[], env: ExecEnv): ApplyResult {
  const res: ApplyResult = { summary: [], createdScenes: [], createdClips: [], warnings: [] };
  const W = () => p.settings.width, H = () => p.settings.height;
  const labels: Record<string, string> = {};
  const created = (id: string, label?: string) => { res.createdClips.push(id); if (label) labels[label] = id; };

  const scene = (ref: SceneRef | undefined): Scene | null => {
    if (ref == null || ref === 'current') return sceneAt(p, env.time).scene;
    if (ref === 'last') return p.scenes[p.scenes.length - 1];
    if (typeof ref === 'string' && ref.startsWith('$')) { const id = res.createdScenes[Number(ref.slice(1)) - 1]; return p.scenes.find((s) => s.id === id) || null; }
    const n = Number(ref);
    if (Number.isFinite(n)) return p.scenes[n - 1] || null;
    return p.scenes.find((s) => s.id === ref || s.name.toLowerCase() === String(ref).toLowerCase()) || null;
  };

  const clip = (ref: ClipRef | undefined): Clip | null => {
    if (ref == null || ref === 'selected') return findClip(p, env.selectedClipId)?.clip || null;
    if (typeof ref === 'string') {
      if (ref.startsWith('@')) return findClip(p, labels[ref.slice(1)])?.clip || null;
      if (ref.startsWith('$')) return findClip(p, res.createdClips[Number(ref.slice(1)) - 1])?.clip || null;
      return findClip(p, ref)?.clip || null;
    }
    const pool = (ref.scene != null ? [scene(ref.scene)].filter(Boolean) as Scene[] : p.scenes).flatMap((s) => s.clips);
    const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const list = pool.filter((c) => (!ref.type || c.type === ref.type)
      && (!ref.name || norm(c.name).includes(norm(ref.name)))
      && (!ref.text || ((c.type === 'text' || c.type === 'subtitle') && norm(c.text).includes(norm(ref.text)))));
    return list[ref.index ?? 0] || null;
  };

  const placeStart = (s: Scene, start?: number) => round3(Math.max(0, Math.min(start ?? 0, s.duration - 0.2)));

  for (const o of ops) {
    try {
      switch (o.op) {
        case 'setFormat': {
          const f = FORMAT_PRESETS.find((x) => x.id === o.preset);
          if (!f) { res.warnings.push(`Formato desconhecido: ${o.preset}`); break; }
          p.settings.presetId = f.id; p.settings.width = f.width; p.settings.height = f.height;
          res.summary.push(`Formato ${f.label} (${f.width}×${f.height})`);
          break;
        }
        case 'setProjectName': p.name = o.name; break;
        case 'clearProject': {
          p.scenes = [createScene(1)];
          res.summary.push('Projeto limpo');
          break;
        }
        case 'addScene': {
          const s = createScene(p.scenes.length + 1, Math.max(0.5, o.duration || 4));
          if (o.name) s.name = o.name;
          if (o.background) s.background = o.background;
          if (o.notes) s.notes = o.notes;
          if (o.at === 'start') p.scenes.unshift(s);
          else if (typeof o.at === 'number') p.scenes.splice(Math.max(0, Math.min(p.scenes.length, o.at - 1)), 0, s);
          else p.scenes.push(s);
          res.createdScenes.push(s.id);
          res.summary.push(`Cena "${s.name}" (${s.duration}s)`);
          break;
        }
        case 'setScene': {
          const s = scene(o.scene);
          if (!s) { res.warnings.push('Cena não encontrada'); break; }
          if (o.name) s.name = o.name;
          if (o.background) s.background = o.background;
          if (o.notes != null) s.notes = o.notes;
          if (o.duration != null) setSceneDuration(s, rel(s.duration, o.duration));
          res.summary.push(`Cena "${s.name}" ajustada`);
          break;
        }
        case 'deleteScene': {
          const s = scene(o.scene);
          if (!s || p.scenes.length < 2) { res.warnings.push('Não foi possível excluir a cena'); break; }
          p.scenes.splice(p.scenes.indexOf(s), 1);
          res.summary.push(`Cena "${s.name}" excluída`);
          break;
        }
        case 'duplicateScene': {
          const s = scene(o.scene);
          if (!s) break;
          const d = duplicateScene(p, s.id);
          if (d) { res.createdScenes.push(d.id); res.summary.push(`Cena "${s.name}" duplicada`); }
          break;
        }
        case 'addText': {
          const s = scene(o.scene);
          if (!s) break;
          const preset = TEXT_STYLE_PRESETS.find((x) => x.id === (o.preset || 'titulo'));
          const st = placeStart(s, o.start);
          const c = createTextClip(track(p, 'text', undefined, s, st, st + (o.duration ?? s.duration)), st, round3(Math.min(o.duration ?? s.duration - st, s.duration - st)), o.text, preset?.style);
          if (o.x != null) c.transform.x = o.x;
          if (o.y != null) c.transform.y = o.y;
          if (o.animIn) c.anim.in = o.animIn;
          if (o.animOut) c.anim.out = o.animOut;
          s.clips.push(c);
          created(c.id, o.label);
          res.summary.push(`Texto "${o.text.slice(0, 30)}"`);
          break;
        }
        case 'addImage': {
          const s = scene(o.scene);
          const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
          const a = p.assets.find((x) => x.id === o.asset) || p.assets.find((x) => x.kind === 'image' && norm(x.name).includes(norm(o.asset)));
          if (!s || !a || a.kind !== 'image') { res.warnings.push(`Imagem "${o.asset}" não encontrada nos assets`); break; }
          const st = placeStart(s, o.start);
          const en = st + (o.duration ?? s.duration);
          const c = createImageClip(o.background ? layerTrack(p, 'image', 'Cenário', s, st, en) : track(p, 'image', undefined, s, st, en), a, st, round3(Math.min(o.duration ?? s.duration - st, s.duration - st)));
          if (o.background) { c.fit = 'cover'; c.name = 'Cenário: ' + a.name.replace(/\.[^.]+$/, ''); }
          if (o.x != null) c.transform.x = o.x;
          if (o.y != null) c.transform.y = o.y;
          if (o.scale != null) c.transform.scale = o.scale;
          if (o.fit) c.fit = o.fit;
          if (o.animIn) c.anim.in = o.animIn;
          s.clips.push(c);
          created(c.id, o.label);
          res.summary.push(`Imagem "${a.name}"`);
          break;
        }
        case 'addParticles': {
          const s = scene(o.scene);
          if (!s) break;
          const st = placeStart(s, o.start);
          const params = presetParams(o.preset, W(), H());
          if (o.count) params.count = o.count;
          // Atrás do personagem (cenário): emissor largo, como uma cidade pegando fogo / névoa no horizonte.
          if (o.behind && o.preset === 'smoke') Object.assign(params, { emitterW: W() * 1.2, emitterH: 80, count: 110, size: 170, speed: 70, color1: '#8f8a93', color2: '#2a2228', grow: 2 });
          if (o.behind && o.preset === 'fire') Object.assign(params, { emitterW: W() * 0.95, count: 320, size: 40 });
          const pen = st + (o.duration ?? s.duration);
          const c = createParticleClip(o.behind ? layerTrack(p, 'particles', 'Atrás', s, st, pen) : track(p, 'particles', undefined, s, st, pen), st, round3(Math.min(o.duration ?? s.duration - st, s.duration - st)), o.preset, params);
          c.name = PARTICLE_NAMES[o.preset] || 'Partículas';
          if (o.preset === 'fire' || o.preset === 'smoke' || o.preset === 'sparks') c.transform.y = Math.round(H() * (o.behind ? 0.4 : 0.3));
          if (o.opacity != null) c.transform.opacity = o.opacity;
          s.clips.push(c);
          created(c.id, o.label);
          res.summary.push(`Partículas: ${c.name}`);
          break;
        }
        case 'addAudio': {
          const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
          const a = p.assets.find((x) => x.id === o.asset) || p.assets.find((x) => x.kind === 'audio' && norm(x.name).includes(norm(o.asset)))
            || (o.asset === '*' ? p.assets.find((x) => x.kind === 'audio') : undefined);
          if (!a) { res.warnings.push('Nenhum áudio encontrado nos assets. Importe uma música (MP3/WAV) primeiro.'); break; }
          const s = scene(o.scene ?? 1)!;
          const si = p.scenes.indexOf(s);
          const st = placeStart(s, o.start);
          const remaining = totalDuration(p) - sceneStarts(p)[si] - st;
          const role = o.role || 'music';
          const c = createAudioClip(track(p, 'audio', role), a, st, round3(Math.max(0.1, Math.min(a.duration || remaining, remaining))));
          if (role === 'music') { c.fadeIn = 0.5; c.fadeOut = Math.min(1.5, c.duration / 4); c.volume = o.volume ?? 80; }
          else if (o.volume != null) c.volume = o.volume;
          s.clips.push(c);
          res.createdClips.push(c.id);
          res.summary.push(`Áudio "${a.name}" (${role === 'music' ? 'música' : role})`);
          break;
        }
        case 'setClip': {
          const c = clip(o.clip);
          if (!c) { res.warnings.push('Elemento não encontrado'); break; }
          const f = findClip(p, c.id)!;
          const lt = Math.min(c.duration, Math.max(0, env.time - f.sceneStart - c.start));
          const fps = p.settings.fps;
          for (const k of ['x', 'y', 'scale', 'rotation', 'opacity'] as const) {
            if (o[k] != null) setPropAt(c, k, lt, round3(rel(valueAt(c, k, lt), o[k])), fps);
          }
          if (o.volume != null && (c.type === 'audio' || c.type === 'video')) setPropAt(c, 'volume', lt, rel(valueAt(c, 'volume', lt), o.volume), fps);
          if (o.duration != null) c.duration = round3(Math.max(0.1, Math.min(rel(c.duration, o.duration), (c.type === 'audio' ? totalDuration(p) - f.sceneStart : f.scene.duration) - c.start)));
          if (o.start != null) c.start = round3(Math.max(0, Math.min(rel(c.start, o.start), f.scene.duration - c.duration)));
          if (o.animIn) c.anim.in = o.animIn;
          if (o.animOut) c.anim.out = o.animOut;
          if (c.type === 'text' || c.type === 'subtitle') {
            if (o.text != null) { c.text = o.text; c.name = o.text.slice(0, 24); if (c.type === 'subtitle') c.words = []; }
            if (o.size != null) {
              if (c.keyframes['text.size']?.length) setPropAt(c, 'text.size', lt, rel(valueAt(c, 'text.size', lt), o.size), fps);
              else c.style.size = Math.round(Math.max(6, rel(c.style.size, o.size)));
            }
            if (o.color) c.style.color = o.color;
            if (o.font) c.style.font = o.font;
            if (o.weight) { c.style.weight = o.weight; c.style.bold = o.weight >= 600; }
          } else if (o.size != null) setPropAt(c, 'scale', lt, round3(rel(valueAt(c, 'scale', lt), o.size)), fps);
          res.summary.push(`"${c.name}" alterado`);
          break;
        }
        case 'animate': {
          const c = clip(o.clip);
          if (!c) { res.warnings.push('Elemento não encontrado para animar'); break; }
          const t0 = Math.max(0, o.start ?? 0), t1 = Math.min(c.duration, o.end ?? c.duration);
          const from = o.from ?? valueAt(c, o.prop, t0);
          c.keyframes[o.prop] = [];
          addKeyframe(c, o.prop, t0, from, o.easing || 'easeInOut');
          addKeyframe(c, o.prop, t1, round3(rel(from, o.to)), o.easing || 'easeInOut');
          res.summary.push(`Animação de ${o.prop} em "${c.name}"`);
          break;
        }
        case 'retime': {
          const c = clip(o.clip);
          if (!c) { res.warnings.push('Elemento não encontrado'); break; }
          const f = findClip(p, c.id)!;
          const limit = (c.type === 'audio' ? totalDuration(p) - f.sceneStart : f.scene.duration) - c.start;
          const nd = round3(Math.max(0.1, Math.min(o.duration, limit)));
          if (nd < o.duration - 1e-6) {
            // A cena precisa crescer para caber a nova duração.
            if (c.type !== 'audio') { setSceneDuration(f.scene, c.start + o.duration); }
          }
          const finalD = round3(Math.max(0.1, Math.min(o.duration, (c.type === 'audio' ? totalDuration(p) - f.sceneStart : f.scene.duration) - c.start)));
          const k = finalD / c.duration;
          for (const arr of Object.values(c.keyframes)) for (const kf of arr) kf.t = round3(kf.t * k);
          c.anim.inDuration = round3(c.anim.inDuration * Math.min(k, 3));
          c.anim.outDuration = round3(c.anim.outDuration * Math.min(k, 3));
          c.duration = finalD;
          res.summary.push(`"${c.name}" com ${finalD}s`);
          break;
        }
        case 'replaceAsset': {
          const c = clip(o.clip);
          const norm = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
          if (!c || !('assetId' in c)) { res.warnings.push('Elemento de mídia não encontrado'); break; }
          const kind = c.type === 'audio' ? 'audio' : c.type === 'video' ? 'video' : 'image';
          const a = p.assets.find((x) => x.id === o.asset) || p.assets.find((x) => x.kind === kind && norm(x.name).includes(norm(o.asset)));
          if (!a) { res.warnings.push(`"${o.asset}" não encontrado nos assets`); break; }
          c.assetId = a.id;
          if (c.type === 'image') c.swaps = [];
          if (c.type === 'audio' || c.type === 'video') c.trimIn = 0;
          res.summary.push(`"${c.name}" agora usa "${a.name}"`);
          c.name = a.name;
          break;
        }
        case 'deleteClip': {
          const c = clip(o.clip);
          if (!c) { res.warnings.push('Elemento não encontrado'); break; }
          deleteClip(p, c.id);
          res.summary.push(`"${c.name}" removido`);
          break;
        }
        case 'duplicateClip': {
          const c = clip(o.clip);
          if (!c) break;
          const f = findClip(p, c.id)!;
          const d = cloneClip(c);
          d.name = c.name + ' (cópia)';
          f.scene.clips.push(d);
          res.createdClips.push(d.id);
          res.summary.push(`"${c.name}" duplicado`);
          break;
        }
        case 'addEffect': {
          if (!effectDef(o.effect)) { res.warnings.push(`Efeito desconhecido: ${o.effect}`); break; }
          const fx = createEffect(o.effect);
          if (o.params) Object.assign(fx.params, o.params);
          const c = o.clip != null ? clip(o.clip) : null;
          if (c) c.effects.push(fx);
          else { const s = scene(o.scene); if (!s) break; s.effects.push(fx); }
          res.summary.push(`Efeito ${effectDef(o.effect)!.label}${c ? ` em "${c.name}"` : ' na cena'}`);
          break;
        }
        case 'removeEffects': {
          const c = o.clip != null ? clip(o.clip) : null;
          const list = c ? c.effects : scene(o.scene)?.effects;
          if (!list) break;
          const keep = list.filter((e) => o.effect && e.type !== o.effect);
          list.splice(0, list.length, ...keep);
          res.summary.push('Efeitos removidos');
          break;
        }
        case 'camera': {
          const s = scene(o.scene);
          if (!s) break;
          const fc = o.focus != null ? clip(o.focus) : null;
          let focus = fc ? { x: fc.transform.x, y: fc.transform.y } : undefined;
          // Ponto dentro da imagem (ex.: o olho): converte de 0–1 da imagem para coordenadas do quadro.
          if (fc && o.focusUV && fc.type === 'image') {
            const a = p.assets.find((x) => x.id === (fc as { assetId: string }).assetId);
            if (a?.width && a.height) {
              const fit = (fc as { fit?: string }).fit === 'cover' ? Math.max(W() / a.width, H() / a.height) : Math.min(W() / a.width, H() / a.height);
              const k = fit * (fc.transform.scale / 100);
              focus = { x: Math.round(fc.transform.x + (o.focusUV.u - 0.5) * a.width * k), y: Math.round(fc.transform.y + (o.focusUV.v - 0.5) * a.height * k) };
            }
          }
          applyCameraPreset(p, s, o.preset, focus, o.intensity ?? 1);
          res.summary.push(`Câmera "${o.preset}" na cena "${s.name}"`);
          break;
        }
        case 'cameraSpeed': {
          const s = scene(o.scene);
          if (!s) break;
          // Comprime (ou estica) o movimento: os keyframes ficam mais próximos do início da cena.
          const cam = cameraOf(s);
          const f = Math.max(0.1, o.factor);
          for (const arr of Object.values(cam.keyframes)) for (const k of arr) k.t = round3(Math.min(s.duration, k.t / f));
          if (s.camera.transform.shake) s.camera.shakeSpeed = Math.min(60, s.camera.shakeSpeed * f);
          res.summary.push(`Câmera ${f > 1 ? 'mais rápida' : 'mais lenta'} na cena "${s.name}"`);
          break;
        }
        case 'transition': {
          const s = scene(o.scene);
          if (!s) break;
          if (p.scenes.indexOf(s) === 0) { res.warnings.push('A primeira cena não tem transição de entrada'); break; }
          s.transition = { type: o.type, duration: round3(Math.max(0.1, Math.min(s.duration, o.duration ?? s.transition.duration ?? 0.5))) };
          res.summary.push(`Transição ${o.type} antes da cena "${s.name}"`);
          break;
        }
        case 'captions': {
          const words = o.text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
          const from = o.from ?? 0, to = o.to ?? totalDuration(p);
          const style = CAPTION_STYLES.find((x) => x.id === (o.styleId || 'shorts')) || CAPTION_STYLES[2];
          const chunks = chunkWords(timeWords(words, [{ start: from, end: to }]), o.wordsPerCaption || 3);
          const starts = sceneStarts(p);
          const tr = track(p, 'subtitle');
          for (const ch of chunks) {
            const gs = ch[0].start, ge = ch[ch.length - 1].end;
            const { scene: s, index } = sceneAt(p, gs + 1e-6);
            const ls = round3(gs - starts[index]);
            const dur = round3(Math.min(ge - gs, s.duration - ls));
            if (dur < 0.1) continue;
            const c = createSubtitleClip(tr, ls, dur, ch.map((w) => w.text).join(' '), style.style, style.id);
            c.captionAnim = style.anim; c.highlightColor = style.highlight;
            c.transform.y = Math.round(H() > W() ? H() * 0.2 : H() * 0.34);
            c.words = ch.map((w) => ({ text: w.text, start: round3(w.start - gs), end: round3(Math.min(dur, w.end - gs)) }));
            s.clips.push(c);
            res.createdClips.push(c.id);
          }
          res.summary.push(`${chunks.length} legenda(s)`);
          break;
        }
        case 'setTotalDuration': {
          const tot = totalDuration(p);
          const k = Math.max(0.05, o.seconds / tot);
          for (const s of p.scenes) setSceneDuration(s, s.duration * k);
          res.summary.push(`Duração total ≈ ${o.seconds}s`);
          break;
        }
        default:
          res.warnings.push(`Operação desconhecida: ${(o as { op: string }).op}`);
      }
    } catch (e) {
      res.warnings.push(`Falha em ${o.op}: ${(e as Error).message}`);
    }
  }
  if (!p.scenes.length) p.scenes.push(createScene(1));
  return res;
}
