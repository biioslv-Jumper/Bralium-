// Contexto do projeto para a IA: um resumo compacto (cenas, elementos, câmera, áudio, personagens, seleção),
// para que a IA não precise perguntar o que já está no projeto.
import { allKeyTimes } from '../animation/props';
import { cameraOf, sceneAt, sceneStarts, totalDuration } from '../model/project';
import type { Project } from '../model/types';

export function buildContext(p: Project, env: { time: number; selectedClipId: string | null }) {
  const starts = sceneStarts(p);
  const cur = sceneAt(p, env.time);
  return {
    project: { name: p.name, format: p.settings.presetId, width: p.settings.width, height: p.settings.height, fps: p.settings.fps, duration: Math.round(totalDuration(p) * 100) / 100 },
    playhead: { time: Math.round(env.time * 100) / 100, scene: cur.index + 1 },
    selected: env.selectedClipId,
    scenes: p.scenes.map((s, i) => ({
      n: i + 1, name: s.name, start: starts[i], duration: s.duration, background: s.background, transitionIn: s.transition.type,
      camera: { ...s.camera.transform, animated: allKeyTimes(cameraOf(s)).length > 0 },
      effects: s.effects.map((e) => e.type),
      clips: s.clips.map((c) => ({
        id: c.id, type: c.type, name: c.name, start: c.start, duration: c.duration,
        ...(c.type === 'text' || c.type === 'subtitle' ? { text: c.text.slice(0, 80), size: c.style.size, color: c.style.color } : {}),
        ...(c.type === 'particles' ? { preset: c.preset } : {}),
        x: Math.round(c.transform.x), y: Math.round(c.transform.y), scale: c.transform.scale,
        keyframes: Object.keys(c.keyframes), effects: c.effects.map((e) => e.type),
      })),
    })),
    assets: p.assets.map((a) => ({ id: a.id, name: a.name, kind: a.kind, duration: a.duration })),
    characters: p.characters.map((c) => ({ id: c.id, name: c.name, description: c.description.slice(0, 120) })),
  };
}
