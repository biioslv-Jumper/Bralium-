// Quadros de vídeo para a prévia e para a exportação.
// Prévia: um <video> por arquivo; parado → busca o quadro exato; tocando → o vídeo roda sozinho e é ressincronizado.
// Exportação: elementos separados, com busca exata (aguarda 'seeked') a cada quadro.
import { host } from '../host/host';
import { sceneAt, sceneStarts } from '../model/project';
import type { Asset, Project, VideoClip } from '../model/types';
import { notifyAssetChange } from './assets';
import type { ImageSource, VideoFrameGetter } from './render';

type VEntry = { el: HTMLVideoElement; ready: boolean; failed: boolean; lastUsed: number; seeking: number | null };

function createVideo(url: string, onSeeked?: () => void): VEntry {
  const el = document.createElement('video');
  el.muted = true; // o som vem do motor de áudio (mixagem)
  el.playsInline = true;
  el.preload = 'auto';
  el.crossOrigin = 'anonymous';
  const e: VEntry = { el, ready: false, failed: false, lastUsed: 0, seeking: null };
  el.addEventListener('loadeddata', () => { el.width = el.videoWidth; el.height = el.videoHeight; e.ready = true; notifyAssetChange(); });
  el.addEventListener('error', () => { e.failed = true; notifyAssetChange(); });
  el.addEventListener('seeked', () => { e.seeking = null; onSeeked?.(); });
  el.src = url;
  return e;
}

const preview = new Map<string, VEntry>();

function previewEntry(url: string) {
  let e = preview.get(url);
  if (!e) { e = createVideo(url, notifyAssetChange); preview.set(url, e); }
  return e;
}

export function getVideoFrameGetter(assets: Asset[], assetsDir: string, playing: boolean): VideoFrameGetter | undefined {
  if (!assetsDir) return undefined;
  return (clip: VideoClip, src: number): ImageSource | null => {
    const a = assets.find((x) => x.id === clip.assetId);
    if (!a) return null;
    const e = previewEntry(host.assetUrl(assetsDir, a.file));
    e.lastUsed = performance.now();
    if (!e.ready) return null;
    const el = e.el;
    const target = Math.min(src, Math.max(0, (el.duration || src) - 0.01));
    if (playing && !clip.reverse) {
      if (el.playbackRate !== clip.speed) el.playbackRate = clip.speed;
      if (el.paused) { el.currentTime = target; el.play().catch(() => {}); }
      else if (Math.abs(el.currentTime - target) > 0.25) el.currentTime = target;
    } else {
      if (!el.paused) el.pause();
      if (Math.abs(el.currentTime - target) > 0.01 && e.seeking !== target) { e.seeking = target; el.currentTime = target; }
    }
    return el as unknown as ImageSource;
  };
}

/** Pausa vídeos que deixaram de aparecer na prévia. */
export function pauseIdleVideos(force = false) {
  const now = performance.now();
  for (const e of preview.values()) if (!e.el.paused && (force || now - e.lastUsed > 250)) e.el.pause();
}
setInterval(() => pauseIdleVideos(false), 300);

// ---------- Exportação ----------

function seekExact(e: VEntry, t: number): Promise<void> {
  return new Promise((resolve) => {
    const el = e.el;
    const target = Math.min(t, Math.max(0, (el.duration || t) - 0.001));
    if (Math.abs(el.currentTime - target) < 0.0005 && el.readyState >= 2) return resolve();
    const done = () => { el.removeEventListener('seeked', done); resolve(); };
    el.addEventListener('seeked', done);
    el.currentTime = target;
    setTimeout(done, 3000);
  });
}

/** Prepara os vídeos para a exportação; `prepare(t)` posiciona cada vídeo no quadro exato de t. */
export async function createExportVideoSource(p: Project, assetsDir: string) {
  const entries = new Map<string, VEntry>();
  const clips: { clip: VideoClip; sceneIndex: number }[] = [];
  p.scenes.forEach((s, si) => s.clips.forEach((c) => { if (c.type === 'video') clips.push({ clip: c, sceneIndex: si }); }));
  // Um elemento por clipe (dois clipes do mesmo arquivo podem aparecer juntos).
  for (const { clip } of clips) {
    const a = p.assets.find((x) => x.id === clip.assetId);
    if (!a) continue;
    const e = createVideo(host.assetUrl(assetsDir, a.file));
    entries.set(clip.id, e);
  }
  await Promise.all([...entries.values()].map((e) => new Promise<void>((r) => {
    if (e.ready || e.failed) return r();
    const t = setInterval(() => { if (e.ready || e.failed) { clearInterval(t); r(); } }, 30);
  })));
  const failed = clips.filter(({ clip }) => entries.get(clip.id)?.failed).map(({ clip }) => clip.name);
  const starts = sceneStarts(p);
  const srcTime = (c: VideoClip, lt: number) => Math.max(0, c.reverse ? c.trimIn + (c.duration - lt) * c.speed : c.trimIn + lt * c.speed);
  return {
    failed,
    async prepare(t: number) {
      const { index, start, scene } = sceneAt(p, t);
      const jobs: Promise<void>[] = [];
      const want = (si: number, lt: number) => {
        for (const { clip, sceneIndex } of clips) {
          if (sceneIndex !== si || lt < clip.start - 1e-9 || lt >= clip.start + clip.duration - 1e-9) continue;
          const e = entries.get(clip.id);
          if (e?.ready) jobs.push(seekExact(e, srcTime(clip, lt - clip.start)));
        }
      };
      want(index, t - start);
      // Durante a transição, a cena anterior aparece no último quadro.
      if (index > 0 && scene.transition.type !== 'none' && t - start < scene.transition.duration) want(index - 1, p.scenes[index - 1].duration - 1e-4);
      void starts;
      await Promise.all(jobs);
    },
    getter: ((clip: VideoClip) => { const e = entries.get(clip.id); return e?.ready ? (e.el as unknown as ImageSource) : null; }) as VideoFrameGetter,
    dispose() { for (const e of entries.values()) { e.el.removeAttribute('src'); e.el.load(); } },
  };
}
