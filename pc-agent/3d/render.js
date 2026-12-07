// Renderizador por software (sem GPU, sem dependências): GLB → imagem PNG, com animação num instante t.
// Serve para a miniatura no painel e, se houver ffmpeg no PC, para um vídeo curto da animação.
'use strict';
const zlib = require('zlib');
const { readGlb } = require('./gltf');

// ---------- matrizes 4x4 (coluna-major, como no glTF) ----------
const ident = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) {
  const [x, y, z, w] = q;
  return [
    (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
    2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
    2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
    t[0], t[1], t[2], 1,
  ];
}
const xf = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
const xn = (m, v) => { const r = [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]]; const l = Math.hypot(...r) || 1; return r.map((c) => c / l); };
function slerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const bb = d < 0 ? b.map((v) => -v) : b; d = Math.abs(d);
  if (d > 0.9995) { const r = a.map((v, i) => v + (bb[i] - v) * t); const l = Math.hypot(...r); return r.map((v) => v / l); }
  const th = Math.acos(d), s = Math.sin(th);
  return a.map((v, i) => (Math.sin((1 - t) * th) * v + Math.sin(t * th) * bb[i]) / s);
}

/** Pose dos nós no instante t (segundos). */
function pose(gl, acc, t) {
  const nodes = gl.json.nodes.map((n) => ({ t: n.translation || [0, 0, 0], r: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1] }));
  const an = (gl.json.animations || [])[0];
  if (an) {
    for (const ch of an.channels) {
      const sm = an.samplers[ch.sampler];
      const times = acc(sm.input), vals = acc(sm.output);
      const dur = times[times.length - 1] || 1;
      const tt = ((t % dur) + dur) % dur;
      let i = 0; while (i < times.length - 2 && times[i + 1] < tt) i++;
      const f = Math.min(1, Math.max(0, (tt - times[i]) / ((times[i + 1] - times[i]) || 1)));
      const k = ch.target.path === 'rotation' ? 4 : 3;
      const a = Array.from(vals.slice(i * k, i * k + k)), b = Array.from(vals.slice((i + 1) * k, (i + 1) * k + k));
      const v = k === 4 ? slerp(a, b, f) : a.map((x, j) => x + (b[j] - x) * f);
      nodes[ch.target.node][{ rotation: 'r', translation: 't', scale: 's' }[ch.target.path]] = v;
    }
  }
  return nodes;
}

/** Junta todos os triângulos já no espaço do mundo. */
function triangles(glb, t = 0) {
  const gl = readGlb(glb); const { json, acc } = gl;
  const P = pose({ json }, acc, t);
  const tris = [];
  const meshCache = new Map();
  const walk = (ni, parent) => {
    const n = json.nodes[ni];
    const m = mul(parent, trs(P[ni].t, P[ni].r, P[ni].s));
    if (n.mesh !== undefined) {
      let mesh = meshCache.get(n.mesh);
      if (!mesh) {
        mesh = json.meshes[n.mesh].primitives.map((p) => ({ pos: acc(p.attributes.POSITION), nor: acc(p.attributes.NORMAL), col: p.attributes.COLOR_0 !== undefined ? acc(p.attributes.COLOR_0) : null, idx: acc(p.indices), mat: json.materials[p.material] }));
        meshCache.set(n.mesh, mesh);
      }
      for (const pr of mesh) {
        const pbr = pr.mat.pbrMetallicRoughness || {};
        const col = pbr.baseColorFactor || [0.8, 0.8, 0.8, 1];
        const emi = pr.mat.emissiveFactor || [0, 0, 0];
        const wp = [], wn = [];
        for (let i = 0; i < pr.pos.length; i += 3) { wp.push(xf(m, [pr.pos[i], pr.pos[i + 1], pr.pos[i + 2]])); wn.push(xn(m, [pr.nor[i], pr.nor[i + 1], pr.nor[i + 2]])); }
        for (let i = 0; i < pr.idx.length; i += 3) {
          const a = pr.idx[i], b = pr.idx[i + 1], c = pr.idx[i + 2];
          const vc = pr.col ? [a, b, c].map((q) => [pr.col[q * 3], pr.col[q * 3 + 1], pr.col[q * 3 + 2]]) : null;
          tris.push({ v: [wp[a], wp[b], wp[c]], n: [wn[a], wn[b], wn[c]], vc, col, emi, metal: pbr.metallicFactor || 0, rough: pbr.roughnessFactor ?? 0.6, two: !!pr.mat.doubleSided });
        }
      }
    }
    for (const c of n.children || []) walk(c, m);
  };
  for (const r of json.scenes[0].nodes) walk(r, ident());
  return { tris, json };
}

function bounds(tris) {
  const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
  for (const t of tris) for (const v of t.v) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); }
  return { mn, mx, c: mn.map((v, k) => (v + mx[k]) / 2), r: Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 };
}

/**
 * Renderiza para RGB. opts: { width, height, t, yaw (graus), pitch, frame: bounds fixos p/ vídeo, night }
 */
function render(glb, opts = {}) {
  const ss = opts.ss ?? 2; // supersampling: desenha 2x maior e reduz (bordas lisas)
  if (ss > 1) {
    const big = renderRaw(glb, { ...opts, width: (opts.width || 640) * ss, height: (opts.height || 480) * ss });
    return { ...downsample(big, ss), bounds: big.bounds };
  }
  return renderRaw(glb, opts);
}
function downsample({ rgb, width, height }, k) {
  const W = width / k, H = height / k, out = Buffer.alloc(W * H * 3), n = k * k;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) {
    let s = 0; for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) s += rgb[((y * k + j) * width + x * k + i) * 3 + c];
    out[(y * W + x) * 3 + c] = s / n;
  }
  return { rgb: out, width: W, height: H };
}
function renderRaw(glb, opts = {}) {
  const W = opts.width || 640, H = opts.height || 480;
  const { tris, json } = triangles(glb, opts.t || 0);
  const ex = json.scenes[0].extras || {};
  const scenic = !!ex.scenic;
  const bb = opts.frame || ex.frame || bounds(tris);
  const yaw = ((opts.yaw ?? 30) * Math.PI) / 180, pitch = ((opts.pitch ?? (scenic ? 22 : 15)) * Math.PI) / 180;
  const dist = bb.r * (scenic ? 1.25 : 2.2);
  const eye = [bb.c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, bb.c[1] + Math.sin(pitch) * dist, bb.c[2] + Math.cos(yaw) * Math.cos(pitch) * dist];
  const fwd = bb.c.map((v, k) => v - eye[k]); const fl = Math.hypot(...fwd); fwd.forEach((v, k) => (fwd[k] = v / fl));
  const right = [fwd[2] * 0 - fwd[1] * 0, 0, 0]; // calculado abaixo
  const up0 = [0, 1, 0];
  right[0] = fwd[1] * up0[2] - fwd[2] * up0[1]; right[1] = fwd[2] * up0[0] - fwd[0] * up0[2]; right[2] = fwd[0] * up0[1] - fwd[1] * up0[0];
  const rl = Math.hypot(...right); right.forEach((v, k) => (right[k] = v / rl));
  const up = [right[1] * fwd[2] - right[2] * fwd[1], right[2] * fwd[0] - right[0] * fwd[2], right[0] * fwd[1] - right[1] * fwd[0]];
  const f = 1 / Math.tan(((scenic ? 60 : 40) * Math.PI) / 360);
  const near = 0.05;
  const light = (() => { const l = [0.5, 0.9, 0.6]; const n = Math.hypot(...l); return l.map((v) => v / n); })();
  const night = opts.night ?? !!ex.night;
  const buf = Buffer.alloc(W * H * 3), z = new Float32Array(W * H).fill(Infinity);
  // fundo em degradê
  const top = night ? [10, 14, 35] : [120, 170, 230], bot = night ? [30, 30, 60] : [225, 235, 245];
  for (let y = 0; y < H; y++) { const u = y / H; for (let x = 0; x < W; x++) { const o = (y * W + x) * 3; for (let k = 0; k < 3; k++) buf[o + k] = top[k] + (bot[k] - top[k]) * u; } }
  const proj = (v) => {
    const d = [v[0] - eye[0], v[1] - eye[1], v[2] - eye[2]];
    const cz = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
    const cx = d[0] * right[0] + d[1] * right[1] + d[2] * right[2];
    const cy = d[0] * up[0] + d[1] * up[1] + d[2] * up[2];
    return [W / 2 + (cx / cz) * f * (H / 2), H / 2 - (cy / cz) * f * (H / 2), cz];
  };
  const amb = night ? 0.25 : 0.38;
  const fogStart = dist * 0.8, fogRange = dist * (night ? 2.2 : 3);
  for (const tr of tris) {
    const p = tr.v.map(proj);
    if (p[0][2] < near || p[1][2] < near || p[2][2] < near) continue;
    const area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    if (Math.abs(area) < 1e-9) continue;
    // cor por vértice (Gouraud)
    const viewDir = tr.v.map((v) => { const d = [eye[0] - v[0], eye[1] - v[1], eye[2] - v[2]]; const l = Math.hypot(...d); return d.map((c) => c / l); });
    const cols = tr.n.map((n, i) => {
      let nn = n;
      if (n[0] * viewDir[i][0] + n[1] * viewDir[i][1] + n[2] * viewDir[i][2] < 0) nn = n.map((c) => -c);
      const dif = Math.max(0, nn[0] * light[0] + nn[1] * light[1] + nn[2] * light[2]);
      const h = [light[0] + viewDir[i][0], light[1] + viewDir[i][1], light[2] + viewDir[i][2]]; const hl = Math.hypot(...h);
      const spec = Math.pow(Math.max(0, (nn[0] * h[0] + nn[1] * h[1] + nn[2] * h[2]) / hl), 24) * (0.15 + tr.metal * 0.5);
      const hemi = amb * (0.7 + 0.45 * Math.max(-1, Math.min(1, nn[1]))); // luz do céu de cima, mais escuro embaixo
      const rim = scenic ? 0 : Math.pow(1 - Math.max(0, nn[0] * viewDir[i][0] + nn[1] * viewDir[i][1] + nn[2] * viewDir[i][2]), 3) * 0.18; // contorno de luz
      const base = tr.vc ? [0, 1, 2].map((k) => tr.col[k] * tr.vc[i][k]) : tr.col;
      return [0, 1, 2].map((k) => Math.min(1, base[k] * (hemi + (night ? 0.5 : 0.72) * dif) + spec + rim * (night ? 0.5 : 1) + tr.emi[k] * 0.9));
    });
    const minX = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]))), maxX = Math.min(W - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0])));
    const minY = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]))), maxY = Math.min(H - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1])));
    if (minX > maxX || minY > maxY) continue;
    const alpha = tr.col[3] ?? 1;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const px = x + 0.5, py = y + 0.5;
      const w0 = ((p[1][0] - px) * (p[2][1] - py) - (p[2][0] - px) * (p[1][1] - py)) / area;
      const w1 = ((p[2][0] - px) * (p[0][1] - py) - (p[0][0] - px) * (p[2][1] - py)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const depth = 1 / (w0 / p[0][2] + w1 / p[1][2] + w2 / p[2][2]);
      const i = y * W + x;
      if (depth >= z[i]) continue;
      if (alpha >= 0.99) z[i] = depth;
      const o = i * 3;
      const fog = scenic ? Math.min(0.8, Math.max(0, (depth - fogStart) / fogRange)) : 0; // névoa: o longe some no céu
      for (let k = 0; k < 3; k++) {
        let c = (w0 * cols[0][k] + w1 * cols[1][k] + w2 * cols[2][k]) * 255;
        if (fog) { const u = y / H; c = c * (1 - fog) + (top[k] + (bot[k] - top[k]) * u) * fog; }
        buf[o + k] = alpha >= 0.99 ? c : buf[o + k] * (1 - alpha) + c * alpha;
      }
    }
  }
  return { rgb: buf, width: W, height: H, bounds: bb };
}

// ---------- PNG ----------
const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc32(b) { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) { const l = Buffer.alloc(4); l.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc32(td)); return Buffer.concat([l, td, c]); }
function png({ rgb, width, height }) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) { raw[y * (width * 3 + 1)] = 0; rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(width, 0); ih.writeUInt32BE(height, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

/** Duração da animação principal (0 se não tiver). */
function animDuration(glb) {
  const { json, acc } = readGlb(glb);
  const an = (json.animations || [])[0]; if (!an) return 0;
  return Math.max(...an.samplers.map((s) => json.accessors[s.input].max?.[0] || 0));
}

module.exports = { render, png, triangles, bounds, animDuration };
