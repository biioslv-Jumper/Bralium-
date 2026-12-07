// Formas extras para modelos mais caprichados: tubos curvos (pescoço, cauda, chifres, troncos),
// leques (membrana de asa, nadadeira), anéis (planeta) e torno (vasos, potes).
'use strict';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mulS = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t;
const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

/** Curva suave (Catmull-Rom) passando pelos pontos de controle. */
function spline(ctrl, per = 6) {
  const out = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3)));
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

/** Tubo ao longo de uma curva, com raio variável (lista de raios dos pontos de controle). */
function tube(ctrl, radii, seg = 12, per = 5) {
  const pts = ctrl.length > 2 ? spline(ctrl, per) : ctrl;
  const rAt = (i) => { const u = (i / (pts.length - 1)) * (radii.length - 1); const k = Math.min(radii.length - 2, Math.floor(u)); return lerp(radii[k], radii[k + 1], u - k); };
  const p = [], n = [], idx = [];
  let prevN = null;
  for (let i = 0; i < pts.length; i++) {
    const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)]));
    let nr = prevN ? sub(prevN, mulS(t, dot(prevN, t))) : (Math.abs(t[1]) < 0.9 ? cross(t, [0, 1, 0]) : cross(t, [1, 0, 0]));
    nr = norm(nr); const bn = cross(t, nr); prevN = nr;
    const r = rAt(i);
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2, d = add(mulS(nr, Math.cos(a)), mulS(bn, Math.sin(a)));
      p.push(...add(pts[i], mulS(d, r))); n.push(...d);
    }
  }
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  // tampas
  for (const [i, s] of [[0, -1], [pts.length - 1, 1]]) {
    if (rAt(i) < 1e-4) continue;
    const t = norm(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])).map((v) => v * s);
    const c0 = p.length / 3; p.push(...pts[i]); n.push(...t);
    for (let j = 0; j < seg; j++) idx.push(c0, i * (seg + 1) + j, i * (seg + 1) + j + 1);
  }
  return { p, n, idx };
}

/** Leque de triângulos de um centro até um contorno (membrana de asa, nadadeira, folha). Dupla face. */
function fan(center, rim, closed = false) {
  const p = [], n = [], idx = [];
  const m = closed ? rim.length : rim.length - 1;
  for (let i = 0; i < m; i++) {
    const a = rim[i], b = rim[(i + 1) % rim.length];
    const nn = norm(cross(sub(a, center), sub(b, center)));
    const k = p.length / 3;
    p.push(...center, ...a, ...b); n.push(...nn, ...nn, ...nn);
    idx.push(k, k + 1, k + 2);
  }
  return { p, n, idx };
}

/** Anel achatado (anéis de planeta, tapete redondo, sombra). Plano XZ, normal para cima. */
function annulus(rIn, rOut, seg = 64, y = 0) {
  const p = [], n = [], idx = [];
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    p.push(c * rIn, y, s * rIn, c * rOut, y, s * rOut); n.push(0, 1, 0, 0, 1, 0);
  }
  for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  return { p, n, idx };
}

/** Torno: gira um perfil [[raio, altura], ...] em volta do eixo Y (vasos, potes, abajur, coco). */
function lathe(profile, seg = 20) {
  const p = [], n = [], idx = [];
  for (let i = 0; i < profile.length; i++) {
    const [r, y] = profile[i];
    const [r0, y0] = profile[Math.max(0, i - 1)], [r1, y1] = profile[Math.min(profile.length - 1, i + 1)];
    const dr = r1 - r0, dy = y1 - y0, l = Math.hypot(dr, dy) || 1;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      p.push(c * r, y, s * r); n.push((c * dy) / l, -dr / l, (s * dy) / l);
    }
  }
  for (let i = 0; i < profile.length - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  return { p, n, idx };
}

/** Deforma os vértices (ondinhas na água, rochas irregulares). */
function displace(g, fn) {
  const p = g.p.slice();
  for (let i = 0; i < p.length; i += 3) { const d = fn(p[i], p[i + 1], p[i + 2], g.n[i], g.n[i + 1], g.n[i + 2]); p[i] += d[0]; p[i + 1] += d[1]; p[i + 2] += d[2]; }
  return { ...g, p };
}

module.exports = { tube, spline, fan, annulus, lathe, displace, mix3, smooth, norm, lerp };
