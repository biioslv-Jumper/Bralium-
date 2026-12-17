// Visualizador 3D leve (WebGL, sem bibliotecas): abre os .glb gerados pelos PCs, com animação e giro pelo toque/mouse.
// eslint-disable-next-line @typescript-eslint/no-require-imports
import * as gltf from '../../pc-agent/3d/gltf.js';

type M4 = Float32Array;
const { readGlb } = gltf as unknown as { readGlb: (b: Uint8Array) => { json: any; acc: (i: number) => Float32Array | Uint16Array | Uint32Array } };

function persp(fovy: number, aspect: number, near: number, far: number): M4 {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
function lookAt(e: number[], c: number[], up = [0, 1, 0]): M4 {
  let z = [e[0] - c[0], e[1] - c[1], e[2] - c[2]]; let l = Math.hypot(...z); z = z.map((v) => v / l);
  let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]]; l = Math.hypot(...x); x = x.map((v) => v / l);
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
}
function mul(a: ArrayLike<number>, b: ArrayLike<number>): M4 { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function trs(t: number[], q: number[], s: number[]): M4 {
  const [x, y, z, w] = q;
  return new Float32Array([(1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1]);
}
function slerp(a: number[], b: number[], t: number) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const bb = d < 0 ? b.map((v) => -v) : b; d = Math.abs(d);
  if (d > 0.9995) { const r = a.map((v, i) => v + (bb[i] - v) * t); const l = Math.hypot(...r); return r.map((v) => v / l); }
  const th = Math.acos(d), s = Math.sin(th);
  return a.map((v, i) => (Math.sin((1 - t) * th) * v + Math.sin(t * th) * bb[i]) / s);
}

const VS = `attribute vec3 p; attribute vec3 n; attribute vec3 c; uniform mat4 M, VP; varying vec3 vn; varying vec3 vw; varying vec3 vc;
void main(){ vec4 w = M * vec4(p,1.0); vw = w.xyz; vn = mat3(M) * n; vc = c; gl_Position = VP * w; }`;
// Mesma luz do renderizador dos PCs: céu em cima (hemisférica), sol, brilho, contorno e névoa nos cenários.
const FS = `precision mediump float; varying vec3 vn; varying vec3 vw; varying vec3 vc; uniform vec4 col; uniform vec3 emi; uniform vec3 eye; uniform float metal; uniform float night; uniform float scenic; uniform vec3 fogc; uniform vec2 fogr;
void main(){ vec3 N = normalize(vn); vec3 V = normalize(eye - vw); if (dot(N,V) < 0.0) N = -N; vec3 L = normalize(vec3(0.5,0.9,0.6));
 float d = max(dot(N,L),0.0); vec3 H = normalize(L+V); float s = pow(max(dot(N,H),0.0), 24.0) * (0.15 + metal*0.5);
 float amb = mix(0.38, 0.25, night) * (0.7 + 0.45 * clamp(N.y, -1.0, 1.0)); float k = mix(0.72, 0.5, night);
 float rim = (1.0 - scenic) * pow(1.0 - max(dot(N,V), 0.0), 3.0) * 0.18 * mix(1.0, 0.5, night);
 vec3 base = col.rgb * vc;
 vec3 o = min(base*(amb + k*d) + s + rim + emi*0.9, 1.0);
 float fog = scenic * clamp((length(vw - eye) - fogr.x) / fogr.y, 0.0, 0.8);
 gl_FragColor = vec4(mix(o, fogc, fog), col.a); }`;

export interface ViewerHandle { dispose(): void; setPlaying(p: boolean): void; setSpin(on: boolean): void; info: { nodes: number; tris: number; anim: string | null; duration: number } }

export function mountViewer(canvas: HTMLCanvasElement, bytes: Uint8Array): ViewerHandle {
  const gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true }) as WebGLRenderingContext | null;
  if (!gl) throw new Error('Este aparelho não tem WebGL.');
  gl.getExtension('OES_element_index_uint');
  const { json, acc } = readGlb(bytes);
  const sh = (t: number, src: string) => { const s = gl.createShader(t)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader'); return s; };
  const prog = gl.createProgram()!; gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const aP = gl.getAttribLocation(prog, 'p'), aN = gl.getAttribLocation(prog, 'n'), aC = gl.getAttribLocation(prog, 'c');
  gl.enableVertexAttribArray(aP); gl.enableVertexAttribArray(aN);
  let tris = 0;
  const meshes = (json.meshes as any[]).map((m) => m.primitives.map((p: any) => {
    const vb = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, acc(p.attributes.POSITION), gl.STATIC_DRAW);
    const nb = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, acc(p.attributes.NORMAL), gl.STATIC_DRAW);
    let cb: WebGLBuffer | null = null; // cor por vértice (opcional)
    if (p.attributes.COLOR_0 !== undefined) { cb = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, acc(p.attributes.COLOR_0), gl.STATIC_DRAW); }
    const idx = acc(p.indices); const ib = gl.createBuffer()!; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    tris += idx.length / 3;
    const mat = json.materials[p.material] || {}; const pbr = mat.pbrMetallicRoughness || {};
    return { vb, nb, cb, ib, count: idx.length, type: idx instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, col: pbr.baseColorFactor || [0.8, 0.8, 0.8, 1], emi: mat.emissiveFactor || [0, 0, 0], metal: pbr.metallicFactor || 0, blend: mat.alphaMode === 'BLEND' };
  }));
  const anim = (json.animations || [])[0];
  const channels = anim ? anim.channels.map((ch: any) => { const s = anim.samplers[ch.sampler]; return { node: ch.target.node, path: ch.target.path, times: acc(s.input), vals: acc(s.output) }; }) : [];
  const duration = channels.reduce((m: number, c: any) => Math.max(m, c.times[c.times.length - 1] || 0), 0);
  const ex = json.scenes[0].extras || {};
  const night = ex.night ? 1 : 0;

  function worldMats(t: number) {
    const P = (json.nodes as any[]).map((n) => ({ t: n.translation || [0, 0, 0], r: n.rotation || [0, 0, 0, 1], s: n.scale || [1, 1, 1] }));
    for (const ch of channels) {
      const T = ch.times, tt = duration ? t % (T[T.length - 1] || duration) : 0; let i = 0; while (i < T.length - 2 && T[i + 1] < tt) i++;
      const f = Math.min(1, Math.max(0, (tt - T[i]) / ((T[i + 1] - T[i]) || 1))); const k = ch.path === 'rotation' ? 4 : 3;
      const a = Array.from(ch.vals.slice(i * k, i * k + k)) as number[], b = Array.from(ch.vals.slice((i + 1) * k, (i + 1) * k + k)) as number[];
      (P[ch.node] as any)[{ rotation: 'r', translation: 't', scale: 's' }[ch.path as string]!] = k === 4 ? slerp(a, b, f) : a.map((x, j) => x + (b[j] - x) * f);
    }
    const out: { mesh: number; m: M4 }[] = [];
    const walk = (ni: number, parent: ArrayLike<number>) => { const n = json.nodes[ni]; const m = mul(parent, trs(P[ni].t, P[ni].r, P[ni].s)); if (n.mesh !== undefined) out.push({ mesh: n.mesh, m }); for (const c of n.children || []) walk(c, m); };
    for (const r of json.scenes[0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    return out;
  }
  // enquadramento
  let frame = ex.frame as { c: number[]; r: number } | undefined;
  if (!frame) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (const { mesh, m } of worldMats(0)) for (const p of json.meshes[mesh].primitives) {
      const a = json.accessors[p.attributes.POSITION];
      for (const corner of [0, 1, 2, 3, 4, 5, 6, 7]) {
        const v = [corner & 1 ? a.max[0] : a.min[0], corner & 2 ? a.max[1] : a.min[1], corner & 4 ? a.max[2] : a.min[2]];
        const w = [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
        for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], w[k]); mx[k] = Math.max(mx[k], w[k]); }
      }
    }
    frame = { c: mn.map((v, k) => (v + mx[k]) / 2), r: Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 || 1 };
  }
  const scenic = !!ex.scenic;
  let yaw = 0.5, pitch = scenic ? 0.38 : 0.26, zoom = 1, playing = true, raf = 0, t0 = performance.now(), paused = 0;
  // giro automático (vitrine): ligado quando o modelo não tem animação própria; pausa enquanto a pessoa arrasta
  let spin = !anim && !scenic, lastTouch = 0, lastFrame = performance.now();
  const draw = () => {
    const nowT = performance.now(); const dt = Math.min(0.05, (nowT - lastFrame) / 1000); lastFrame = nowT;
    if (spin && nowT - lastTouch > 2500) yaw += dt * 0.5;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(canvas.clientWidth * dpr), h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    gl.depthMask(true); gl.clearColor(night ? 0.04 : 0.62, night ? 0.06 : 0.75, night ? 0.14 : 0.9, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    const f = frame!; const dist = f.r * (scenic ? 1.25 : 2.2) * zoom;
    const eye = [f.c[0] + Math.sin(yaw) * Math.cos(pitch) * dist, f.c[1] + Math.sin(pitch) * dist, f.c[2] + Math.cos(yaw) * Math.cos(pitch) * dist];
    gl.uniformMatrix4fv(U('VP'), false, mul(persp((scenic ? 60 : 40) * Math.PI / 180, w / h, f.r * 0.02, f.r * 20), lookAt(eye, f.c)));
    gl.uniform3fv(U('eye'), eye); gl.uniform1f(U('night'), night); gl.uniform1f(U('scenic'), scenic ? 1 : 0);
    gl.uniform3fv(U('fogc'), night ? [0.08, 0.1, 0.2] : [0.75, 0.83, 0.93]); gl.uniform2fv(U('fogr'), [dist * 0.8, dist * (night ? 2.2 : 3)]);
    const t = playing ? (performance.now() - t0) / 1000 : paused;
    const items = worldMats(t);
    for (const pass of [false, true]) {
      if (pass) { gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); } else { gl.disable(gl.BLEND); gl.depthMask(true); }
      for (const { mesh, m } of items) for (const p of meshes[mesh]) {
        if (p.blend !== pass) continue;
        gl.uniformMatrix4fv(U('M'), false, m); gl.uniform4fv(U('col'), p.col.length === 4 ? p.col : [...p.col, 1]); gl.uniform3fv(U('emi'), p.emi); gl.uniform1f(U('metal'), p.metal);
        gl.bindBuffer(gl.ARRAY_BUFFER, p.vb); gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, p.nb); gl.vertexAttribPointer(aN, 3, gl.FLOAT, false, 0, 0);
        if (aC >= 0) { if (p.cb) { gl.enableVertexAttribArray(aC); gl.bindBuffer(gl.ARRAY_BUFFER, p.cb); gl.vertexAttribPointer(aC, 3, gl.FLOAT, false, 0, 0); } else { gl.disableVertexAttribArray(aC); gl.vertexAttrib3f(aC, 1, 1, 1); } }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.ib); gl.drawElements(gl.TRIANGLES, p.count, p.type, 0);
      }
    }
    raf = requestAnimationFrame(draw);
  };
  // girar com dedo/mouse, zoom com roda ou pinça
  const pts = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  const down = (e: PointerEvent) => { lastTouch = performance.now(); canvas.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); };
  const move = (e: PointerEvent) => {
    const p = pts.get(e.pointerId); if (!p) return;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()]; const d0 = Math.hypot(a.x - b.x, a.y - b.y);
      p.x = e.clientX; p.y = e.clientY;
      const [c, dd] = [...pts.values()]; const d1 = Math.hypot(c.x - dd.x, c.y - dd.y);
      if (pinch && d0) zoom = Math.min(3, Math.max(0.3, zoom * (d0 / d1))); pinch = 1; return;
    }
    lastTouch = performance.now();
    yaw -= (e.clientX - p.x) * 0.01; pitch = Math.min(1.4, Math.max(-0.2, pitch + (e.clientY - p.y) * 0.01));
    p.x = e.clientX; p.y = e.clientY;
  };
  const up = (e: PointerEvent) => { pts.delete(e.pointerId); pinch = 0; };
  const wheel = (e: WheelEvent) => { e.preventDefault(); zoom = Math.min(3, Math.max(0.3, zoom * (1 + Math.sign(e.deltaY) * 0.1))); };
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', wheel, { passive: false });
  draw();
  return {
    info: { nodes: json.nodes.length, tris, anim: anim?.name || null, duration },
    setPlaying(p) { if (p && !playing) t0 = performance.now() - paused * 1000; if (!p && playing) paused = (performance.now() - t0) / 1000; playing = p; },
    setSpin(on: boolean) { spin = on; lastTouch = 0; },
    dispose() { cancelAnimationFrame(raf); canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move); canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('wheel', wheel); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}

/** Gera um .glb no próprio navegador (sem PC, sem cérebro) — usa os mesmos geradores do agente. */
export async function generateInBrowser(text: string, kind?: string) {
  const gen = await import('../../pc-agent/3d/generate.js') as unknown as { specFromText: (t: string, k?: string) => Record<string, unknown>; build: (s: unknown) => unknown };
  const spec = gen.specFromText(text, kind);
  const bytes = (gltf as unknown as { writeGlb: (s: unknown) => Uint8Array }).writeGlb(gen.build(spec));
  return { spec, bytes: new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) };
}
