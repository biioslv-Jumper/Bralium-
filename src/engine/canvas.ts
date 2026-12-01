// Criação de canvases auxiliares (camadas, sprites). Prefere OffscreenCanvas quando existe.
export type AnyCanvas = HTMLCanvasElement | OffscreenCanvas;
export type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

export function makeCanvas(w: number, h: number): AnyCanvas {
  w = Math.max(1, Math.ceil(w)); h = Math.max(1, Math.ceil(h));
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

export function ctx2d(c: AnyCanvas): Ctx {
  return c.getContext('2d') as Ctx;
}

/** Pool de camadas do tamanho do quadro, reutilizadas entre quadros (evita alocar memória a cada quadro). */
export class LayerPool {
  private free: AnyCanvas[] = [];
  private w = 0; private h = 0;
  acquire(w: number, h: number): AnyCanvas {
    w = Math.ceil(w); h = Math.ceil(h);
    if (w !== this.w || h !== this.h) { this.free = []; this.w = w; this.h = h; }
    const c = this.free.pop() || makeCanvas(w, h);
    const x = ctx2d(c);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    x.filter = 'none';
    x.clearRect(0, 0, w, h);
    return c;
  }
  release(c: AnyCanvas) { if (c.width === this.w && c.height === this.h && this.free.length < 8) this.free.push(c); }
}

export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return [255, 255, 255];
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function mixColor(a: string, b: string, t: number): string {
  const A = hexToRgb(a), B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(v + (B[i] - v) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}
