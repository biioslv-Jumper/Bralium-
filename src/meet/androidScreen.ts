// Compartilhar a tela pelo app Android do Meet Flare. O navegador do celular não deixa capturar a tela, mas
// o app captura (MediaProjection) e manda as imagens para esta página, que vira um vídeo normal da chamada.
import { MediaError } from './media';

interface RafaAndroid { startScreen(maxSize: number, fps: number): void; stopScreen(): void; isSharing(): boolean; version(): string }
const bridge = () => (window as unknown as { RafaAndroid?: RafaAndroid }).RafaAndroid;
export const hasAndroidScreen = () => typeof bridge()?.startScreen === 'function';

type Gen = MediaStreamTrack & { writable: WritableStream<VideoFrame> };

export function getAndroidScreen(maxSize = 1280, fps = 10): Promise<MediaStream> {
  const b = bridge();
  if (!b) return Promise.reject(new MediaError('unsupported', 'Abra pelo app Meet Flare para compartilhar a tela do celular.'));
  return new Promise((resolve, reject) => {
    const G = (window as unknown as { MediaStreamTrackGenerator?: new (o: { kind: string }) => Gen }).MediaStreamTrackGenerator;
    let track: MediaStreamTrack;
    let writer: WritableStreamDefaultWriter<VideoFrame> | null = null;
    let canvas: HTMLCanvasElement | null = null, ctx: CanvasRenderingContext2D | null = null;
    if (G) { const g = new G({ kind: 'video' }); writer = g.writable.getWriter(); track = g; }
    else {
      canvas = document.createElement('canvas'); canvas.width = 1280; canvas.height = 720;
      ctx = canvas.getContext('2d')!;
      track = canvas.captureStream(fps).getVideoTracks()[0];
    }
    try { (track as MediaStreamTrack & { contentHint: string }).contentHint = 'detail'; } catch { /* ok */ }
    let busy = false, done = false, started = false;
    const finish = (notifyNative: boolean) => {
      if (done) return; done = true;
      window.removeEventListener('message', onMsg);
      if (notifyNative) try { b.stopScreen(); } catch { /* ok */ }
      try { writer?.close(); } catch { /* ok */ }
    };
    const onFrame = async (b64: string) => {
      if (busy || done) return; // decodificando o anterior: pula este quadro
      busy = true;
      try {
        const bin = atob(b64); const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/jpeg' }));
        if (writer) {
          const f = new VideoFrame(bmp, { timestamp: Math.round(performance.now() * 1000) });
          bmp.close();
          await writer.write(f);
        } else if (canvas && ctx) {
          if (canvas.width !== bmp.width || canvas.height !== bmp.height) { canvas.width = bmp.width; canvas.height = bmp.height; }
          ctx.drawImage(bmp, 0, 0); bmp.close();
        }
      } catch { /* quadro com defeito: ignora */ } finally { busy = false; }
    };
    const onMsg = (ev: MessageEvent) => {
      const d = ev.data;
      if (typeof d !== 'string' || !d.startsWith('RAFA:')) return;
      if (d.startsWith('RAFA:F:')) { onFrame(d.slice(7)); return; }
      if (d === 'RAFA:S:started' && !started) { started = true; resolve(new MediaStream([track])); return; }
      if (d === 'RAFA:S:denied') { finish(false); reject(new MediaError('blocked', 'O compartilhamento de tela foi cancelado.')); return; }
      if (d.startsWith('RAFA:S:error')) { finish(false); reject(new MediaError('other', 'O Android não deixou gravar a tela: ' + d.slice(13))); return; }
      if (d === 'RAFA:S:stopped') {
        // parou pela notificação do Android ou pelo sistema → a chamada trata como "a pessoa parou"
        finish(false);
        if (!started) { reject(new MediaError('blocked', 'O compartilhamento de tela foi cancelado.')); return; }
        try { track.stop(); } catch { /* ok */ }
        track.dispatchEvent(new Event('ended'));
      }
    };
    window.addEventListener('message', onMsg);
    // parar pelo botão da chamada → avisa o app para soltar a gravação
    const stop = track.stop.bind(track);
    track.stop = () => { finish(true); stop(); };
    b.startScreen(maxSize, fps);
  });
}
