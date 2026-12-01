// Exportação: renderiza cada quadro com o mesmo motor da prévia e envia ao FFmpeg (via host).
import { host } from '../host/host';
import { makeGetter, preloadAll } from '../engine/assets';
import { renderFrame } from '../engine/render';
import { totalFrames } from '../model/project';
import type { Project } from '../model/types';

export interface ExportOptions {
  name: string;
  outPath?: string;
  quality: 'alta' | 'media' | 'rapida';
  /** 1 = resolução do projeto, 0.5 = metade (exportação rápida/rascunho). */
  resolution: number;
}

export interface ExportProgress { frame: number; total: number; percent: number; elapsed: number; eta: number }

export async function exportVideo(
  project: Project, assetsDir: string, opts: ExportOptions,
  onProgress: (p: ExportProgress) => void, isCancelled: () => boolean,
) {
  const failed = await preloadAll(project.assets, assetsDir);
  if (failed.length) throw new Error('Não foi possível carregar: ' + failed.join(', '));
  if (document.fonts?.ready) await document.fonts.ready;

  const k = opts.resolution;
  const W = Math.round((project.settings.width * k) / 2) * 2;
  const H = Math.round((project.settings.height * k) / 2) * 2;
  const fps = project.settings.fps;
  const total = totalFrames(project);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const getImage = makeGetter(project.assets, assetsDir);

  const job = await host.exportBegin({ name: opts.name, outPath: opts.outPath, width: W, height: H, fps, totalFrames: total, quality: opts.quality });
  const t0 = performance.now();
  try {
    for (let f = 0; f < total; f++) {
      if (isCancelled()) { await host.exportCancel(job.jobId); return null; }
      renderFrame(ctx, project, f / fps, { pixelScale: W / project.settings.width, getImage });
      const blob: Blob = await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao codificar quadro'))), 'image/jpeg', 0.95));
      await host.exportFrame(job.jobId, await blob.arrayBuffer());
      const elapsed = (performance.now() - t0) / 1000;
      const done = f + 1;
      onProgress({ frame: done, total, percent: Math.round((done / total) * 100), elapsed, eta: (elapsed / done) * (total - done) });
    }
    const r = await host.exportEnd(job.jobId);
    return { ...r, encoder: job.encoder, seconds: (performance.now() - t0) / 1000, width: W, height: H };
  } catch (e) {
    try { await host.exportCancel(job.jobId); } catch { /* já encerrado */ }
    throw e;
  }
}
