// Modelos versão 2 — seguindo as skills "modelagem-3d", "personagem-3d-animado" e "assets-para-jogos":
// proporções melhores, formas orgânicas (tubos curvos), cor por vértice (barriga, listras, neve),
// detalhes (garras, espinhos, chifres curvos, brilho nos olhos) e cenários com mais elementos.
'use strict';
const G = require('./gltf');
const { tube, fan, annulus, lathe, displace, mix3, smooth } = require('./shapes');

const S = Math.sin, C = Math.cos, TAU = Math.PI * 2, R = Math.PI / 180;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ---------- montar peças numa malha só ----------
function rotM(rx, ry, rz) { // graus, ordem Y·X·Z (igual ao G.euler)
  const [a, b, c] = [rx * R, ry * R, rz * R];
  const X = [[1, 0, 0], [0, C(a), -S(a)], [0, S(a), C(a)]], Y = [[C(b), 0, S(b)], [0, 1, 0], [-S(b), 0, C(b)]], Z = [[C(c), -S(c), 0], [S(c), C(c), 0], [0, 0, 1]];
  const mm = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  return mm(mm(Y, X), Z);
}
/** Coloca uma peça: escala, gira (graus) e move. */
function place(g, t = [0, 0, 0], rot = [0, 0, 0], s = [1, 1, 1]) {
  const M = rotM(...rot), p = [], n = [];
  for (let i = 0; i < g.p.length; i += 3) {
    const v = [g.p[i] * s[0], g.p[i + 1] * s[1], g.p[i + 2] * s[2]];
    p.push(...[0, 1, 2].map((k) => M[k][0] * v[0] + M[k][1] * v[1] + M[k][2] * v[2] + t[k]));
    const w = [g.n[i] / s[0], g.n[i + 1] / s[1], g.n[i + 2] / s[2]];
    const q = [0, 1, 2].map((k) => M[k][0] * w[0] + M[k][1] * w[1] + M[k][2] * w[2]); const l = Math.hypot(...q) || 1;
    n.push(q[0] / l, q[1] / l, q[2] / l);
  }
  return { ...g, p, n };
}
/** Junta peças (cada uma pode ter cor própria por vértice). */
function join(...parts) {
  const out = { p: [], n: [], idx: [], c: [] };
  for (const g of parts.flat()) {
    const b = out.p.length / 3;
    out.p.push(...g.p); out.n.push(...g.n);
    for (const k of g.idx) out.idx.push(b + k);
    if (g.c) out.c.push(...g.c); else for (let i = 0; i < g.p.length / 3; i++) out.c.push(...(g.tint || [1, 1, 1]));
  }
  return out;
}
const tint = (g, rgb) => ({ ...g, tint: rgb, c: undefined });
const paint = G.paint;

function builder(name) {
  const materials = {}, tracks = [];
  const mat = (n, color, o = {}) => { materials[n] = { color, rough: 0.55, ...o }; return n; };
  const node = (name, geo, m, t, r, s, children) => ({ name, ...(geo ? { mesh: { geo, mat: m } } : {}), ...(t ? { t } : {}), ...(r ? { r } : {}), ...(s ? { s } : {}), ...(children ? { children } : {}) });
  const loop = (n, path, fn, duration = 2, steps = 24) => { const times = [], values = []; for (let i = 0; i <= steps; i++) { const u = i / steps; times.push(+(u * duration).toFixed(4)); values.push(fn(u)); } tracks.push({ node: n, path, times, values }); };
  const finish = (nodes, anim = 'animacao', duration = 2, extras) => ({ name, nodes, materials, extras, animations: tracks.length ? [{ name: anim, duration, tracks }] : [] });
  return { mat, node, loop, finish };
}
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
/** Sombra suave no chão (disco escuro transparente) — dá a sensação de que o modelo está apoiado. */
function shadowNode(B, r, y = 0.005) {
  B.mat('sombra', [0, 0, 0, 0.28], { rough: 1 });
  return B.node('sombra', annulus(0.001, r, 40, y), 'sombra');
}

// ================= DRAGÃO =================
function dragon(spec, COLORS) {
  const B = builder('Dragão');
  const c = COLORS[spec.color] || COLORS.vermelho;
  const belly = [0.98, 0.82, 0.5], dark = c.map((v) => v * 0.55), horn = [0.95, 0.9, 0.78], claw = [0.25, 0.22, 0.2];
  const memb = mix3(c, belly, 0.45);
  B.mat('pele', [1, 1, 1], { rough: 0.45 }); // cor vem dos vértices
  B.mat('membrana', [1, 1, 1, 1], { doubleSided: true, rough: 0.7 });
  B.mat('olho', [1, 1, 1], { rough: 0.15 }); B.mat('pupila', [0.03, 0.02, 0.02], { rough: 0.1 }); B.mat('brilho', [1, 1, 1], { emissive: [1, 1, 1] });
  const fly = spec.anim !== 'parado' && spec.anim !== 'andar';
  // pele: em cima a cor, embaixo a barriga clara (degradê)
  const skin = (g, yCut = -0.1) => paint(g, (x, y) => mix3(c, belly, smooth(yCut + 0.08, yCut - 0.12, y)));

  // corpo (tronco + peito + quadril + pescoço + espinhos)
  const spine = [];
  for (let i = 0; i < 9; i++) { const z = 0.55 - i * 0.14; spine.push(tint(place(G.cone(0.06 - i * 0.003, 0.16, 8), [0, 0.4 + 0.05 * S(i), z], [-25, 0, 0]), dark)); }
  const body = join(
    skin(place(tube([[0, 0, -0.75], [0, 0.03, -0.4], [0, 0.04, 0.05], [0, 0.1, 0.45], [0, 0.2, 0.68]], [0.22, 0.38, 0.45, 0.4, 0.28], 20, 6), [0, 0, 0], [0, 0, 0], [0.88, 1, 1])),
    paint(tube([[0, 0.2, 0.62], [0, 0.55, 0.86], [0, 0.9, 0.98], [0, 1.08, 1.1]], [0.25, 0.19, 0.16, 0.15], 16), (x, y, z) => mix3(c, belly, smooth(0.06, 0.13, z - (0.62 + (y - 0.2) * 0.55)))),
    ...spine,
    ...[0, 1, 2, 3].map((i) => tint(place(G.cone(0.05, 0.13, 8), [0, 0.42 + i * 0.22, 0.78 + i * 0.07], [-40, 0, 0]), dark)),
  );

  // cabeça
  const eye = (sx) => B.node('olho' + sx, G.sphere(0.068, 14, 10), 'olho', [sx * 0.13, 0.08, 0.11], null, null, [
    B.node('pupila' + sx, G.sphere(0.038, 12, 8), 'pupila', [sx * 0.012, 0, 0.045], null, [0.7, 1.25, 0.7]),
    B.node('brilho' + sx, G.sphere(0.013, 6, 4), 'brilho', [sx * 0.0, 0.025, 0.062]),
  ]);
  const head = join(
    skin(place(G.sphere(0.24, 20, 14), [0, 0, 0], [0, 0, 0], [1, 0.88, 1.05]), -0.05),
    skin(place(G.sphere(0.17, 18, 12), [0, -0.04, 0.26], [8, 0, 0], [0.88, 0.68, 1.55]), -0.06),
    tint(place(G.sphere(0.13, 14, 10), [0, -0.15, 0.2], [10, 0, 0], [0.82, 0.38, 1.45]), belly),
    ...[-1, 1].map((sx) => tint(place(G.sphere(0.018, 8, 6), [sx * 0.055, 0.03, 0.485]), [0.15, 0.05, 0.05])), // narinas
    ...[-1, 1].map((sx) => tint(place(G.sphere(0.06, 10, 8), [sx * 0.12, 0.15, 0.1], [0, 0, sx * -20], [1.2, 0.45, 0.8]), dark)), // sobrancelhas
    ...[-1, 1].map((sx) => tint(tube([[sx * 0.1, 0.14, -0.02], [sx * 0.15, 0.3, -0.14], [sx * 0.15, 0.38, -0.32], [sx * 0.12, 0.4, -0.42]], [0.055, 0.04, 0.02, 0.004], 10), horn)),
    ...[-1, 1].map((sx) => tint(place(G.cone(0.035, 0.14, 8), [sx * 0.2, -0.02, -0.05], [0, 0, sx * -70]), horn)), // espinhos da bochecha
    ...[-1, 1].map((sx) => tint(place(G.cone(0.018, 0.06, 6), [sx * 0.08, -0.1, 0.42], [180, 0, 0]), [0.98, 0.98, 0.95])), // dentinhos
  );
  const headNode = B.node('cabeca', head, 'pele', [0, 1.12, 1.18], null, null, [eye(-1), eye(1)]);

  // asas: braço + dedos (ossos) + membrana
  const wing = (sx) => {
    const sh = [0, 0, 0], el = [sx * 0.45, 0.28, -0.05], wr = [sx * 0.85, 0.42, -0.12];
    const tips = [[sx * 1.55, 0.3, -0.35], [sx * 1.35, 0.0, -0.62], [sx * 1.0, -0.12, -0.7]];
    const bones = join(
      tint(tube([sh, el, wr], [0.07, 0.05, 0.04], 10, 4), c),
      ...tips.map((t) => tint(tube([wr, t], [0.035, 0.008], 8), dark)),
      tint(place(G.cone(0.03, 0.12, 8), [wr[0] + sx * 0.05, wr[1] + 0.08, wr[2] + 0.02], [0, 0, sx * -30]), claw), // polegar
    );
    // membrana: contorno passando pelas pontas, com "barriga" entre os dedos
    const sag = (a, b, k = 0.12) => [(a[0] + b[0]) / 2 - sx * k * 0.6, (a[1] + b[1]) / 2 - k, (a[2] + b[2]) / 2 + k * 0.4];
    const rim = [sh, el, wr, tips[0], sag(tips[0], tips[1]), tips[1], sag(tips[1], tips[2]), tips[2], [sx * 0.45, -0.1, -0.6], [sx * 0.05, -0.08, -0.55]];
    const membrane = paint(fan([sx * 0.7, 0.12, -0.35], rim, false), (x, y, z) => mix3(memb, c, smooth(0.3, 1.4, Math.abs(x)) * 0.4));
    return B.node('asa_' + sx, null, null, [sx * 0.3, 0.3, 0.3], null, null, [B.node('asa_ossos_' + sx, bones, 'pele'), B.node('asa_membrana_' + sx, membrane, 'membrana')]);
  };

  // pernas: coxa + canela + pé com 3 garras
  const leg = (name, x, z, front) => {
    const len = front ? 0.7 : 0.78, th = front ? 0.12 : 0.17;
    const g = join(
      skin(place(G.sphere(th * 1.6, 14, 10), [0, -0.05, 0], [0, 0, 0], [0.8, 1.2, 1.1]), -0.3),
      skin(tube([[0, -0.1, 0], [0, -len * 0.55, front ? 0.06 : -0.08], [0, -len, 0.02]], [th, th * 0.75, th * 0.6], 12), -10),
      tint(place(G.sphere(th * 0.9, 12, 8), [0, -len - 0.02, 0.08], [0, 0, 0], [1, 0.5, 1.5]), c),
      ...[-1, 0, 1].map((k) => tint(place(G.cone(0.025, 0.09, 6), [k * th * 0.55, -len - 0.04, 0.08 + th * 1.2], [90, 0, 0]), claw)),
    );
    return B.node(name, null, null, [x, -0.18, z], null, null, [B.node(name + '_m', g, 'pele')]);
  };

  // cauda: 6 elos encadeados (cada um balança um pouco depois do anterior) + ponta em forma de pá
  let tail = null;
  for (let i = 5; i >= 0; i--) {
    const r0 = 0.22 - i * 0.032, r1 = Math.max(0.02, r0 - 0.032);
    const segG = join(
      skin(tube([[0, 0, 0], [0, -0.02, -0.21], [0, -0.03, -0.42]], [r0, (r0 + r1) / 2, r1], 12), -r0 * 0.4),
      tint(place(G.cone(0.04, 0.12, 6), [0, r0 * 0.9, -0.2], [-35, 0, 0]), dark),
    );
    const kids = [B.node('cauda' + i + '_m', segG, 'pele')];
    if (i === 5) kids.push(B.node('ponta', paint(fan([0, 0, -0.62], [[0, 0, -0.42], [0.18, 0, -0.6], [0, 0, -0.85], [-0.18, 0, -0.6]], true), () => dark), 'membrana'));
    if (tail) kids.push(tail);
    tail = B.node('cauda' + i, null, null, [0, 0, i === 0 ? -0.62 : -0.42], null, null, kids);
  }

  const y0 = fly ? 1.35 : 1.0;
  const root = B.node('corpo', body, 'pele', [0, y0, 0], null, null, [
    headNode, wing(1), wing(-1), tail,
    leg('perna_te', 0.3, -0.5, false), leg('perna_td', -0.3, -0.5, false), leg('perna_fe', 0.28, 0.48, true), leg('perna_fd', -0.28, 0.48, true),
  ]);
  const D = fly ? 1.1 : 3;
  const amp = fly ? 1 : 0.15;
  for (const sx of [1, -1]) {
    B.loop('asa_' + sx, 'rotation', (u) => G.euler(8 * S(u * TAU + 0.4), 0, sx * (10 + (fly ? 38 : 6) * S(u * TAU))), D);
  }
  B.loop('corpo', 'translation', (u) => [0, y0 + (fly ? 0.14 : 0.02) * S(u * TAU + 1.7), 0], D);
  B.loop('corpo', 'rotation', (u) => G.euler((fly ? 4 : 1) * S(u * TAU + 1.2), 0, (fly ? 2 : 0) * S(u * TAU / 1)), D);
  B.loop('cabeca', 'rotation', (u) => G.euler(5 * S(u * TAU + 2.2) - 4, 10 * amp * S(u * TAU * 0.5), 0), D);
  for (let i = 0; i < 6; i++) B.loop('cauda' + i, 'rotation', (u) => G.euler(-3 + 3 * S(u * TAU - i * 0.5), (fly ? 9 : 6) * S(u * TAU - i * 0.55), 0), D);
  if (fly) for (const n of ['perna_te', 'perna_td']) B.loop(n, 'rotation', (u) => G.euler(-55 + 5 * S(u * TAU), 0, 0), D, 12);
  if (fly) for (const n of ['perna_fe', 'perna_fd']) B.loop(n, 'rotation', (u) => G.euler(35 + 5 * S(u * TAU), 0, 0), D, 12);
  const nodes = [root];
  if (!fly) nodes.unshift(shadowNode(B, 1.1));
  return B.finish(nodes, fly ? 'voar' : 'parado', D);
}

// ================= PEIXE =================
function fish(spec, COLORS) {
  const B = builder('Peixe');
  const c = COLORS[spec.color] || COLORS.laranja;
  const light = mix3(c, [1, 1, 0.95], 0.6), stripe = mix3(c, [1, 1, 1], 0.85), fin = mix3(c, [1, 0.95, 0.85], 0.35);
  B.mat('escama', [1, 1, 1], { rough: 0.25, metal: 0.15 }); B.mat('barbatana', [1, 1, 1, 0.92], { doubleSided: true, rough: 0.4 });
  B.mat('olho', [1, 1, 1], { rough: 0.1 }); B.mat('pupila', [0.02, 0.02, 0.03], { rough: 0.05 }); B.mat('brilho', [1, 1, 1], { emissive: [1, 1, 1] });
  // corpo em gota (mais gordo na frente) com listras e barriga clara
  const body = paint(displace(G.sphere(0.4, 28, 18, 0.48, 0.82, 1.25), (x, y, z) => [0, 0, z < 0 ? z * 0.25 : 0]), (x, y, z) => {
    const band = smooth(0.75, 0.97, Math.abs(S(z * 7 + 1.2))) * smooth(-0.15, 0.1, y) * (z > -0.38 && z < 0.3 ? 1 : 0);
    return mix3(mix3(c, light, smooth(-0.05, -0.25, y)), stripe, band);
  });
  const eye = (sx) => B.node('olho' + sx, G.sphere(0.065, 14, 10), 'olho', [sx * 0.16, 0.08, 0.3], null, null, [
    B.node('pup' + sx, G.sphere(0.04, 12, 8), 'pupila', [sx * 0.03, 0, 0.02]), B.node('bri' + sx, G.sphere(0.012, 6, 4), 'brilho', [sx * 0.05, 0.02, 0.035]),
  ]);
  const mouth = tint(place(G.sphere(0.05, 10, 8), [0, -0.05, 0.48], [0, 0, 0], [1.3, 0.6, 0.6]), mix3(c, [0.5, 0.1, 0.1], 0.6));
  const dorsal = paint(fan([0, 0.3, -0.05], [[0, 0.3, 0.22], [0, 0.55, 0.05], [0, 0.6, -0.1], [0, 0.45, -0.28], [0, 0.28, -0.3]]), () => fin);
  const ventral = paint(fan([0, -0.28, -0.1], [[0, -0.3, 0.05], [0, -0.45, -0.12], [0, -0.3, -0.25]]), () => fin);
  const tailFin = paint(fan([0, 0, -0.08], [[0, 0.05, 0], [0, 0.42, -0.35], [0, 0.2, -0.28], [0, 0, -0.2], [0, -0.2, -0.28], [0, -0.42, -0.35], [0, -0.05, 0]]), (x, y, z) => mix3(fin, c, smooth(-0.1, -0.35, z)));
  const pect = (sx) => B.node('peitoral' + sx, paint(fan([0, 0, 0], [[0, 0.04, 0], [sx * 0.22, 0.02, -0.12], [sx * 0.18, -0.06, -0.2], [0, -0.04, -0.02]]), () => fin), 'barbatana', [sx * 0.17, -0.08, 0.12]);
  const root = B.node('corpo', null, null, [0, 1, 0], null, null, [
    B.node('tronco', join(body, mouth), 'escama'),
    B.node('nadadeiras', join(dorsal, ventral), 'barbatana'),
    eye(-1), eye(1), pect(1), pect(-1),
    B.node('cauda', null, null, [0, 0, -0.48], null, null, [B.node('cauda_m', tailFin, 'barbatana')]),
  ]);
  const D = 1.2;
  B.loop('cauda', 'rotation', (u) => G.euler(0, 28 * S(u * TAU), 0), D);
  B.loop('corpo', 'rotation', (u) => G.euler(0, -7 * S(u * TAU), 2 * S(u * TAU * 2)), D);
  B.loop('corpo', 'translation', (u) => [0, 1 + 0.04 * S(u * TAU), 0.05 * S(u * TAU)], D);
  for (const sx of [1, -1]) B.loop('peitoral' + sx, 'rotation', (u) => G.euler(0, sx * 20 * S(u * TAU * 2), 0), D);
  return B.finish([B.node('peixe', null, null, null, G.euler(0, 65, 0), null, [root])], 'nadar', D);
}

// ================= CENÁRIOS =================
function treePine(rnd, s = 1, col = [0.13, 0.42, 0.2]) {
  const k = 0.8 + rnd() * 0.5;
  return join(
    tint(place(G.cylinder(0.07, 0.11, 0.7, 8), [0, 0.35 * s, 0], [0, 0, 0], [s, s, s]), [0.4, 0.26, 0.14]),
    ...[0, 1, 2].map((i) => tint(place(G.cone(0.62 - i * 0.15, 0.8, 10), [0, (0.75 + i * 0.42) * s, 0], [0, rnd() * 60, 0], [s * k, s, s * k]), col.map((v) => v * (0.9 + i * 0.08)))),
  );
}
function treeRound(rnd, s = 1) {
  const g = [0.22 + rnd() * 0.1, 0.5 + rnd() * 0.15, 0.2];
  return join(
    tint(place(G.cylinder(0.06, 0.1, 0.9, 8), [0, 0.45 * s, 0], [0, 0, 0], [s, s, s]), [0.42, 0.28, 0.16]),
    tint(place(G.sphere(0.5, 12, 8), [0, 1.15 * s, 0], [0, 0, 0], [s * 1.05, s * 0.9, s]), g),
    tint(place(G.sphere(0.35, 10, 8), [0.3 * s, 1.0 * s, 0.1 * s], [0, 0, 0], [s, s, s]), g.map((v) => v * 0.9)),
    tint(place(G.sphere(0.33, 10, 8), [-0.28 * s, 1.05 * s, -0.12 * s], [0, 0, 0], [s, s, s]), g.map((v) => v * 1.08)),
  );
}
function rock(rnd, s = 1, col = [0.5, 0.5, 0.52]) {
  return tint(displace(place(G.sphere(0.4, 8, 6), [0, 0.15 * s, 0], [0, rnd() * 360, 0], [s * (0.8 + rnd() * 0.5), s * 0.6, s]), () => [(rnd() - 0.5) * 0.08 * s, (rnd() - 0.5) * 0.06 * s, (rnd() - 0.5) * 0.08 * s]), col);
}
function palm(rnd, s = 1) {
  const lean = 0.5 + rnd() * 0.5, dir = rnd() * TAU, dx = C(dir) * lean, dz = S(dir) * lean;
  const top = [dx * s, 3.1 * s, dz * s];
  const trunk = paint(tube([[0, 0, 0], [dx * 0.15 * s, 1.1 * s, dz * 0.15 * s], [dx * 0.5 * s, 2.2 * s, dz * 0.5 * s], top], [0.17 * s, 0.13 * s, 0.11 * s, 0.1 * s], 10), (x, y) => (Math.floor(y * 6 / s) % 2 ? [0.55, 0.4, 0.25] : [0.47, 0.33, 0.2]));
  const leaves = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU + rnd() * 0.3, L = (1.3 + rnd() * 0.4) * s;
    const tip = [top[0] + C(a) * L, top[1] - 0.55 * s, top[2] + S(a) * L], mid = [top[0] + C(a) * L * 0.5, top[1] + 0.15 * s, top[2] + S(a) * L * 0.5];
    const side = [-S(a) * 0.22 * s, 0, C(a) * 0.22 * s];
    leaves.push(paint(fan(mid, [top, [mid[0] + side[0], mid[1] - 0.05 * s, mid[2] + side[2]], tip, [mid[0] - side[0], mid[1] - 0.05 * s, mid[2] - side[2]]], true), (x, y, z) => mix3([0.12, 0.45, 0.15], [0.35, 0.65, 0.2], rnd())));
  }
  const nuts = [0, 1, 2].map((i) => tint(place(G.sphere(0.11 * s, 8, 6), [top[0] + C(i * 2.1) * 0.13 * s, top[1] - 0.15 * s, top[2] + S(i * 2.1) * 0.13 * s]), [0.35, 0.22, 0.1]));
  return join(trunk, ...leaves, ...nuts);
}

/** Quadrado 1x1 virado para +Z (janelas). */
const QUAD = { p: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], idx: [0, 1, 2, 0, 2, 3] };

function scenery(spec) {
  const k = spec.kind, night = spec.night || k === 'espaco';
  const B = builder('Cenário: ' + k);
  const rnd = rng(11);
  B.mat('v', [1, 1, 1], { rough: 0.8 }); // tudo pintado por vértice
  B.mat('vd', [1, 1, 1], { rough: 0.8, doubleSided: true });
  B.mat('luz', [1, 0.92, 0.7], { emissive: [1, 0.85, 0.55] });
  B.mat('vidro', [0.6, 0.8, 1, 0.55], { rough: 0.05 });
  const nodes = [];
  let frame;
  const sunCol = night ? [0.95, 0.95, 0.85] : [1, 0.95, 0.75];
  B.mat('astro', sunCol, { emissive: sunCol });

  if (k === 'cidade') {
    const lit = [1, 0.82, 0.45], unlit = [0.2, 0.25, 0.33];
    const ground = [], blocks = [], windows = [], roofs = [], lights = [];
    ground.push(tint(place(G.box(44, 0.1, 44), [0, -0.05, 0]), [0.16, 0.17, 0.2]));
    for (let g = -12; g <= 12; g += 4) { // ruas com faixa
      ground.push(tint(place(G.box(44, 0.02, 1.2), [0, 0.01, g + 2]), [0.09, 0.09, 0.11]), tint(place(G.box(1.2, 0.02, 44), [g + 2, 0.01, 0]), [0.09, 0.09, 0.11]));
      for (let d = -20; d < 20; d += 1.5) ground.push(tint(place(G.box(0.5, 0.025, 0.08), [d, 0.012, g + 2]), [0.9, 0.8, 0.2]));
    }
    const pal = [[0.55, 0.58, 0.66], [0.38, 0.42, 0.52], [0.72, 0.68, 0.6], [0.28, 0.3, 0.38], [0.62, 0.5, 0.45]];
    for (let x = -10; x <= 10; x += 4) for (let z = -10; z <= 10; z += 4) {
      if (Math.abs(x) < 2 && Math.abs(z) < 2) continue;
      for (const [ox, oz] of [[-0.8, -0.8], [0.8, 0.8], [-0.8, 0.8], [0.8, -0.8]]) {
        if (rnd() < 0.15) continue;
        const near = Math.hypot(x, z) < 7;
        const w = 1.1 + rnd() * 0.4, d = 1.1 + rnd() * 0.4, h = 1.2 + rnd() * (near ? 8 : 4);
        const cx = x + ox, cz = z + oz, col = pal[Math.floor(rnd() * pal.length)];
        blocks.push(tint(place(G.box(w, h, d), [cx, h / 2, cz]), col));
        roofs.push(tint(place(G.box(w * 0.4, 0.3, d * 0.3), [cx + (rnd() - 0.5) * 0.3, h + 0.15, cz]), col.map((v) => v * 0.8)));
        if (h > 6 && rnd() < 0.5) roofs.push(tint(place(G.cylinder(0.02, 0.02, 1.2, 4), [cx, h + 0.6, cz]), [0.6, 0.6, 0.6]));
        // janelas em grade nas 4 faces
        const floors = Math.floor(h / 0.45);
        const cols = Math.hypot(cx, cz) < 9 ? 3 : 2;
        for (let f = 1; f < floors; f++) for (const [fx, fz, rw, rd] of [[0, d / 2 + 0.01, w, 0.02], [0, -d / 2 - 0.01, w, 0.02], [w / 2 + 0.01, 0, 0.02, d], [-w / 2 - 0.01, 0, 0.02, d]]) {
          for (let i = 0; i < cols; i++) {
            const on = rnd() < (night ? 0.55 : 0.2);
            const off = (i - (cols - 1) / 2) * ((rw > 0.1 ? rw : rd) / cols);
            const ry = rw > 0.1 ? (fz > 0 ? 0 : 180) : (fx > 0 ? 90 : -90);
            windows.push(tint(place(QUAD, [cx + fx + (rw > 0.1 ? off : 0), f * 0.45, cz + fz + (rd > 0.1 ? off : 0)], [0, ry, 0], [0.18, 0.22, 1]), night ? (on ? lit : unlit) : (on ? [0.75, 0.85, 0.95] : [0.3, 0.38, 0.48])));
          }
        }
      }
    }
    for (let g = -12; g <= 12; g += 4) for (let d = -11; d <= 11; d += 4) { // postes
      ground.push(tint(place(G.cylinder(0.03, 0.04, 1.1, 6), [d + 2.7, 0.55, g + 2.7]), [0.3, 0.3, 0.32]));
      lights.push(place(G.sphere(0.09, 8, 6), [d + 2.7, 1.12, g + 2.7]));
    }
    nodes.push(B.node('chao', join(ground), 'v'), B.node('predios', join(blocks, roofs), 'v'));
    B.mat('janelas', [1, 1, 1], { emissive: night ? [0.9, 0.7, 0.35] : [0.05, 0.06, 0.08] });
    nodes.push(B.node('janelas', join(windows), 'janelas'), B.node('postes', join(lights), night ? 'luz' : 'v'));
    nodes.push(B.node('astro', G.sphere(1.2, 16, 12), 'astro', [14, 16, -30]));
    frame = { c: [0, 2.5, 0], r: 13 };
  } else if (k === 'floresta' || k === 'montanhas') {
    const mont = k === 'montanhas';
    const lake = [1.5, -3.5];
    const hf = (x, z) => (mont ? 0.7 : 0.35) * S(x * 0.35) * C(z * 0.3) + 0.25 * S(x * 0.9 + z * 0.7) - (mont ? 1.6 * Math.exp(-((x - lake[0]) ** 2 / 14 + (z - lake[1]) ** 2 / 6)) : 0);
    nodes.push(B.node('terreno', paint(G.terrain(44, 60, hf), (x, y) => mix3([0.16, 0.42, 0.15], [0.42, 0.62, 0.25], smooth(-0.6, 0.8, y))), 'v'));
    const parts = [];
    if (mont) {
      for (let i = 0; i < 8; i++) {
        const h = 5 + rnd() * 6, r = 3.5 + rnd() * 2.5, x = -18 + i * 5.2 + rnd() * 2, z = -13 - rnd() * 7;
        parts.push(paint(displace(place(G.cone(r, h, 14), [x, h / 2 - 0.6, z]), (px, py, pz) => [(rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4]), (px, py, pz) => {
          const t = (py - (h / 2 - 0.6) + h / 2) / h; return t > 0.66 + 0.06 * S(px * 3 + pz * 2) ? [0.97, 0.98, 1] : mix3([0.3, 0.29, 0.29], [0.55, 0.53, 0.5], t);
        }));
      }
      // lago
      B.mat('agua', [0.2, 0.45, 0.7, 0.85], { rough: 0.05, metal: 0.1 });
      nodes.push(B.node('lago', place(G.cylinder(3, 3, 0.05, 40), [lake[0], -0.35, lake[1]], [0, 0, 0], [1.5, 1, 1]), 'agua'));
    }
    const nTrees = mont ? 40 : 110;
    for (let i = 0; i < nTrees; i++) {
      const x = (rnd() - 0.5) * 38, z = (rnd() - 0.5) * 38;
      if (Math.hypot(x, z) < 2.5 || (mont && Math.hypot((x - lake[0]) / 1.5, z - lake[1]) < 3.4)) continue;
      const s = 0.7 + rnd() * 0.8, y = hf(x, z) - 0.05;
      const t = rnd() < (mont ? 0.85 : 0.6) ? treePine(rnd, s) : treeRound(rnd, s);
      parts.push(place(t, [x, y, z], [0, rnd() * 360, 0]));
    }
    for (let i = 0; i < 25; i++) { const x = (rnd() - 0.5) * 30, z = (rnd() - 0.5) * 30; parts.push(place(rock(rnd, 0.4 + rnd() * 0.6), [x, hf(x, z) - 0.05, z])); }
    for (let i = 0; i < 60; i++) { const x = (rnd() - 0.5) * 24, z = (rnd() - 0.5) * 24; parts.push(tint(place(G.sphere(0.05, 6, 4), [x, hf(x, z) + 0.04, z]), [[0.95, 0.3, 0.4], [1, 0.9, 0.3], [0.95, 0.95, 1]][i % 3])); } // flores
    nodes.push(B.node('natureza', join(parts), 'v'));
    nodes.push(B.node('astro', G.sphere(1.4, 16, 12), 'astro', [16, 18, -34]));
    frame = { c: [0, mont ? 3 : 1.6, -2], r: 13 };
  } else if (k === 'praia' || k === 'deserto') {
    const praia = k === 'praia';
    const hf = (x, z) => (praia ? 0.35 * smooth(-8, 5, z) - 0.6 * (1 - smooth(-11, -7, z)) + 0.05 * S(x * 0.7) : 0.9 * S(x * 0.3 + C(z * 0.2)) * C(z * 0.25));
    nodes.push(B.node('areia', paint(G.terrain(44, 60, hf), (x, y, z) => (praia ? mix3([0.78, 0.66, 0.46], [0.97, 0.87, 0.64], smooth(-7.5, -3.5, z)) : mix3([0.85, 0.62, 0.38], [0.97, 0.82, 0.55], smooth(-0.8, 0.8, y)))), 'v'));
    const parts = [];
    if (praia) {
      B.mat('mar', [1, 1, 1, 0.9], { rough: 0.08, metal: 0.1 });
      const sea = paint(displace(G.terrain(44, 60, () => 0), (x, y, z) => [0, 0.05 * S(x * 1.3 + z * 0.4), 0]), (x, y, z) => mix3([0.05, 0.3, 0.55], [0.25, 0.75, 0.8], smooth(-16, -7, z)));
      nodes.push(B.node('mar', place(sea, [0, 0.02, -14], [0, 0, 0], [1, 1, 0.6]), 'mar'));
      for (let i = 0; i < 30; i++) parts.push(tint(place(G.box(0.6 + rnd(), 0.02, 0.06), [(rnd() - 0.5) * 30, 0.06, -7.6 + rnd() * 0.5]), [1, 1, 1])); // espuma
      for (let i = 0; i < 9; i++) { const x = -12 + i * 3 + rnd() * 1.5, z = -2 + rnd() * 9; parts.push(place(palm(rnd, 0.8 + rnd() * 0.35), [x, hf(x, z) - 0.05, z])); }
      // guarda-sol e toalha
      parts.push(paint(place(G.cone(1.1, 0.45, 16), [1.5, 2.1, 1.5]), (x, y, z) => (Math.floor((Math.atan2(z - 1.5, x - 1.5) + Math.PI) / (Math.PI / 4)) % 2 ? [0.95, 0.25, 0.25] : [1, 1, 1])));
      parts.push(tint(place(G.cylinder(0.03, 0.03, 2.1, 6), [1.5, 1.05, 1.5]), [0.9, 0.9, 0.9]));
      parts.push(paint(place(G.box(0.9, 0.02, 1.7), [2.2, hf(2.2, 2.4) + 0.02, 2.4], [0, 15, 0]), (x, y, z) => (Math.floor(z * 4) % 2 ? [0.2, 0.5, 0.95] : [1, 0.85, 0.2])));
      parts.push(tint(place(G.sphere(0.2, 12, 8), [0.6, hf(0.6, 2.8) + 0.2, 2.8]), [1, 0.35, 0.3])); // bola
      for (let i = 0; i < 6; i++) parts.push(place(rock(rnd, 0.5), [-14 + rnd() * 28, hf(0, -6.5), -6.5 - rnd()]));
      frame = { c: [0, 1.5, -1.5], r: 12 };
    } else {
      for (let i = 0; i < 14; i++) {
        const x = (rnd() - 0.5) * 26, z = (rnd() - 0.5) * 26, s = 0.7 + rnd() * 0.6, y = hf(x, z) - 0.1;
        const cac = [0.2, 0.5, 0.22];
        parts.push(tint(place(G.cylinder(0.22, 0.26, 2 * s, 10), [x, y + s, z]), cac), tint(place(G.sphere(0.22, 10, 6), [x, y + 2 * s, z]), cac));
        parts.push(tint(tube([[x, y + 0.8 * s, z], [x + 0.45 * s, y + 0.85 * s, z], [x + 0.5 * s, y + 1.4 * s, z]], [0.13, 0.12, 0.11], 8), cac));
        if (rnd() < 0.6) parts.push(tint(tube([[x, y + 1.1 * s, z], [x - 0.4 * s, y + 1.15 * s, z], [x - 0.45 * s, y + 1.6 * s, z]], [0.11, 0.1, 0.09], 8), cac));
      }
      for (let i = 0; i < 20; i++) { const x = (rnd() - 0.5) * 30, z = (rnd() - 0.5) * 30; parts.push(place(rock(rnd, 0.5 + rnd(), [0.65, 0.45, 0.32]), [x, hf(x, z) - 0.1, z])); }
      frame = { c: [0, 2, -2], r: 13 };
    }
    nodes.push(B.node('coisas', join(parts), 'vd'));
    nodes.push(B.node('astro', G.sphere(1.4, 16, 12), 'astro', [12, 15, -30]));
  } else if (k === 'espaco') {
    const stars = [];
    for (let i = 0; i < 260; i++) { const a = rnd() * TAU, b = (rnd() - 0.5) * Math.PI, d = 34 + rnd() * 8; const t = rnd(); stars.push(tint(place(G.sphere(0.05 + rnd() * 0.12, 5, 4), [C(a) * C(b) * d, S(b) * d, S(a) * C(b) * d]), t < 0.2 ? [0.7, 0.8, 1] : t < 0.3 ? [1, 0.85, 0.6] : [1, 1, 1])); }
    B.mat('estrelas', [1, 1, 1], { emissive: [1, 1, 1] });
    nodes.push(B.node('estrelas', join(stars), 'estrelas'));
    const pc = [0.85, 0.55, 0.32];
    const planet = paint(G.sphere(3, 48, 32), (x, y, z) => { const b = S(y * 3.2 + 0.6 * S(x * 0.8)); return mix3(pc, [0.98, 0.86, 0.66], 0.5 + 0.5 * b); });
    B.mat('anel', [1, 1, 1, 0.6], { doubleSided: true, rough: 0.6 });
    const ring = paint(annulus(3.9, 5.4, 96), (x, y, z) => { const r = Math.hypot(x, z); return mix3([0.75, 0.65, 0.5], [0.95, 0.9, 0.78], 0.5 + 0.5 * S(r * 9)); });
    nodes.push(B.node('planeta', planet, 'v', [0, 0, 0], G.euler(0, 0, 0), null, [B.node('aneis', ring, 'anel', null, G.euler(20, 0, 12))]));
    const moon = paint(G.sphere(0.6, 24, 16), (x, y, z) => (((S(x * 7) * C(y * 6) * S(z * 5)) > 0.55) ? [0.42, 0.44, 0.48] : [0.7, 0.72, 0.76]));
    nodes.push(B.node('lua', moon, 'v', [7.2, 3.4, -2]));
    const ast = []; for (let i = 0; i < 26; i++) { const a = rnd() * TAU, d = 9.5 + rnd() * 2; ast.push(place(rock(rnd, 0.18 + rnd() * 0.25, [0.45, 0.42, 0.4]), [C(a) * d, (rnd() - 0.5) * 1.2 - 0.15, S(a) * d])); }
    nodes.push(B.node('asteroides', join(ast), 'v'));
    B.mat('sol', [1, 0.9, 0.6], { emissive: [1, 0.85, 0.5] }); B.mat('halo', [1, 0.8, 0.4, 0.12], { emissive: [1, 0.6, 0.2] });
    nodes.push(B.node('sol', G.sphere(1.6, 20, 14), 'sol', [-16, 7, -22], null, null, [B.node('halo', G.sphere(2.6, 20, 14), 'halo')]));
    B.loop('planeta', 'rotation', (u) => G.euler(0, u * 360, 0), 20, 36);
    B.loop('asteroides', 'rotation', (u) => G.euler(0, u * 360, 0), 40, 36);
    frame = { c: [1.5, 0, 0], r: 8.5 };
  } else { // sala
    const wall = spec.color ? G.paint : null; void wall;
    const wc = spec.color ? mix3(spec.colorRgb, [1, 1, 1], 0.55) : [0.9, 0.87, 0.8];
    const p = [];
    p.push(paint(place(G.box(8, 0.1, 8), [0, -0.05, 0]), (x, y, z) => (Math.floor((x + 4) * 2.5) % 2 ? [0.6, 0.42, 0.26] : [0.55, 0.38, 0.23]))); // piso de tábuas
    p.push(paint(place(G.box(8, 4, 0.1), [0, 2, -4]), (x, y) => mix3(wc, wc.map((v) => v * 0.8), smooth(4, 0, y))));
    p.push(paint(place(G.box(0.1, 4, 8), [-4, 2, 0]), (x, y) => mix3(wc, wc.map((v) => v * 0.8), smooth(4, 0, y))));
    p.push(tint(place(G.box(8, 0.12, 0.04), [0, 0.06, -3.93]), [0.95, 0.95, 0.95]), tint(place(G.box(0.04, 0.12, 8), [-3.93, 0.06, 0]), [0.95, 0.95, 0.95])); // rodapé
    p.push(paint(place(lathe([[0.001, 0], [2.2, 0], [2.2, 0.02], [0.001, 0.02]], 40), [0.3, 0.005, -0.6], [0, 0, 0], [1, 1, 0.7]), (x, y, z) => (Math.floor(Math.hypot(x - 0.3, (z + 0.6) / 0.7) * 3) % 2 ? [0.75, 0.25, 0.25] : [0.95, 0.85, 0.65]))); // tapete
    // sofá com braços e almofadas
    const sofa = [0.25, 0.35, 0.62];
    p.push(tint(place(G.box(2.6, 0.45, 1), [0, 0.32, -3.2]), sofa), tint(place(G.box(2.6, 0.75, 0.25), [0, 0.75, -3.62]), sofa.map((v) => v * 0.9)));
    for (const sx of [-1, 1]) p.push(tint(place(G.box(0.25, 0.65, 1), [sx * 1.42, 0.42, -3.2]), sofa.map((v) => v * 0.85)));
    p.push(tint(place(G.box(1.2, 0.18, 0.85), [-0.62, 0.62, -3.15]), sofa.map((v) => v * 1.1)), tint(place(G.box(1.2, 0.18, 0.85), [0.62, 0.62, -3.15]), sofa.map((v) => v * 1.1)));
    p.push(tint(place(G.box(0.45, 0.4, 0.15), [-0.8, 0.9, -3.35], [-12, 10, 0]), [0.95, 0.75, 0.3]), tint(place(G.box(0.45, 0.4, 0.15), [0.85, 0.9, -3.35], [-12, -8, 0]), [0.9, 0.4, 0.45]));
    // mesa de centro
    p.push(tint(place(G.box(1.3, 0.06, 0.7), [0.2, 0.45, -1.4]), [0.45, 0.3, 0.18]));
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.push(tint(place(G.box(0.05, 0.42, 0.05), [0.2 + a * 0.58, 0.21, -1.4 + b * 0.28]), [0.35, 0.22, 0.13]));
    p.push(tint(place(lathe([[0.001, 0], [0.08, 0], [0.1, 0.14], [0.07, 0.16]], 16), [0.4, 0.48, -1.4]), [0.95, 0.95, 0.95])); // xícara
    // estante com livros
    p.push(tint(place(G.box(1.4, 2.4, 0.4), [-3.75, 1.2, 1.6], [0, 90, 0]), [0.5, 0.33, 0.2]));
    for (let sh = 0; sh < 4; sh++) {
      let z = 1.0;
      while (z < 2.2) { const w = 0.06 + rnd() * 0.06, h = 0.32 + rnd() * 0.15; p.push(tint(place(G.box(0.28, h, w), [-3.6, 0.2 + sh * 0.56 + h / 2, z + w / 2]), [[0.8, 0.2, 0.2], [0.2, 0.4, 0.8], [0.95, 0.8, 0.2], [0.2, 0.6, 0.35], [0.6, 0.3, 0.6]][Math.floor(rnd() * 5)])); z += w + 0.01; }
    }
    // planta
    p.push(tint(place(lathe([[0.001, 0], [0.18, 0], [0.24, 0.45], [0.2, 0.47]], 16), [2.8, 0, -3.3]), [0.75, 0.4, 0.25]));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; p.push(tint(place(G.sphere(0.22, 8, 6), [2.8 + C(a) * 0.18, 0.75 + (i % 3) * 0.18, -3.3 + S(a) * 0.18], [0, 0, 0], [0.7, 1.2, 0.7]), [0.18, 0.55 - (i % 3) * 0.08, 0.22])); }
    // quadro e abajur
    p.push(tint(place(G.box(1.2, 0.8, 0.05), [0, 2.4, -3.94]), [0.3, 0.2, 0.12]), paint(place(G.box(1.05, 0.65, 0.06), [0, 2.4, -3.92]), (x, y) => mix3([0.95, 0.6, 0.3], [0.3, 0.55, 0.9], smooth(2.1, 2.7, y))));
    p.push(tint(place(G.cylinder(0.02, 0.02, 1.5, 6), [-2.6, 0.75, -3.3]), [0.2, 0.2, 0.2]), tint(place(G.cylinder(0.18, 0.18, 0.02, 12), [-2.6, 0.01, -3.3]), [0.2, 0.2, 0.2]));
    nodes.push(B.node('moveis', join(p), 'v'));
    nodes.push(B.node('cupula', place(lathe([[0.12, 0], [0.25, -0.35], [0.24, -0.36]], 16), [-2.6, 1.75, -3.3]), 'luz'));
    // janela com luz
    nodes.push(B.node('janela', join(tint(place(G.box(0.06, 1.6, 2), [-3.96, 2.2, -1.6]), [0.95, 0.95, 0.95])), 'v'));
    B.mat('ceu_janela', [0.7, 0.85, 1], { emissive: night ? [0.05, 0.08, 0.2] : [0.55, 0.7, 0.9] });
    nodes.push(B.node('vidro_janela', place(G.box(0.07, 1.45, 1.85), [-3.95, 2.2, -1.6]), 'ceu_janela'));
    nodes.push(B.node('lampada', G.sphere(0.2, 12, 8), 'luz', [0, 3.75, -1]));
    frame = { c: [-0.5, 1.4, -1.2], r: 4.6 };
  }
  return B.finish(nodes, 'cena', k === 'espaco' ? 20 : 12, { scenic: true, night, frame });
}


// ================= ÁRVORE DETALHADA (pronta para jogos / Roblox) =================
// Tronco curvo com raízes, galhos em 3 níveis, copa em tufos irregulares com cor por vértice
// (mais escura embaixo, mais clara no alto). Duas malhas (madeira e folhas), cada uma < 20 mil triângulos.
function treeDetailed(spec = {}) {
  const rnd = rng(spec.seed || 7);
  const B = builder('Árvore detalhada');
  B.mat('madeira', [1, 1, 1], { rough: 0.9 });
  B.mat('folhas', [1, 1, 1], { rough: 0.75 });
  const leaf = spec.colorRgb || [0.2, 0.52, 0.18];
  const bark = [0.36, 0.24, 0.15];
  const wood = [], tufts = [];
  const v = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const nrm = (a) => { const l = Math.hypot(...a) || 1; return a.map((x) => x / l); };
  const barkCol = (g) => { const c = []; for (let i = 0; i < g.p.length; i += 3) { const k = 0.82 + 0.3 * (0.5 + 0.5 * S(g.p[i + 1] * 23 + g.p[i] * 9)); c.push(bark[0] * k, bark[1] * k, bark[2] * k); } return { ...g, c }; };

  // galho: curva de 4 pontos a partir de base/direção; devolve as pontas para os próximos galhos
  function branch(base, dir, len, r0, level) {
    const ctrl = [base];
    let d = nrm(dir), p = base;
    for (let i = 1; i <= 3; i++) {
      d = nrm([d[0] + (rnd() - 0.5) * 0.35, d[1] + (level === 0 ? 0.08 : 0.12), d[2] + (rnd() - 0.5) * 0.35]);
      p = [p[0] + d[0] * len / 3, p[1] + d[1] * len / 3, p[2] + d[2] * len / 3]; ctrl.push(p);
    }
    wood.push(barkCol(tube(ctrl, [r0, r0 * 0.75, r0 * 0.5, r0 * 0.3], level === 0 ? 14 : 8, level === 0 ? 6 : 4)));
    const tip = ctrl[3];
    if (level >= 2) { tufts.push({ c: tip, r: 0.42 + rnd() * 0.2 }); return; }
    const kids = level === 0 ? 5 : 3;
    for (let i = 0; i < kids; i++) {
      const t = level === 0 ? 0.45 + (i / kids) * 0.5 : 0.5 + rnd() * 0.45;
      const at = t < 1 / 3 ? v(ctrl[0], ctrl[1], t * 3) : t < 2 / 3 ? v(ctrl[1], ctrl[2], t * 3 - 1) : v(ctrl[2], ctrl[3], t * 3 - 2);
      const a = (i / kids) * TAU + rnd() * 0.8;
      const out = [C(a), level === 0 ? 0.55 + rnd() * 0.35 : 0.35 + rnd() * 0.4, S(a)];
      branch(at, out, len * (level === 0 ? 0.55 : 0.6), r0 * (level === 0 ? 0.42 : 0.5), level + 1);
    }
    if (level === 1) tufts.push({ c: tip, r: 0.5 + rnd() * 0.2 });
  }
  branch([0, 0, 0], [0.05, 1, 0.02], 2.4, 0.2, 0);
  // raízes aparentes
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + rnd() * 0.5, L = 0.45 + rnd() * 0.25;
    wood.push(barkCol(tube([[0, 0.28, 0], [C(a) * L * 0.5, 0.08, S(a) * L * 0.5], [C(a) * L, -0.04, S(a) * L]], [0.11, 0.07, 0.025], 7, 4)));
  }
  // topo da copa
  tufts.push({ c: [0.05, 3.25, 0.0], r: 0.75 });
  // tufos: esferas amassadas e irregulares, cor pela altura (sombra embaixo, sol em cima)
  const ys = tufts.map((t) => t.c[1]), y0 = Math.min(...ys) - 0.6, y1 = Math.max(...ys) + 0.6;
  const leafGeo = tufts.map((t, i) => {
    const sub = [];
    const n = 3;
    for (let j = 0; j < n; j++) {
      const o = j === 0 ? [0, 0, 0] : [(rnd() - 0.5) * t.r, (rnd() - 0.2) * t.r * 0.6, (rnd() - 0.5) * t.r];
      const r = t.r * (j === 0 ? 1 : 0.65 + rnd() * 0.2);
      const seed = i * 7 + j;
      let g = place(G.sphere(1, 10, 7), [t.c[0] + o[0], t.c[1] + o[1], t.c[2] + o[2]], [0, rnd() * 360, 0], [r * 1.15, r * 0.85, r * 1.1]);
      g = displace(g, (x, y, z, nx, ny, nz) => { const k = 0.09 * r * S(x * 9 + seed) * C(z * 8 - seed) + 0.06 * r * S(y * 13 + seed * 2); return [nx * k, ny * k, nz * k]; });
      sub.push(g);
    }
    return join(...sub);
  });
  const leaves = join(...leafGeo);
  leaves.c = [];
  for (let i = 0; i < leaves.p.length; i += 3) {
    const h = clamp((leaves.p[i + 1] - y0) / (y1 - y0)), up = clamp(leaves.n[i + 1] * 0.5 + 0.5);
    const k = 0.55 + 0.35 * h + 0.25 * up, jit = 0.92 + 0.16 * (0.5 + 0.5 * S(leaves.p[i] * 17 + leaves.p[i + 2] * 13));
    leaves.c.push(leaf[0] * k * jit * (1 + 0.15 * h), leaf[1] * k * jit, leaf[2] * k * jit * 0.9);
  }
  const trunk = join(...wood);
  const nodes = [B.node('arvore', null, null, null, null, null, [B.node('tronco_galhos', trunk, 'madeira'), B.node('copa', leaves, 'folhas')])];
  if (spec.shadow) nodes.push(shadowNode(B, 1.9)); // sem sombra por padrão: no Roblox ela viraria uma peça
  return B.finish(nodes, 'parado', 1);
}

module.exports = { treeDetailed, dragon, fish, scenery, place, join, tint, shadowNode, builder };
