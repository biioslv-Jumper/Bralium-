// Sistema de partículas determinístico: a posição de cada partícula é calculada a partir do tempo,
// então a prévia, o "seek" na timeline e a exportação mostram exatamente o mesmo resultado.
import { Ctx, hexToRgb, makeCanvas, ctx2d, AnyCanvas } from '../engine/canvas';
import type { ParticleClip, ParticleParams, ParticlePreset } from '../model/types';

export const PARTICLE_PRESETS: { id: ParticlePreset; label: string }[] = [
  { id: 'smoke', label: 'Fumaça' }, { id: 'fire', label: 'Fogo' }, { id: 'rain', label: 'Chuva' }, { id: 'snow', label: 'Neve' },
  { id: 'dust', label: 'Poeira' }, { id: 'sparks', label: 'Faíscas' }, { id: 'stars', label: 'Estrelas' }, { id: 'magic', label: 'Mágicas' },
];

export function presetParams(preset: ParticlePreset, W: number, H: number): ParticleParams {
  const base: ParticleParams = {
    count: 100, speed: 100, size: 10, life: 3, direction: -90, spread: 30, gravity: 0, wind: 0,
    color1: '#ffffff', color2: '#ffffff', emitterW: 300, emitterH: 40, shape: 'soft', additive: false, grow: 0, turbulence: 0, seed: 1,
  };
  const P: Record<ParticlePreset, Partial<ParticleParams>> = {
    smoke: { count: 60, speed: 90, size: 140, life: 4.5, direction: -90, spread: 30, gravity: -12, wind: 25, color1: '#a7adb8', color2: '#2f343d', emitterW: 320, emitterH: 50, grow: 1.6, turbulence: 50 },
    fire: { count: 240, speed: 300, size: 46, life: 1.0, direction: -90, spread: 22, gravity: -160, color1: '#ffb13b', color2: '#c81e00', emitterW: 220, emitterH: 30, additive: true, grow: -0.75, turbulence: 30 },
    rain: { count: 420, speed: 1900, size: 3, life: 1.2, direction: 100, spread: 2, color1: '#b5cdff', color2: '#7d97d6', emitterW: W * 1.4, emitterH: H * 1.2, shape: 'line' },
    snow: { count: 240, speed: 90, size: 10, life: 12, direction: 90, spread: 24, wind: 25, color1: '#ffffff', color2: '#dde8ff', emitterW: W * 1.3, emitterH: H * 1.2, turbulence: 45 },
    dust: { count: 170, speed: 14, size: 5, life: 7, direction: 0, spread: 360, color1: '#f1e2b8', color2: '#bfa877', emitterW: W, emitterH: H, additive: true, turbulence: 25 },
    sparks: { count: 130, speed: 720, size: 3, life: 0.9, direction: -90, spread: 70, gravity: 950, color1: '#fff6c2', color2: '#ff7a00', emitterW: 60, emitterH: 20, shape: 'line', additive: true },
    stars: { count: 120, speed: 2, size: 6, life: 5, direction: 0, spread: 360, color1: '#ffffff', color2: '#bcd4ff', emitterW: W, emitterH: H, shape: 'star', additive: true },
    magic: { count: 160, speed: 130, size: 12, life: 2.6, direction: -90, spread: 360, gravity: -70, color1: '#d07bff', color2: '#2ee6d6', emitterW: 260, emitterH: 260, additive: true, grow: -0.8, turbulence: 90 },
  };
  return { ...base, ...P[preset], seed: Math.floor(Math.random() * 1000) };
}

function hash(n: number, k: number, seed: number) {
  let h = (n * 374761393 + k * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// Sprites suaves (gradiente radial) por cor, em cache.
const sprites = new Map<string, AnyCanvas>();
function softSprite(r: number, g: number, b: number): AnyCanvas {
  const key = `${r >> 3},${g >> 3},${b >> 3}`;
  let s = sprites.get(key);
  if (s) return s;
  s = makeCanvas(64, 64);
  const x = ctx2d(s);
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${r},${g},${b},1)`);
  gr.addColorStop(0.4, `rgba(${r},${g},${b},0.55)`);
  gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, 64, 64);
  if (sprites.size > 400) sprites.clear();
  sprites.set(key, s);
  return s;
}

export interface ParticleSample { x: number; y: number; size: number; alpha: number; t: number; vx: number; vy: number; r: number }

/** Calcula as partículas vivas no tempo local `t` (s). */
export function sampleParticles(p: ParticleParams, t: number, preset?: ParticlePreset): ParticleSample[] {
  const life = Math.max(0.05, p.life);
  const count = Math.max(0, Math.min(5000, Math.round(p.count)));
  if (!count) return [];
  const rate = count / life;
  const out: ParticleSample[] = [];
  const nMin = Math.max(0, Math.floor(t * rate));
  const nMax = Math.floor((t + life) * rate);
  const g = p.gravity;
  for (let n = nMin; n <= nMax; n++) {
    const birth = n / rate - life;
    const L = life * (0.6 + 0.4 * hash(n, 1, p.seed));
    const a = t - birth;
    if (a < 0 || a > L) continue;
    const u = a / L;
    const ang = ((p.direction + (hash(n, 2, p.seed) - 0.5) * p.spread) * Math.PI) / 180;
    const v = p.speed * (0.6 + 0.8 * hash(n, 3, p.seed));
    const vx = Math.cos(ang) * v + p.wind;
    const vy = Math.sin(ang) * v + g * a;
    let x = (hash(n, 4, p.seed) - 0.5) * p.emitterW + Math.cos(ang) * v * a + p.wind * a;
    let y = (hash(n, 5, p.seed) - 0.5) * p.emitterH + Math.sin(ang) * v * a + 0.5 * g * a * a;
    if (p.turbulence) {
      const ph = hash(n, 6, p.seed) * 6.283;
      x += Math.sin(a * 1.7 + ph) * p.turbulence * Math.min(1, u * 2);
      y += Math.cos(a * 1.3 + ph * 1.3) * p.turbulence * 0.6 * Math.min(1, u * 2);
    }
    const size = Math.max(0, p.size * (0.5 + hash(n, 7, p.seed)) * (1 + p.grow * u));
    let alpha = Math.min(1, u / 0.12) * Math.min(1, (1 - u) / 0.3);
    if (preset === 'stars') alpha *= 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4 + hash(n, 8, p.seed) * 40));
    out.push({ x, y, size, alpha, t: u, vx, vy, r: hash(n, 9, p.seed) });
  }
  return out;
}

export function drawParticles(ctx: Ctx, clip: ParticleClip, t: number) {
  const p = clip.params;
  const parts = sampleParticles(p, t, clip.preset);
  const c1 = hexToRgb(p.color1), c2 = hexToRgb(p.color2);
  const prevOp = ctx.globalCompositeOperation;
  const baseAlpha = ctx.globalAlpha;
  if (p.additive) ctx.globalCompositeOperation = 'lighter';
  for (const q of parts) {
    const k = q.t;
    const r = Math.round(c1[0] + (c2[0] - c1[0]) * k), g = Math.round(c1[1] + (c2[1] - c1[1]) * k), b = Math.round(c1[2] + (c2[2] - c1[2]) * k);
    ctx.globalAlpha = baseAlpha * q.alpha;
    const s = q.size;
    switch (p.shape) {
      case 'soft': ctx.drawImage(softSprite(r, g, b), q.x - s, q.y - s, s * 2, s * 2); break;
      case 'circle': ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.beginPath(); ctx.arc(q.x, q.y, s / 2, 0, Math.PI * 2); ctx.fill(); break;
      case 'square': ctx.fillStyle = `rgb(${r},${g},${b})`; ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s); break;
      case 'line': {
        const sp = Math.hypot(q.vx, q.vy) || 1;
        const len = Math.min(220, sp * 0.03);
        ctx.strokeStyle = `rgb(${r},${g},${b})`;
        ctx.lineWidth = Math.max(1, s * 0.6);
        ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(q.x - (q.vx / sp) * len, q.y - (q.vy / sp) * len); ctx.stroke();
        break;
      }
      case 'star': {
        ctx.fillStyle = `rgb(${r},${g},${b})`;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const rad = i % 2 ? s * 0.25 : s;
          const a = (i * Math.PI) / 4;
          ctx.lineTo(q.x + Math.cos(a) * rad, q.y + Math.sin(a) * rad);
        }
        ctx.closePath(); ctx.fill();
        break;
      }
    }
  }
  ctx.globalAlpha = baseAlpha;
  ctx.globalCompositeOperation = prevOp;
  return { w: p.emitterW, h: p.emitterH };
}
