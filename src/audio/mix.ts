// Descrição da mixagem: quais trechos de áudio tocam, quando e com que volume.
// O MESMO cálculo serve para a reprodução na prévia (Web Audio) e para a exportação (OfflineAudioContext).
import { valueAt } from '../animation/props';
import { sceneStarts } from '../model/project';
import type { Project } from '../model/types';

export interface AudioEvent {
  clipId: string;
  assetId: string;
  /** Início no tempo global do projeto. */
  globalStart: number;
  duration: number;
  /** Posição no arquivo de origem onde começa. */
  offset: number;
  /** Velocidade de reprodução. */
  rate: number;
  /** Ganho linear (0–2) no tempo local do clipe. */
  gain: (lt: number) => number;
}

export function audioEvents(p: Project): AudioEvent[] {
  const starts = sceneStarts(p);
  const out: AudioEvent[] = [];
  p.scenes.forEach((s, si) => {
    for (const c of s.clips) {
      const track = p.tracks.find((t) => t.id === c.trackId);
      if (!track) continue;
      if (c.type === 'audio') {
        if (c.muted || track.muted) continue;
        const tv = (track.volume ?? 100) / 100;
        const clip = c;
        out.push({
          clipId: c.id, assetId: c.assetId, globalStart: starts[si] + c.start, duration: c.duration, offset: c.trimIn, rate: 1,
          gain: (lt) => {
            let g = (valueAt(clip, 'volume', lt) / 100) * tv;
            if (clip.fadeIn > 0 && lt < clip.fadeIn) g *= Math.max(0, lt / clip.fadeIn);
            if (clip.fadeOut > 0 && lt > clip.duration - clip.fadeOut) g *= Math.max(0, (clip.duration - lt) / clip.fadeOut);
            return Math.max(0, g);
          },
        });
      } else if (c.type === 'video') {
        const asset = p.assets.find((a) => a.id === c.assetId);
        if (c.muted || c.reverse || asset?.hasAudio === false) continue;
        const clip = c;
        out.push({
          clipId: c.id, assetId: c.assetId, globalStart: starts[si] + c.start, duration: c.duration, offset: c.trimIn, rate: c.speed,
          gain: (lt) => Math.max(0, valueAt(clip, 'volume', lt) / 100),
        });
      }
    }
  });
  return out;
}

/** Amostra a curva de ganho para automação do Web Audio (setValueCurveAtTime). */
export function gainCurve(ev: AudioEvent, fromLt: number, toLt: number, rate = 60): Float32Array {
  const n = Math.max(2, Math.ceil((toLt - fromLt) * rate) + 1);
  const arr = new Float32Array(n);
  for (let i = 0; i < n; i++) arr[i] = ev.gain(fromLt + ((toLt - fromLt) * i) / (n - 1));
  return arr;
}
