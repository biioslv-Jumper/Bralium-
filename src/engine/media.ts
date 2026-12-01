// Quadros de vídeo para a prévia/exportação (implementado na Fase 3).
import type { Asset } from '../model/types';
import type { VideoFrameGetter } from './render';

export function getVideoFrameGetter(_assets: Asset[], _assetsDir: string, _playing: boolean): VideoFrameGetter | undefined {
  return undefined;
}
