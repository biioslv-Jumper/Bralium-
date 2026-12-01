// Exportação: renderiza cada quadro com o mesmo motor da prévia e envia ao FFmpeg (via host).
// O áudio é mixado offline (mesma mixagem da prévia) e enviado como WAV para o FFmpeg codificar em AAC.
import { host } from '../host/host';
import { encodeWav } from '../audio/wav';
import { renderMixdown } from '../audio/engine';
import { makeGetter, preloadAll } from '../engine/assets';
import { LayerPool } from '../engine/canvas';
import { createExportVideoSource } from '../engine/media';
import { renderFrame } from '../engine/render';
import { totalDuration, totalFrames } from '../model/project';
import { perf } from '../utils/perf';
import type { Project } from '../model/types';

export interface ExportOptions {
  name: string;
  outPath?: string;
  quality: 'alta' | 'media' | 'rapida';
  /** 1 = resolução do projeto, 0.5 = metade (exportação rápida/rascunho). */
  resolution: number;
  /** Formato de exportação de plugin ('plugin/preset'); vazio = MP4 H.264. */
  presetId?: string;
  /** Quadros codificados em paralelo enquanto o anterior é enviado (modo de desempenho). */
  pipeline?: number;
}

export interface ExportProgress { frame: number; total: number; percent: number; elapsed: number; eta: number; stage?: string }

export interface ExportResult { outPath: string; size: number; frames: number; encoder: string; seconds: number; width: number; height: number; audio: boolean }

export async function exportVideo(
  project: Project, assetsDir: string, opts: ExportOptions,
  onProgress: (p: ExportProgress) => void, isCancelled: () => boolean,
): Promise<ExportResult | null> {
  const failed = await preloadAll(project.assets.filter((a) => project.scenes.some((s) => s.clips.some((c) => 'assetId' in c && c.assetId === a.id))), assetsDir);
  if (failed.length) throw new Error('Não foi possível carregar: ' + failed.join(', '));
  if (document.fonts?.ready) await document.fonts.ready;

  const k = opts.resolution;
  const W = Math.round((project.settings.width * k) / 2) * 2;
  const H = Math.round((project.settings.height * k) / 2) * 2;
  const fps = project.settings.fps;
  const total = totalFrames(project);
  const duration = total / fps;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const getImage = makeGetter(project.assets, assetsDir);
  const videos = await createExportVideoSource(project, assetsDir);
  if (videos.failed.length) { videos.dispose(); throw new Error('Vídeos que não puderam ser abertos: ' + videos.failed.join(', ')); }
  const pool = new LayerPool();

  const t0 = performance.now();
  onProgress({ frame: 0, total, percent: 0, elapsed: 0, eta: 0, stage: 'Mixando áudio…' });
  const mix = await renderMixdown(project, assetsDir, Math.max(duration, totalDuration(project)));
  const job = await host.exportBegin({ name: opts.name, outPath: opts.outPath, width: W, height: H, fps, totalFrames: total, quality: opts.quality, presetId: opts.presetId || undefined });
  try {
    if (mix) await host.exportAudio(job.jobId, encodeWav(mix));
    // Envio em fila: o quadro N é enviado ao FFmpeg enquanto o N+1 é renderizado (até `pipeline` em voo).
    const maxInFlight = Math.max(1, Math.min(4, opts.pipeline || perf().exportPipeline));
    let sending: Promise<unknown> = Promise.resolve();
    let inFlight = 0;
    for (let f = 0; f < total; f++) {
      if (isCancelled()) { await sending.catch(() => {}); await host.exportCancel(job.jobId); return null; }
      const t = f / fps;
      await videos.prepare(t);
      renderFrame(ctx, project, t, { pixelScale: W / project.settings.width, getImage, getVideoFrame: videos.getter, pool });
      const direct = (host as unknown as { exportCanvasFrame?: (id: string, c: HTMLCanvasElement, i: number) => Promise<void> }).exportCanvasFrame;
      if (direct) {
        // Navegador/celular: o quadro vai direto do canvas para o codificador de vídeo do aparelho.
        await direct.call(host, job.jobId, canvas, f);
        const elapsed = (performance.now() - t0) / 1000;
        onProgress({ frame: f + 1, total, percent: Math.round(((f + 1) / total) * 100), elapsed, eta: (elapsed / (f + 1)) * (total - f - 1), stage: 'Renderizando' });
        continue;
      }
      const blob: Blob = await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao codificar quadro'))), 'image/jpeg', 0.95));
      const bytes = await blob.arrayBuffer();
      while (inFlight >= maxInFlight) await sending;
      inFlight++;
      // A ordem é preservada: cada envio espera o anterior.
      sending = sending.then(() => host.exportFrame(job.jobId, bytes)).finally(() => { inFlight--; });
      const elapsed = (performance.now() - t0) / 1000;
      const done = f + 1;
      onProgress({ frame: done, total, percent: Math.round((done / total) * 100), elapsed, eta: (elapsed / done) * (total - done), stage: 'Renderizando' });
    }
    await sending;
    onProgress({ frame: total, total, percent: 100, elapsed: (performance.now() - t0) / 1000, eta: 0, stage: 'Finalizando MP4…' });
    const r = await host.exportEnd(job.jobId) as { outPath: string; size: number; frames: number; audio?: boolean };
    return { ...r, frames: r.frames || total, audio: !!r.audio || !!mix, encoder: job.encoder, seconds: (performance.now() - t0) / 1000, width: W, height: H };
  } catch (e) {
    try { await host.exportCancel(job.jobId); } catch { /* já encerrado */ }
    throw e;
  } finally {
    videos.dispose();
  }
}
