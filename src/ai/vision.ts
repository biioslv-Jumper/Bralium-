// Visão local simples (sem IA): encontra o OLHO de um personagem numa imagem, para a câmera
// do Director começar "no olho" de verdade. Procura um ponto escuro (pupila) rodeado de claro (parte branca),
// padrão de desenhos e da maioria das fotos. Sem um candidato confiável, usa a cabeça (parte de cima do recorte).
export interface Point01 { u: number; v: number }

const cache = new Map<string, { eye: Point01 | null; head: Point01 }>();

export async function analyzeSubject(url: string): Promise<{ eye: Point01 | null; head: Point01 }> {
  const hit = cache.get(url);
  if (hit) return hit;
  const img = new Image();
  img.src = url;
  await img.decode();
  const S = 200 / Math.max(img.naturalWidth, img.naturalHeight);
  const w = Math.max(8, Math.round(img.naturalWidth * S)), h = Math.max(8, Math.round(img.naturalHeight * S));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const lum = (x: number, y: number) => { const i = (y * w + x) * 4; return d[i + 3] < 128 ? -1 : 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; };

  // Área do recorte (pixels opacos) → cabeça = topo do objeto
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 128) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  const head = { u: (minX + maxX) / 2 / w, v: (minY + (maxY - minY) * 0.18) / h };

  let best = { s: 0, x: 0, y: 0 };
  for (let y = 4; y < h - 4; y++) {
    for (let x = 4; x < w - 4; x++) {
      const c0 = lum(x, y);
      if (c0 < 0 || c0 > 70) continue;
      for (const r of [3, 4, 5, 7]) {
        if (x - r < 0 || y - r < 0 || x + r >= w || y + r >= h) continue;
        let sum = 0, n = 0, minRing = 255;
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const v = lum(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r));
          if (v < 0) { n = 0; break; }
          sum += v; n++; minRing = Math.min(minRing, v);
        }
        if (n < 12) continue;
        const ring = sum / n;
        // anel claro em quase toda a volta e bem mais claro que o centro
        const s = (ring - c0) * (minRing > 90 ? 1.3 : 0.6) * (1 - (y / h) * 0.5);
        if (s > best.s) best = { s, x, y };
      }
    }
  }
  const eye = best.s > 110 ? { u: best.x / w, v: best.y / h } : null;
  const out = { eye, head };
  cache.set(url, out);
  return out;
}
