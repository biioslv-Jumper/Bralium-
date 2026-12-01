// EDIÇÃO AUTOMÁTICA (Fase 8.2): cortar silêncio, detectar momentos importantes, zoom automático,
// sincronizar cortes com a batida da música e cortes rápidos (jump cuts). Algoritmos puros e testáveis.
import { addKeyframe, round3 } from '../animation/props';
import { cameraOf, cloneClip, findClip, sceneStarts, setSceneDuration, totalDuration } from '../model/project';
import type { AudioClip, Project, Scene, VideoClip } from '../model/types';

type Seg = { start: number; end: number };

/** Trechos da ORIGEM que serão mantidos (fala + folga), dentro do intervalo usado pelo clipe. */
export function keptSourceSegments(clip: { trimIn: number; duration: number; speed?: number }, speech: Seg[], pad = 0.08, mergeGap = 0.2): Seg[] {
  const speed = clip.speed || 1;
  const a = clip.trimIn, b = clip.trimIn + clip.duration * speed;
  const segs = speech.map((s) => ({ start: Math.max(a, s.start - pad), end: Math.min(b, s.end + pad) })).filter((s) => s.end - s.start > 0.05);
  const out: Seg[] = [];
  for (const s of segs) {
    const last = out[out.length - 1];
    if (last && s.start - last.end < mergeGap) last.end = Math.max(last.end, s.end);
    else out.push({ ...s });
  }
  return out.map((s) => ({ start: round3(s.start), end: round3(s.end) }));
}

/**
 * Corta os silêncios de um clipe de áudio/vídeo: substitui o clipe por vários pedaços, um após o outro,
 * cada um apontando para um trecho com fala. Retorna quantos segundos foram removidos.
 */
export function cutSilence(p: Project, clipId: string, speech: Seg[], opts: { shrinkScene?: boolean } = {}): { removed: number; pieces: string[] } {
  const f = findClip(p, clipId);
  if (!f || (f.clip.type !== 'audio' && f.clip.type !== 'video')) return { removed: 0, pieces: [] };
  const clip = f.clip as AudioClip | VideoClip;
  const speed = clip.type === 'video' ? clip.speed : 1;
  const kept = keptSourceSegments({ trimIn: clip.trimIn, duration: clip.duration, speed }, speech);
  if (!kept.length) return { removed: 0, pieces: [] };
  const pieces: string[] = [];
  let t = clip.start;
  const idx = f.clipIndex;
  f.scene.clips.splice(idx, 1);
  kept.forEach((s, i) => {
    const c = cloneClip(clip) as AudioClip | VideoClip;
    c.keyframes = {};
    c.trimIn = s.start;
    c.duration = round3((s.end - s.start) / speed);
    c.start = round3(t);
    c.name = `${clip.name} (${i + 1})`;
    if (c.type === 'audio') { c.fadeIn = Math.min(0.03, c.duration / 4); c.fadeOut = Math.min(0.03, c.duration / 4); }
    t += c.duration;
    f.scene.clips.splice(idx + i, 0, c);
    pieces.push(c.id);
  });
  const removed = round3(clip.duration - (t - clip.start));
  if (opts.shrinkScene && clip.type === 'video') {
    const end = Math.max(...f.scene.clips.filter((c) => c.type !== 'audio').map((c) => c.start + c.duration));
    if (end < f.scene.duration) setSceneDuration(f.scene, end);
  }
  return { removed, pieces };
}

/** Picos de energia (momentos de destaque), separados por pelo menos `minGap` segundos. */
export function findPeaks(energy: number[], windowSec: number, count: number, minGap = 1.5): number[] {
  const smooth = energy.map((_, i) => { let s = 0, n = 0; for (let j = Math.max(0, i - 2); j <= Math.min(energy.length - 1, i + 2); j++) { s += energy[j]; n++; } return s / n; });
  // Pico refinado: maior valor bruto na vizinhança do máximo suavizado.
  const refine = (i: number) => { let best = i; for (let j = Math.max(0, i - 2); j <= Math.min(energy.length - 1, i + 2); j++) if (energy[j] > energy[best]) best = j; return best; };
  const order = smooth.map((v, i) => ({ v, t: refine(i) * windowSec })).sort((a, b) => b.v - a.v);
  const out: number[] = [];
  for (const o of order) {
    if (out.length >= count) break;
    if (out.every((t) => Math.abs(t - o.t) >= minGap)) out.push(round3(o.t));
  }
  return out.sort((a, b) => a - b);
}

/** Batidas por detecção de "onset": aumento repentino de energia acima da média local. */
export function detectBeats(energy: number[], windowSec: number, sensitivity = 1.35): number[] {
  const beats: number[] = [];
  const win = Math.max(4, Math.round(0.5 / windowSec));
  let last = -1;
  for (let i = 1; i < energy.length; i++) {
    let avg = 0, n = 0;
    for (let j = Math.max(0, i - win); j < i; j++) { avg += energy[j]; n++; }
    avg = n ? avg / n : 0;
    const rising = energy[i] - energy[i - 1];
    const t = i * windowSec;
    if (energy[i] > avg * sensitivity && rising > 0 && energy[i] > 0.02 && t - last > 0.25) { beats.push(round3(t)); last = t; }
  }
  return beats;
}

/** Ajusta a duração das cenas para que cada corte caia na batida mais próxima (até `maxShift` s). */
export function snapScenesToBeats(p: Project, beats: number[], maxShift = 0.6): number {
  if (!beats.length || p.scenes.length < 2) return 0;
  let moved = 0;
  let acc = 0;
  for (let i = 0; i < p.scenes.length - 1; i++) {
    const s = p.scenes[i];
    const boundary = acc + s.duration;
    const near = beats.reduce((b, x) => (Math.abs(x - boundary) < Math.abs(b - boundary) ? x : b), beats[0]);
    if (Math.abs(near - boundary) <= maxShift && near - acc >= 0.8) {
      setSceneDuration(s, near - acc);
      moved++;
    }
    acc += s.duration;
  }
  return moved;
}

/** Zoom rápido ("punch-in") na câmera da cena em cada momento (tempo global). */
export function addPunchIns(p: Project, times: number[], amount = 14) {
  const starts = sceneStarts(p);
  let n = 0;
  for (const t of times) {
    const i = starts.findIndex((st, k) => t >= st && t < st + p.scenes[k].duration);
    if (i < 0) continue;
    const s = p.scenes[i];
    const cam = cameraOf(s);
    const lt = t - starts[i];
    const base = s.camera.transform.zoom;
    addKeyframe(cam, 'zoom', Math.max(0, lt - 0.15), base, 'easeOut');
    addKeyframe(cam, 'zoom', lt, base + amount, 'back');
    addKeyframe(cam, 'zoom', Math.min(s.duration, lt + 0.7), base, 'easeInOut');
    n++;
  }
  return n;
}

/** Cortes rápidos: alterna o enquadramento (zoom) a cada `every` segundos, como "jump cuts". */
export function jumpCuts(scene: Scene, every = 1.5, zoomAlt = 116, fps = 30) {
  const cam = cameraOf(scene);
  delete cam.keyframes.zoom;
  let i = 0;
  for (let t = 0; t < scene.duration; t += every, i++) {
    const z = i % 2 ? zoomAlt : 100;
    addKeyframe(cam, 'zoom', round3(t), z, 'linear');
    const next = Math.min(scene.duration, t + every - 1 / fps);
    addKeyframe(cam, 'zoom', round3(next), z, 'linear');
  }
  return i;
}

export function projectDuration(p: Project) { return totalDuration(p); }
