import React, { useEffect, useRef, useState } from 'react';
import { onAudioLoaded, peaksFor, PEAKS_PER_SEC } from '../audio/engine';
import type { AudioClip } from '../model/types';
import { useStore } from '../store/store';

/** Waveform real do trecho do arquivo usado pelo clipe (respeita o início/trimIn e a duração). */
export function Waveform({ clip, width }: { clip: AudioClip; width: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const assetsDir = useStore((s) => s.assetsDir);
  const asset = useStore((s) => s.project.assets.find((a) => a.id === clip.assetId));
  const [tick, setTick] = useState(0);
  useEffect(() => onAudioLoaded(() => setTick((t) => t + 1)), []);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !asset) return;
    const peaks = peaksFor(assetsDir, asset);
    const w = Math.min(8000, Math.max(1, Math.round(width))), h = 30;
    cv.width = w; cv.height = h;
    const x = cv.getContext('2d')!;
    x.clearRect(0, 0, w, h);
    if (!peaks) return;
    x.fillStyle = 'rgba(210,255,240,0.75)';
    const vol = Math.min(2, clip.volume / 100);
    for (let px = 0; px < w; px++) {
      const t = clip.trimIn + (px / w) * clip.duration;
      const i = Math.floor(t * PEAKS_PER_SEC);
      const v = i < peaks.length ? Math.min(1, peaks[i] * vol) : 0;
      const bh = Math.max(1, v * (h - 2));
      x.fillRect(px, (h - bh) / 2, 1, bh);
    }
  }, [asset, assetsDir, clip.trimIn, clip.duration, clip.volume, width, tick]);
  return <canvas ref={ref} className="waveform" data-testid="waveform" />;
}
