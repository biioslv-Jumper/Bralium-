// Cache de imagens decodificadas (evita recarregar a cada quadro).
import { host } from '../host/host';
import type { Asset } from '../model/types';
import type { ImageSource } from './render';
import { perf } from '../utils/perf';

type Entry = { img: HTMLImageElement; ready: boolean; failed: boolean; promise: Promise<void> };
const cache = new Map<string, Entry>();
const listeners = new Set<() => void>();

export function onAssetLoaded(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }
export function notifyAssetChange() { listeners.forEach((l) => l()); }

function load(url: string): Entry {
  let e = cache.get(url);
  if (e) { cache.delete(url); cache.set(url, e); return e; } // LRU: o mais usado vai para o fim
  // Gerenciamento de memória: limita imagens decodificadas em cache.
  const max = perf().imageCacheMax;
  while (cache.size >= max) { const k = cache.keys().next().value as string; const old = cache.get(k); if (old) old.img.src = ''; cache.delete(k); }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.decoding = 'async';
  const entry: Entry = { img, ready: false, failed: false, promise: Promise.resolve() };
  entry.promise = new Promise<void>((resolve) => {
    img.onload = () => { entry.ready = true; resolve(); listeners.forEach((l) => l()); };
    img.onerror = () => { entry.failed = true; resolve(); listeners.forEach((l) => l()); };
  });
  img.src = url;
  cache.set(url, entry);
  return entry;
}

function sized(img: HTMLImageElement): ImageSource {
  // SVG sem tamanho intrínseco: usa 1000px como base.
  if (!img.naturalWidth || !img.naturalHeight) { img.width = 1000; img.height = 1000; }
  else { img.width = img.naturalWidth; img.height = img.naturalHeight; }
  return img;
}

export function makeGetter(assets: Asset[], assetsDir: string) {
  return (assetId: string): ImageSource | null => {
    const a = assets.find((x) => x.id === assetId);
    if (!a || a.kind !== 'image' || !assetsDir) return null;
    const e = load(host.assetUrl(assetsDir, a.file));
    return e.ready ? sized(e.img) : null;
  };
}

/** Garante que todas as imagens usadas estão carregadas (exportação). */
export async function preloadAll(assets: Asset[], assetsDir: string) {
  const entries = assets.filter((a) => a.kind === 'image').map((a) => load(host.assetUrl(assetsDir, a.file)));
  await Promise.all(entries.map((e) => e.promise));
  const failed = assets.filter((a, i) => a.kind === 'image' && entries[i]?.failed).map((a) => a.name);
  return failed;
}

/** Lê dimensões/duração de um arquivo recém-importado. */
export function probeMedia(url: string, kind: Asset['kind']): Promise<{ width?: number; height?: number; duration?: number }> {
  return new Promise((resolve) => {
    const done = (v: { width?: number; height?: number; duration?: number }) => resolve(v);
    setTimeout(() => done({}), 8000);
    if (kind === 'image') {
      const e = load(url);
      e.promise.then(() => done(e.ready ? { width: e.img.naturalWidth || 1000, height: e.img.naturalHeight || 1000 } : {}));
    } else {
      const el = document.createElement(kind === 'video' ? 'video' : 'audio') as HTMLVideoElement;
      el.preload = 'metadata';
      el.onloadedmetadata = () => done({ duration: el.duration, width: el.videoWidth || undefined, height: el.videoHeight || undefined });
      el.onerror = () => done({});
      el.src = url;
    }
  });
}
