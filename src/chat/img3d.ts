// Imagem → modelo 3D no navegador: recorta o objeto do fundo (mesma regra da análise por Canvas) e infla em 3D.
import * as gltf from '../../pc-agent/3d/gltf.js';
import * as fi from '../../pc-agent/3d/fromImage.js';

type FromImage = { fromImage: (img: { w: number; h: number; rgb: Uint8Array; mask: Uint8Array }, opt?: { espessura?: number; nome?: string; girar?: boolean }) => unknown };
const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Lê a imagem (data URL) num tamanho pequeno e separa o objeto do fundo. */
export async function imageInput(src: string, max = 128): Promise<{ w: number; h: number; rgb: Uint8Array; mask: Uint8Array; fundo: string }> {
  const img = new Image(); img.src = src; await img.decode();
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(8, Math.round(img.naturalWidth * k)), h = Math.max(8, Math.round(img.naturalHeight * k));
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!; ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const px = (i: number) => [d[i * 4], d[i * 4 + 1], d[i * 4 + 2], d[i * 4 + 3]];
  // fundo = cor média da borda inteira (mais robusto que só os 4 cantos)
  const border: number[][] = [];
  for (let x = 0; x < w; x++) border.push(px(x), px((h - 1) * w + x));
  for (let y = 0; y < h; y++) border.push(px(y * w), px(y * w + w - 1));
  const alpha = border.filter((p) => p[3] < 128).length > border.length * 0.3;
  // cor de fundo = a cor mais comum da borda (cantos arredondados ou o objeto encostando na borda não atrapalham)
  const buckets = new Map<string, { n: number; s: number[] }>();
  for (const p of border) { const key = p.slice(0, 3).map((v) => v >> 4).join(','); const b = buckets.get(key) || { n: 0, s: [0, 0, 0] }; b.n++; b.s[0] += p[0]; b.s[1] += p[1]; b.s[2] += p[2]; buckets.set(key, b); }
  const top = [...buckets.values()].sort((a, b) => b.n - a.n)[0];
  const bg = top.s.map((v) => v / top.n);
  const spread = border.filter((p) => dist(p, bg) < 40).length / border.length;
  const uniform = !alpha && spread > 0.55;
  const rgb = new Uint8Array(w * h * 3), mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const p = px(i); rgb[i * 3] = p[0]; rgb[i * 3 + 1] = p[1]; rgb[i * 3 + 2] = p[2];
    mask[i] = alpha ? (p[3] >= 128 ? 1 : 0) : uniform ? (dist(p, bg) >= 40 ? 1 : 0) : 1;
  }
  return { w, h, rgb, mask, fundo: alpha ? 'transparente' : uniform ? 'uniforme' : 'sem fundo separável (imagem inteira vira relevo)' };
}

/** Gera o .glb a partir da imagem. */
export async function imageTo3d(src: string, opt: { espessura?: number; nome?: string } = {}): Promise<{ bytes: Uint8Array; tris: number; fundo: string }> {
  const inp = await imageInput(src);
  const scene = (fi as unknown as FromImage).fromImage(inp, opt) as { extras: { triangulos: number } };
  const out = (gltf as unknown as { writeGlb: (s: unknown) => Uint8Array }).writeGlb(scene);
  return { bytes: new Uint8Array(out.buffer, out.byteOffset, out.byteLength), tris: scene.extras.triangulos, fundo: inp.fundo };
}

/** Versão pequena da imagem para guardar no cartão (o modelo é refeito a partir dela ao reabrir a conversa). */
export async function smallCopy(src: string, max = 128): Promise<string> {
  const img = new Image(); img.src = src; await img.decode();
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
  cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
  return cv.toDataURL('image/png');
}
