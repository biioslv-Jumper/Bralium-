import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromImage, cleanMask } from '../../pc-agent/3d/fromImage.js';
import { writeGlb, readGlb } from '../../pc-agent/3d/gltf.js';

const img = (w: number, h: number, inside: (x: number, y: number) => boolean) => {
  const rgb = new Uint8Array(w * h * 3), mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (inside(x, y)) { mask[i] = 1; rgb[i * 3] = 40; rgb[i * 3 + 1] = 200; rgb[i * 3 + 2] = 230; } else { rgb[i * 3] = rgb[i * 3 + 1] = rgb[i * 3 + 2] = 255; } }
  return { w, h, rgb, mask };
};

test('círculo vira almofada fechada: mais alta no meio, borda em z=0, cores da imagem', () => {
  const sc = fromImage(img(40, 40, (x, y) => Math.hypot(x - 20, y - 20) < 15)) as any;
  const g = sc.nodes[0].mesh.geo; const n = g.p.length / 3;
  assert.equal(g.c.length, g.p.length); assert.equal(g.n.length, g.p.length);
  let maxZ = 0, minZ = 0; for (let i = 0; i < n; i++) { maxZ = Math.max(maxZ, g.p[i * 3 + 2]); minZ = Math.min(minZ, g.p[i * 3 + 2]); }
  assert.ok(maxZ > 0.2 && Math.abs(minZ + maxZ) < 1e-6, 'frente e verso simétricos');
  assert.ok(g.idx.length / 3 > 1000 && g.idx.every((k: number) => k < n));
  assert.ok(g.c[1] > g.c[0] && g.c[2] > g.c[0], 'ciano continua ciano');
  const glb = writeGlb(sc); const back = readGlb(glb);
  assert.equal(back.json.animations[0].name, 'girar');
});
test('pedacinhos soltos somem; sem objeto vira relevo da imagem inteira', () => {
  const m = img(30, 30, (x, y) => (x > 5 && x < 25 && y > 5 && y < 25) || (x === 1 && y === 1));
  const c = cleanMask(m.mask, 30, 30); assert.equal(c[31], 0); assert.equal(c[15 * 30 + 15], 1);
  const sc = fromImage(img(20, 20, () => false)) as any; assert.ok(sc.nodes[0].mesh.geo.p.length / 3 === 800);
});
