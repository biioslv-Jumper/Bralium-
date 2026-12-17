// Imagem → modelo 3D, sem IA e sem internet: recorta o objeto do fundo, "infla" a silhueta como uma almofada
// (mais alto no meio, fino nas bordas) e pinta cada ponto com a cor da imagem. Frente e verso fechados.
// Entrada: { w, h, rgb: Uint8Array(w*h*3), mask: Uint8Array(w*h) (1 = objeto) }. Saída: cena para gltf.writeGlb.
'use strict';

const toLin = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };

/** Remove pedacinhos soltos (menores que minFrac do objeto) e fecha furos minúsculos. */
function cleanMask(mask, w, h, minFrac = 0.01) {
  const lab = new Int32Array(w * h).fill(-1), sizes = [];
  const st = [];
  for (let s = 0; s < w * h; s++) {
    if (!mask[s] || lab[s] >= 0) continue;
    const id = sizes.length; let n = 0; st.push(s); lab[s] = id;
    while (st.length) {
      const q = st.pop(); n++;
      const x = q % w, y = (q / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const r = ny * w + nx; if (mask[r] && lab[r] < 0) { lab[r] = id; st.push(r); }
      }
    }
    sizes.push(n);
  }
  const total = sizes.reduce((a, b) => a + b, 0);
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (lab[i] >= 0 && sizes[lab[i]] >= Math.max(4, total * minFrac)) out[i] = 1;
  // fecha furos: fundo que não encosta na borda da imagem (ex.: reflexo claro no meio do objeto) vira objeto
  const outside = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) { const i = y * w + x; if (!out[i] && !outside[i]) { outside[i] = 1; st.push(i); } }
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) { const i = y * w + x; if (!out[i] && !outside[i]) { outside[i] = 1; st.push(i); } }
  while (st.length) {
    const q = st.pop(); const x = q % w, y = (q / w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      const r = ny * w + nx; if (!out[r] && !outside[r]) { outside[r] = 1; st.push(r); }
    }
  }
  for (let i = 0; i < w * h; i++) if (!out[i] && !outside[i] && total > 0) out[i] = 1;
  return out;
}

/** Distância (chanfro 3-4) de cada pixel do objeto até o fundo. */
function distance(mask, w, h) {
  const INF = 1e9, d = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) d[i] = mask[i] ? INF : 0;
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x - 1, y) + 3, at(x, y - 1) + 3, at(x - 1, y - 1) + 4, at(x + 1, y - 1) + 4); }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) { const i = y * w + x; if (!d[i]) continue; d[i] = Math.min(d[i], at(x + 1, y) + 3, at(x, y + 1) + 3, at(x + 1, y + 1) + 4, at(x - 1, y + 1) + 4); }
  for (let i = 0; i < w * h; i++) d[i] /= 3;
  return d;
}

/**
 * @param {{w:number,h:number,rgb:Uint8Array,mask:Uint8Array}} img
 * @param {{espessura?: number, nome?: string, girar?: boolean}} opt  espessura 0.1–1 (padrão 0.45)
 */
function fromImage(img, opt = {}) {
  const { w, h, rgb } = img;
  if (!w || !h || rgb.length < w * h * 3) throw new Error('imagem inválida');
  let mask = cleanMask(img.mask, w, h);
  let count = 0; for (let i = 0; i < w * h; i++) count += mask[i];
  if (count < 16) { mask = new Uint8Array(w * h).fill(1); count = w * h; } // não achou o objeto: usa a imagem inteira
  const dist = distance(mask, w, h);
  let maxd = 1; for (let i = 0; i < w * h; i++) if (dist[i] > maxd) maxd = dist[i];
  const size = Math.max(w, h), scale = 2 / size;
  const thick = Math.min(1, Math.max(0.1, opt.espessura ?? 0.45));
  const depth = thick * maxd * scale * 1.15; // meia-espessura no ponto mais grosso
  // altura: perfil de almofada (sqrt) suavizado; borda = 0 para frente e verso se encontrarem
  const z = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) if (mask[i]) z[i] = depth * Math.sqrt(Math.max(0, dist[i] - 1) / Math.max(1, maxd - 1));
  for (let pass = 0; pass < 2; pass++) { // suaviza degraus
    const z2 = z.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x; if (!mask[i] || dist[i] <= 1.01) continue;
      let s = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = i + dy * w + dx; if (mask[j]) { s += z[j]; n++; } }
      z2[i] = s / n;
    }
    z.set(z2);
  }
  const idxOf = new Int32Array(w * h).fill(-1);
  const P = [], N = [], C = [];
  let k = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (!mask[i]) continue;
    idxOf[i] = k++;
  }
  const nv = k;
  const gx = (x, y) => { const i = y * w + x; const l = x > 0 && mask[i - 1] ? z[i - 1] : z[i], r = x < w - 1 && mask[i + 1] ? z[i + 1] : z[i]; return (r - l) / (2 * scale); };
  const gy = (x, y) => { const i = y * w + x; const u = y > 0 && mask[i - w] ? z[i - w] : z[i], d = y < h - 1 && mask[i + w] ? z[i + w] : z[i]; return (u - d) / (2 * scale); };
  for (const side of [1, -1]) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x; if (!mask[i]) continue;
      P.push((x - w / 2) * scale, (h / 2 - y) * scale, side * z[i]);
      let nx = -gx(x, y), ny = -gy(x, y), nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      N.push(nx * 1, ny * 1, nz * side);
      const r = toLin(rgb[i * 3]), g = toLin(rgb[i * 3 + 1]), b = toLin(rgb[i * 3 + 2]);
      const dark = side > 0 ? 1 : 0.85; // verso um pouco mais escuro
      C.push(r * dark, g * dark, b * dark);
    }
  }
  const I = [];
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const a = idxOf[y * w + x], b = idxOf[y * w + x + 1], c = idxOf[(y + 1) * w + x], d = idxOf[(y + 1) * w + x + 1];
    // quadrado inteiro ou triângulos parciais (bordas diagonais mais lisas)
    const tris = [];
    if (a >= 0 && b >= 0 && c >= 0 && d >= 0) tris.push([a, c, b], [b, c, d]);
    else if (a >= 0 && b >= 0 && c >= 0) tris.push([a, c, b]);
    else if (b >= 0 && c >= 0 && d >= 0) tris.push([b, c, d]);
    else if (a >= 0 && c >= 0 && d >= 0) tris.push([a, c, d]);
    else if (a >= 0 && b >= 0 && d >= 0) tris.push([a, d, b]);
    for (const [p, q, r] of tris) { I.push(p, q, r); I.push(p + nv, r + nv, q + nv); } // verso com a ordem invertida
  }
  const geo = { p: P, n: N, c: C, idx: I };
  const name = opt.nome || 'modelo-da-imagem';
  const scene = {
    name,
    materials: { cor: { color: [1, 1, 1, 1], rough: 0.55, metal: 0, doubleSided: true } },
    nodes: [{ name, mesh: { geo, mat: 'cor' } }],
    animations: [],
    extras: { fonte: 'imagem', triangulos: I.length / 3 },
  };
  if (opt.girar !== false) {
    const times = [0, 2, 4, 6, 8], values = times.map((t) => { const a = (t / 8) * Math.PI; return [0, Math.sin(a), 0, Math.cos(a)]; });
    scene.animations.push({ name: 'girar', duration: 8, tracks: [{ node: name, path: 'rotation', times, values }] });
  }
  return scene;
}

module.exports = { fromImage, cleanMask, distance };
