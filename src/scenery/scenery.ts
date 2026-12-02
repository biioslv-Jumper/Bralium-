// CENÁRIOS PROCEDURAIS: quando o prompt pede um lugar ("sobre uma cidade", "na floresta"…) e não há imagem
// nem IA de imagem configurada, o Director desenha um cenário de verdade (PNG) em vez de só mudar a cor do fundo.
export type SceneryKind = 'city' | 'mountains' | 'forest' | 'ocean' | 'space' | 'desert';

export const SCENERY_WORDS: [RegExp, SceneryKind, string][] = [
  [/cidade|metropole|predios|arranha.?ceu|urban|centro da cidade|cyberpunk/, 'city', 'Cidade'],
  [/montanha|serra|pico|vale\b|cordilheira/, 'mountains', 'Montanhas'],
  [/floresta|selva|mata\b|bosque|arvores/, 'forest', 'Floresta'],
  [/oceano|\bmar\b|praia|ondas|ilha/, 'ocean', 'Oceano'],
  [/espaco|galaxia|universo|planeta|estrelas/, 'space', 'Espaço'],
  [/deserto|dunas|areia/, 'desert', 'Deserto'],
];

export function sceneryIn(text: string): { kind: SceneryKind; label: string } | null {
  for (const [re, kind, label] of SCENERY_WORDS) if (re.test(text)) return { kind, label };
  return null;
}

/** Gerador pseudoaleatório determinístico (mesmo cenário sempre igual para a mesma semente). */
function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}

function sky(ctx: CanvasRenderingContext2D, W: number, H: number, stops: [number, string][]) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

function stars(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number, n: number, maxY: number) {
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = 0.3 + r() * 0.7;
    ctx.fillStyle = '#fff';
    const s = r() < 0.08 ? 2.4 : 1.2;
    ctx.fillRect(r() * W, r() * H * maxY, s, s);
  }
  ctx.globalAlpha = 1;
}

function glow(ctx: CanvasRenderingContext2D, x: number, y: number, rad: number, color: string) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
}

function ridge(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number, base: number, amp: number, color: string, rough = 0.5) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, H);
  let y = base;
  for (let x = 0; x <= W + 20; x += 20) {
    y += (r() - 0.5) * amp * rough;
    y = Math.max(base - amp, Math.min(base + amp * 0.3, y));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
}

function city(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  // Céu de crepúsculo + lua, com brilho laranja no horizonte (combina com fogo e fumaça).
  sky(ctx, W, H, [[0, '#070b1f'], [0.45, '#1b1a45'], [0.68, '#5a2a4a'], [0.8, '#c4543a'], [1, '#2a0f12']]);
  stars(ctx, W, H, r, Math.round(W * 0.25), 0.45);
  glow(ctx, W * 0.84, H * 0.08, W * 0.16, 'rgba(255,240,210,0.35)');
  ctx.fillStyle = '#fff4dc'; ctx.beginPath(); ctx.arc(W * 0.84, H * 0.08, W * 0.045, 0, Math.PI * 2); ctx.fill();
  // Três camadas de prédios (fundo → frente), cada uma mais escura e mais alta, com janelas acesas.
  const layers = [
    { base: 0.66, hMin: 0.06, hMax: 0.2, color: '#2b2340', win: 0.12 },
    { base: 0.76, hMin: 0.1, hMax: 0.3, color: '#1a1529', win: 0.22 },
    { base: 0.9, hMin: 0.12, hMax: 0.38, color: '#0c0a14', win: 0.3 },
  ];
  for (const L of layers) {
    let x = -20;
    while (x < W) {
      const bw = W * (0.06 + r() * 0.1);
      const bh = H * (L.hMin + r() * (L.hMax - L.hMin));
      const top = H * L.base - bh;
      ctx.fillStyle = L.color; ctx.fillRect(x, top, bw, H - top);
      if (r() < 0.25) ctx.fillRect(x + bw * 0.45, top - H * 0.03, bw * 0.08, H * 0.03); // antena
      const ws = Math.max(4, W * 0.011), gap = ws * 1.9;
      for (let wy = top + gap; wy < H * L.base + H * 0.1; wy += gap) {
        for (let wx = x + gap * 0.6; wx < x + bw - ws; wx += gap) {
          if (r() < L.win) { ctx.fillStyle = r() < 0.8 ? '#ffd27a' : '#9fd8ff'; ctx.globalAlpha = 0.55 + r() * 0.45; ctx.fillRect(wx, wy, ws, ws * 1.3); }
        }
      }
      ctx.globalAlpha = 1;
      x += bw + W * 0.004;
    }
  }
  // Névoa quente na base da cidade
  const g = ctx.createLinearGradient(0, H * 0.75, 0, H);
  g.addColorStop(0, 'rgba(255,110,40,0)'); g.addColorStop(1, 'rgba(255,90,30,0.35)');
  ctx.fillStyle = g; ctx.fillRect(0, H * 0.75, W, H * 0.25);
}

function mountains(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  sky(ctx, W, H, [[0, '#2c5d9c'], [0.55, '#9cc3e8'], [0.75, '#f4c48e'], [1, '#f4c48e']]);
  glow(ctx, W * 0.3, H * 0.5, W * 0.4, 'rgba(255,220,160,0.5)');
  ridge(ctx, W, H, r, H * 0.5, H * 0.14, '#7d8fb3', 0.9);
  ridge(ctx, W, H, r, H * 0.62, H * 0.12, '#4f5f86', 0.8);
  ridge(ctx, W, H, r, H * 0.74, H * 0.1, '#2c3656', 0.7);
  ridge(ctx, W, H, r, H * 0.86, H * 0.06, '#151b2e', 0.5);
}

function forest(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  sky(ctx, W, H, [[0, '#13324a'], [0.5, '#4f7f74'], [1, '#0b1a12']]);
  glow(ctx, W * 0.6, H * 0.35, W * 0.5, 'rgba(220,255,200,0.25)');
  const rows = [{ y: 0.55, s: 0.6, c: '#24493c' }, { y: 0.68, s: 0.8, c: '#163428' }, { y: 0.82, s: 1, c: '#0a1d15' }, { y: 0.96, s: 1.3, c: '#04100a' }];
  for (const row of rows) {
    ctx.fillStyle = row.c;
    ctx.fillRect(0, H * row.y, W, H);
    for (let x = -40; x < W + 40; x += W * 0.05 * row.s * (0.6 + r() * 0.8)) {
      const th = H * 0.16 * row.s * (0.7 + r() * 0.6), tw = th * 0.38;
      const by = H * row.y + 4;
      ctx.beginPath(); ctx.moveTo(x, by - th); ctx.lineTo(x - tw / 2, by); ctx.lineTo(x + tw / 2, by); ctx.closePath(); ctx.fill();
    }
  }
}

function ocean(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  sky(ctx, W, H, [[0, '#4a8fd6'], [0.5, '#bfe0f7'], [0.52, '#1b6fa8'], [1, '#062a48']]);
  glow(ctx, W * 0.5, H * 0.46, W * 0.25, 'rgba(255,255,230,0.6)');
  ctx.fillStyle = '#fffbe6'; ctx.beginPath(); ctx.arc(W * 0.5, H * 0.46, W * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b6fa8'; ctx.fillRect(0, H * 0.5, W, H * 0.5);
  for (let i = 0; i < 160; i++) {
    const y = H * (0.52 + Math.pow(r(), 1.6) * 0.48), w = W * (0.02 + r() * 0.08) * (y / H);
    ctx.globalAlpha = 0.15 + r() * 0.35; ctx.fillStyle = '#d9f1ff';
    ctx.fillRect(r() * W, y, w, Math.max(1.5, H * 0.002 * (y / H) * 2));
  }
  ctx.globalAlpha = 1;
}

function space(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  sky(ctx, W, H, [[0, '#02010a'], [1, '#0b0620']]);
  glow(ctx, W * 0.3, H * 0.35, W * 0.6, 'rgba(120,60,200,0.35)');
  glow(ctx, W * 0.75, H * 0.65, W * 0.5, 'rgba(40,120,220,0.3)');
  stars(ctx, W, H, r, Math.round(W * 0.8), 1);
  const px = W * 0.72, py = H * 0.78, pr = W * 0.32;
  const g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
  g.addColorStop(0, '#e9a36b'); g.addColorStop(0.7, '#8a3d2a'); g.addColorStop(1, '#2a0f10');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, pr, 0, Math.PI * 2); ctx.fill();
}

function desert(ctx: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  sky(ctx, W, H, [[0, '#f08a3c'], [0.5, '#ffd08a'], [1, '#ffd08a']]);
  glow(ctx, W * 0.5, H * 0.45, W * 0.3, 'rgba(255,250,220,0.8)');
  ridge(ctx, W, H, r, H * 0.6, H * 0.05, '#d99a52', 0.3);
  ridge(ctx, W, H, r, H * 0.72, H * 0.06, '#c27c3a', 0.3);
  ridge(ctx, W, H, r, H * 0.86, H * 0.05, '#8f5424', 0.3);
}

const PAINTERS: Record<SceneryKind, (c: CanvasRenderingContext2D, W: number, H: number, r: () => number) => void> = { city, mountains, forest, ocean, space, desert };

/** Desenha o cenário e devolve um PNG (bytes) pronto para importar como asset. Gera 15% maior que o quadro (sobra para movimentos de câmera). */
export async function renderSceneryPng(kind: SceneryKind, W: number, H: number, seed = 7): Promise<ArrayBuffer> {
  const w = Math.round(W * 1.15), h = Math.round(H * 1.15);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  PAINTERS[kind](c.getContext('2d')!, w, h, rng(seed));
  const blob: Blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Falha ao gerar o cenário'))), 'image/png'));
  return blob.arrayBuffer();
}
