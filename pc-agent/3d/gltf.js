// Monta arquivos GLB (glTF 2.0 binário) a partir de uma cena simples: nós com malhas, materiais PBR,
// hierarquia e animações (rotação/translação/escala por nó). Sem dependências.
'use strict';

// ---------- malhas primitivas (posições, normais, índices) ----------
function box(w = 1, h = 1, d = 1) {
  const x = w / 2, y = h / 2, z = d / 2;
  const faces = [
    [[1, 0, 0], [[x, -y, -z], [x, y, -z], [x, y, z], [x, -y, z]]], [[-1, 0, 0], [[-x, -y, z], [-x, y, z], [-x, y, -z], [-x, -y, -z]]],
    [[0, 1, 0], [[-x, y, -z], [-x, y, z], [x, y, z], [x, y, -z]]], [[0, -1, 0], [[-x, -y, z], [-x, -y, -z], [x, -y, -z], [x, -y, z]]],
    [[0, 0, 1], [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]]], [[0, 0, -1], [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]]],
  ];
  const p = [], n = [], idx = [];
  for (const [nn, vs] of faces) { const b = p.length / 3; for (const v of vs) { p.push(...v); n.push(...nn); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return { p, n, idx };
}
function sphere(r = 0.5, seg = 20, rings = 14, sx = 1, sy = 1, sz = 1) {
  const p = [], n = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const v = i / rings, th = v * Math.PI;
    for (let j = 0; j <= seg; j++) {
      const u = j / seg, ph = u * Math.PI * 2;
      const nx = Math.sin(th) * Math.cos(ph), ny = Math.cos(th), nz = Math.sin(th) * Math.sin(ph);
      p.push(nx * r * sx, ny * r * sy, nz * r * sz);
      const l = Math.hypot(nx / sx, ny / sy, nz / sz) || 1; n.push(nx / sx / l, ny / sy / l, nz / sz / l);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return { p, n, idx };
}
function cylinder(rTop = 0.5, rBot = 0.5, h = 1, seg = 18, caps = true) {
  const p = [], n = [], idx = [];
  const slope = (rBot - rTop) / h;
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const l = Math.hypot(1, slope);
    p.push(c * rTop, h / 2, s * rTop); n.push(c / l, slope / l, s / l);
    p.push(c * rBot, -h / 2, s * rBot); n.push(c / l, slope / l, s / l);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  if (caps) for (const [y, r, ny] of [[h / 2, rTop, 1], [-h / 2, rBot, -1]]) {
    if (r <= 0) continue;
    const c0 = p.length / 3; p.push(0, y, 0); n.push(0, ny, 0);
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(Math.cos(a) * r, y, Math.sin(a) * r); n.push(0, ny, 0); }
    for (let i = 0; i < seg; i++) ny > 0 ? idx.push(c0, c0 + i + 2, c0 + i + 1) : idx.push(c0, c0 + i + 1, c0 + i + 2);
  }
  return { p, n, idx };
}
const cone = (r = 0.5, h = 1, seg = 18) => cylinder(0, r, h, seg, true);
/** Polígono plano dos dois lados (asas, nadadeiras, telhado), pontos no plano XY. */
function flat(points, thickness = 0.02) {
  const p = [], n = [], idx = [];
  for (const [side, z] of [[1, thickness / 2], [-1, -thickness / 2]]) {
    const b = p.length / 3;
    for (const [x, y] of points) { p.push(x, y, z); n.push(0, 0, side); }
    for (let i = 1; i < points.length - 1; i++) side > 0 ? idx.push(b, b + i, b + i + 1) : idx.push(b, b + i + 1, b + i);
  }
  return { p, n, idx };
}
/** Prisma (telhado de casa): triângulo no plano XY extrudado em Z. */
function prism(w, h, d) {
  const x = w / 2, z = d / 2;
  const tri = [[-x, 0], [x, 0], [0, h]];
  const p = [], n = [], idx = [];
  const add = (vs, nn) => { const b = p.length / 3; for (const v of vs) { p.push(...v); n.push(...nn); } return b; };
  let b = add(tri.map(([a, c]) => [a, c, z]), [0, 0, 1]); idx.push(b, b + 1, b + 2);
  b = add(tri.map(([a, c]) => [a, c, -z]), [0, 0, -1]); idx.push(b, b + 2, b + 1);
  const sl = Math.hypot(x, h);
  b = add([[x, 0, z], [x, 0, -z], [0, h, -z], [0, h, z]], [h / sl, x / sl, 0]); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  b = add([[0, h, z], [0, h, -z], [-x, 0, -z], [-x, 0, z]], [-h / sl, x / sl, 0]); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  b = add([[-x, 0, z], [-x, 0, -z], [x, 0, -z], [x, 0, z]], [0, -1, 0]); idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  return { p, n, idx };
}
/** Terreno ondulado (cenários). */
function terrain(size, seg, heightFn) {
  const p = [], n = [], idx = [];
  const s = size / seg;
  const H = (i, j) => heightFn(-size / 2 + i * s, -size / 2 + j * s);
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= seg; j++) {
    const x = -size / 2 + i * s, z = -size / 2 + j * s;
    p.push(x, H(i, j), z);
    const dx = H(i + 1, j) - H(i - 1, j), dz = H(i, j + 1) - H(i, j - 1);
    const l = Math.hypot(dx, 2 * s, dz); n.push(-dx / l, 2 * s / l, -dz / l);
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  return { p, n, idx };
}

// ---------- quatérnios ----------
function quat(axis, deg) { const a = (deg * Math.PI) / 360, s = Math.sin(a), l = Math.hypot(...axis) || 1; return [axis[0] / l * s, axis[1] / l * s, axis[2] / l * s, Math.cos(a)]; }
function qmul(a, b) { return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]]; }
const euler = (x = 0, y = 0, z = 0) => qmul(qmul(quat([0, 1, 0], y), quat([1, 0, 0], x)), quat([0, 0, 1], z));

// ---------- escrita GLB ----------
/**
 * scene = { name, nodes: [{ name, mesh?: {geo, mat}, t?, r?, s?, children?: [...] }], materials: {nome: {color:[r,g,b,a], metal, rough, emissive}},
 *           animations: [{ name, duration, tracks: [{ node: 'nome', path: 'rotation'|'translation'|'scale', times: [...], values: [[...], ...] }] }] }
 */
function writeGlb(scene) {
  const gl = { asset: { version: '2.0', generator: 'Rafa AI 3D' }, scene: 0, scenes: [{ name: scene.name || 'Cena', nodes: [], ...(scene.extras ? { extras: scene.extras } : {}) }], nodes: [], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [] };
  const chunks = []; let off = 0;
  const pushData = (typed, target) => {
    const buf = new Uint8Array(typed.buffer, typed.byteOffset, typed.byteLength);
    const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); off += pad; }
    gl.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: buf.length, ...(target ? { target } : {}) });
    chunks.push(buf); off += buf.length;
    return gl.bufferViews.length - 1;
  };
  const accessor = (arr, type, comp, target, minmax) => {
    const typed = comp === 5126 ? new Float32Array(arr) : comp === 5125 ? new Uint32Array(arr) : new Uint16Array(arr);
    const bv = pushData(typed, target);
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    const a = { bufferView: bv, componentType: comp, count: arr.length / size, type };
    if (minmax) {
      const mn = Array(size).fill(Infinity), mx = Array(size).fill(-Infinity);
      for (let i = 0; i < arr.length; i++) { const k = i % size; mn[k] = Math.min(mn[k], arr[i]); mx[k] = Math.max(mx[k], arr[i]); }
      a.min = mn; a.max = mx;
    }
    gl.accessors.push(a); return gl.accessors.length - 1;
  };
  const matIndex = {};
  for (const [name, m] of Object.entries(scene.materials || {})) {
    matIndex[name] = gl.materials.length;
    gl.materials.push({ name, pbrMetallicRoughness: { baseColorFactor: m.color.length === 4 ? m.color : [...m.color, 1], metallicFactor: m.metal ?? 0, roughnessFactor: m.rough ?? 0.6 }, ...(m.emissive ? { emissiveFactor: m.emissive } : {}), ...(m.color[3] < 1 ? { alphaMode: 'BLEND' } : {}), doubleSided: !!m.doubleSided });
  }
  const geoCache = new Map();
  const nodeIndex = {};
  const addNode = (nd) => {
    const out = { name: nd.name };
    if (nd.t) out.translation = nd.t; if (nd.r) out.rotation = nd.r; if (nd.s) out.scale = nd.s;
    if (nd.mesh) {
      const key = nd.mesh.geo;
      let mi = geoCache.get(key) ?? -1;
      if (mi < 0 || nd.mesh.mat !== gl.meshes[mi]._mat) {
        const g = nd.mesh.geo;
        const big = g.p.length / 3 > 65535;
        const attrs = { POSITION: accessor(g.p, 'VEC3', 5126, 34962, true), NORMAL: accessor(g.n, 'VEC3', 5126, 34962) };
        if (g.c && g.c.length === g.p.length) attrs.COLOR_0 = accessor(g.c, 'VEC3', 5126, 34962); // cor por vértice (degradês, listras, neve no topo)
        const prim = { attributes: attrs, indices: accessor(g.idx, 'SCALAR', big ? 5125 : 5123, 34963), material: matIndex[nd.mesh.mat] ?? 0, mode: 4 };
        gl.meshes.push({ name: nd.name, primitives: [prim], _mat: nd.mesh.mat });
        mi = gl.meshes.length - 1; geoCache.set(key, mi);
      }
      out.mesh = mi;
    }
    gl.nodes.push(out);
    const i = gl.nodes.length - 1;
    nodeIndex[nd.name] = i;
    if (nd.children?.length) out.children = nd.children.map(addNode);
    return i;
  };
  gl.scenes[0].nodes = scene.nodes.map(addNode);
  for (const m of gl.meshes) delete m._mat;
  if (scene.animations?.length) {
    gl.animations = scene.animations.map((an) => {
      const samplers = [], channels = [];
      for (const tr of an.tracks) {
        if (nodeIndex[tr.node] === undefined) continue;
        const input = accessor(tr.times, 'SCALAR', 5126, undefined, true);
        const output = accessor(tr.values.flat(), tr.path === 'rotation' ? 'VEC4' : 'VEC3', 5126);
        samplers.push({ input, output, interpolation: 'LINEAR' });
        channels.push({ sampler: samplers.length - 1, target: { node: nodeIndex[tr.node], path: tr.path } });
      }
      return { name: an.name, samplers, channels };
    });
  }
  if (!gl.materials.length) gl.materials.push({ name: 'padrão', pbrMetallicRoughness: { baseColorFactor: [0.8, 0.8, 0.8, 1] } });
  const binLen = off + ((4 - (off % 4)) % 4);
  gl.buffers.push({ byteLength: binLen });
  const enc = new TextEncoder().encode(JSON.stringify(gl));
  const jsonLen = enc.length + ((4 - (enc.length % 4)) % 4);
  const total = 12 + 8 + jsonLen + 8 + binLen;
  const out = new Uint8Array(total), dv = new DataView(out.buffer);
  dv.setUint32(0, 0x46546c67, true); dv.setUint32(4, 2, true); dv.setUint32(8, total, true);
  dv.setUint32(12, jsonLen, true); dv.setUint32(16, 0x4e4f534a, true);
  out.set(enc, 20); out.fill(0x20, 20 + enc.length, 20 + jsonLen);
  dv.setUint32(20 + jsonLen, binLen, true); dv.setUint32(24 + jsonLen, 0x004e4942, true);
  let p = 28 + jsonLen; for (const c of chunks) { out.set(c, p); p += c.length; }
  return typeof Buffer !== 'undefined' ? Buffer.from(out.buffer) : out;
}

/** Lê um GLB (usado pelo renderizador e pelos testes). */
function readGlb(buf) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('não é GLB');
  const jl = dv.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jl)));
  const binStart = 20 + jl + 8;
  const bin = u8.subarray(binStart, binStart + dv.getUint32(20 + jl, true));
  const acc = (i) => {
    const a = json.accessors[i], bv = json.bufferViews[a.bufferView];
    const size = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type];
    const T = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : Uint16Array;
    const start = bin.byteOffset + bv.byteOffset + (a.byteOffset || 0);
    return new T(bin.buffer.slice(start, start + a.count * size * T.BYTES_PER_ELEMENT));
  };
  return { json, acc };
}

/** Pinta cada vértice com fn(x, y, z) → [r, g, b] (multiplica a cor do material). */
function paint(g, fn) { const c = []; for (let i = 0; i < g.p.length; i += 3) c.push(...fn(g.p[i], g.p[i + 1], g.p[i + 2])); return { ...g, c }; }
/** Junta várias malhas numa só (menos nós, arquivo menor). parts: [{ g, t?, s? }] */
function merge(parts) {
  const out = { p: [], n: [], idx: [], c: [] }; let any = false;
  for (const { g, t = [0, 0, 0], s = [1, 1, 1] } of parts) {
    const b = out.p.length / 3;
    for (let i = 0; i < g.p.length; i += 3) { out.p.push(g.p[i] * s[0] + t[0], g.p[i + 1] * s[1] + t[1], g.p[i + 2] * s[2] + t[2]); const nx = g.n[i] / s[0], ny = g.n[i + 1] / s[1], nz = g.n[i + 2] / s[2], l = Math.hypot(nx, ny, nz) || 1; out.n.push(nx / l, ny / l, nz / l); }
    if (g.c) { any = true; out.c.push(...g.c); } else for (let i = 0; i < g.p.length; i += 3) out.c.push(1, 1, 1);
    for (const k of g.idx) out.idx.push(b + k);
  }
  if (!any) delete out.c;
  return out;
}

module.exports = { paint, merge, box, sphere, cylinder, cone, flat, prism, terrain, quat, qmul, euler, writeGlb, readGlb };
