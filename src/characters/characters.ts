// Personagens: biblioteca, poses, expressões, animações prontas (andar, correr, pular, respirar) e lip sync.
import { addKeyframe, round3 } from '../animation/props';
import { uid } from '../model/defaults';
import type { Character, ImageClip, Project } from '../model/types';

export function createCharacter(name: string, assetId: string | null, description = ''): Character {
  return { id: uid('chr_'), name, description, assetId, poses: assetId ? [{ id: uid('pose_'), name: 'Padrão', assetId }] : [], expressions: [], rig: { kind: 'none' } };
}

/** Imagens disponíveis para o personagem (poses + expressões). */
export function characterImages(c: Character) {
  return [...c.poses.map((p) => ({ ...p, group: 'Pose' })), ...c.expressions.map((e) => ({ ...e, group: 'Expressão' }))];
}

export type CharacterMotion = 'walk' | 'run' | 'jump' | 'idle' | 'enterLeft' | 'enterRight' | 'wave';

export const CHARACTER_MOTIONS: { id: CharacterMotion; label: string }[] = [
  { id: 'walk', label: 'Andar' }, { id: 'run', label: 'Correr' }, { id: 'jump', label: 'Pular' }, { id: 'idle', label: 'Respirar (parado)' },
  { id: 'enterLeft', label: 'Entrar pela esquerda' }, { id: 'enterRight', label: 'Entrar pela direita' }, { id: 'wave', label: 'Balançar' },
];

/**
 * Gera keyframes de movimento no clipe do personagem. Andar/correr: deslocamento + balanço vertical (passos)
 * + leve inclinação. Funciona com uma imagem só; com rig (Fase 7.2) os passos virão dos ossos.
 */
export function applyMotion(clip: ImageClip, motion: CharacterMotion, W: number, H: number) {
  const D = clip.duration;
  const k = (path: string, t: number, v: number, e: Parameters<typeof addKeyframe>[4] = 'easeInOut') => addKeyframe(clip, path, round3(Math.min(D, t)), round3(v), e);
  for (const p of ['x', 'y', 'rotation', 'scaleY', 'scaleX']) delete clip.keyframes[p];
  const x0 = clip.transform.x, y0 = clip.transform.y;
  if (motion === 'walk' || motion === 'run') {
    const run = motion === 'run';
    const dist = W * (run ? 1.1 : 0.55);
    const stepT = run ? 0.18 : 0.32;
    k('x', 0, x0 - dist / 2, 'linear'); k('x', D, x0 + dist / 2, 'linear');
    const bob = H * (run ? 0.03 : 0.015);
    for (let t = 0, i = 0; t <= D + 1e-6; t += stepT / 2, i++) {
      k('y', t, y0 - (i % 2 ? bob : 0), 'easeInOut');
      k('rotation', t, (i % 4 === 1 ? 1 : i % 4 === 3 ? -1 : 0) * (run ? 4 : 2), 'easeInOut');
    }
  } else if (motion === 'jump') {
    const h = H * 0.18;
    const t0 = Math.min(0.3, D * 0.2);
    k('y', 0, y0, 'linear'); k('scaleY', 0, 100); k('scaleY', t0, 88, 'easeOut'); k('scaleY', t0 + 0.15, 108, 'easeOut');
    k('y', t0, y0, 'easeOut'); k('y', t0 + 0.4, y0 - h, 'easeIn'); k('y', t0 + 0.8, y0, 'bounce'); k('scaleY', t0 + 0.8, 100);
  } else if (motion === 'idle') {
    for (let t = 0, i = 0; t <= D + 1e-6; t += 1, i++) k('scaleY', t, i % 2 ? 102.5 : 100, 'easeInOut');
  } else if (motion === 'enterLeft' || motion === 'enterRight') {
    const s = motion === 'enterLeft' ? -1 : 1;
    k('x', 0, x0 + s * W * 0.8, 'easeOut'); k('x', Math.min(1.2, D * 0.5), x0, 'back');
  } else if (motion === 'wave') {
    for (let t = 0, i = 0; t <= D + 1e-6; t += 0.4, i++) k('rotation', t, i % 2 ? 6 : -6, 'easeInOut');
  }
}

/**
 * Lip sync por energia do áudio: alterna "boca aberta" / "boca fechada" conforme o volume da fala.
 * energy: RMS por janela (windowSec). offset: onde o áudio começa em relação ao clipe do personagem.
 */
export function lipSyncSwaps(energy: number[], windowSec: number, opts: { openId: string; closedId: string; offset: number; duration: number; threshold?: number; minHold?: number }) {
  const sorted = [...energy].sort((a, b) => a - b);
  const thr = opts.threshold ?? Math.max(0.02, sorted[Math.floor(sorted.length * 0.6)] * 0.8);
  const hold = opts.minHold ?? 0.08;
  const swaps: { t: number; assetId: string }[] = [{ t: 0, assetId: opts.closedId }];
  let state = 'closed', lastT = -1;
  energy.forEach((e, i) => {
    const t = round3(opts.offset + i * windowSec);
    if (t < 0 || t > opts.duration) return;
    const want = e > thr ? 'open' : 'closed';
    if (want !== state && t - lastT >= hold) {
      swaps.push({ t, assetId: want === 'open' ? opts.openId : opts.closedId });
      state = want; lastT = t;
    }
  });
  return swaps;
}

export function findCharacter(p: Project, id: string | undefined | null) { return id ? p.characters.find((c) => c.id === id) || null : null; }
