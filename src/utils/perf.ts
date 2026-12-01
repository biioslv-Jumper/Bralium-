// MODOS DE DESEMPENHO e detecção de hardware: adaptam a qualidade da prévia, a renderização e a exportação.
import type { SystemInfo } from '../host/host';

export type PerfMode = 'auto' | 'economy' | 'balanced' | 'performance' | 'max';

export const PERF_MODES: { id: Exclude<PerfMode, 'auto'>; label: string; desc: string }[] = [
  { id: 'economy', label: 'Econômico', desc: 'Prévia em baixa resolução, efeitos pesados desligados durante a reprodução. Para notebooks simples.' },
  { id: 'balanced', label: 'Balanceado', desc: 'Prévia na resolução da tela, reduz durante a reprodução. Uso normal.' },
  { id: 'performance', label: 'Performance', desc: 'Prévia sempre em resolução cheia, exportação com 2 quadros em paralelo.' },
  { id: 'max', label: 'Máximo', desc: 'Prioridade total para renderização: prévia em alta densidade (HiDPI) e exportação com 4 quadros em paralelo.' },
];

export interface PerfProfile { previewCap: number; playingScale: number; dprCap: number; lowQualityPlaying: boolean; exportPipeline: number; imageCacheMax: number }

export const PROFILES: Record<Exclude<PerfMode, 'auto'>, PerfProfile> = {
  economy: { previewCap: 0.5, playingScale: 0.5, dprCap: 1, lowQualityPlaying: true, exportPipeline: 1, imageCacheMax: 60 },
  balanced: { previewCap: 1, playingScale: 0.75, dprCap: 2, lowQualityPlaying: false, exportPipeline: 1, imageCacheMax: 150 },
  performance: { previewCap: 1, playingScale: 1, dprCap: 2, lowQualityPlaying: false, exportPipeline: 2, imageCacheMax: 300 },
  max: { previewCap: 1, playingScale: 1, dprCap: 3, lowQualityPlaying: false, exportPipeline: 4, imageCacheMax: 500 },
};

/** Recomendação a partir do hardware detectado. */
export function recommendMode(info: SystemInfo | null): Exclude<PerfMode, 'auto'> {
  if (!info) return 'balanced';
  const ramGB = info.ramTotalMB / 1024;
  const gpu = (info.gpu || info.electronGpu || '').toLowerCase();
  const discrete = /nvidia|geforce|rtx|gtx|radeon rx|radeon pro|arc a/.test(gpu);
  if (info.cores <= 4 || ramGB < 8) return 'economy';
  if (discrete && info.cores >= 12 && ramGB >= 32) return 'max';
  if (discrete && info.cores >= 8 && ramGB >= 16) return 'performance';
  return 'balanced';
}

let current: PerfProfile = PROFILES.balanced;
let currentId: Exclude<PerfMode, 'auto'> = 'balanced';
export function setPerfMode(mode: PerfMode, info: SystemInfo | null) {
  currentId = mode === 'auto' ? recommendMode(info) : mode;
  current = PROFILES[currentId];
  return currentId;
}
export function perf() { return current; }
export function perfId() { return currentId; }
