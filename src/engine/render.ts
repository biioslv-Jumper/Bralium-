// Motor de renderização: o MESMO código desenha a prévia e os quadros da exportação.
import { backOut, bounceOut, ease } from '../model/easing';
import { sceneAt, valueAt } from '../model/project';
import type { AnimPreset, Clip, Project, TextClip } from '../model/types';

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type ImageSource = CanvasImageSource & { width: number; height: number };
export type ImageGetter = (assetId: string) => ImageSource | null;

export interface DrawnItem {
  clipId: string;
  /** Centro em pixels do quadro (origem no canto superior esquerdo). */
  cx: number;
  cy: number;
  /** Tamanho final (já escalado), sem rotação. */
  w: number;
  h: number;
  rotation: number;
}

export interface ResolvedState {
  x: number; y: number; scale: number; rotation: number; opacity: number;
  /** Fração de caracteres visíveis (typewriter). */
  chars: number;
}

function animEffect(preset: AnimPreset, p: number, W: number, H: number, st: ResolvedState) {
  if (preset === 'none' || p >= 1) return;
  const e = ease('easeOut', p);
  switch (preset) {
    case 'fade': st.opacity *= p; break;
    case 'slideUp': st.y += (1 - e) * H * 0.12; st.opacity *= p; break;
    case 'slideDown': st.y -= (1 - e) * H * 0.12; st.opacity *= p; break;
    case 'slideLeft': st.x += (1 - e) * W * 0.4; st.opacity *= p; break;
    case 'slideRight': st.x -= (1 - e) * W * 0.4; st.opacity *= p; break;
    case 'zoom': st.scale *= 0.4 + 0.6 * e; st.opacity *= p; break;
    case 'pop': st.scale *= Math.max(0, backOut(p)); st.opacity *= Math.min(1, p * 3); break;
    case 'bounce': st.y -= (1 - bounceOut(p)) * H * 0.25; st.opacity *= Math.min(1, p * 4); break;
    case 'typewriter': st.chars *= p; break;
  }
}

/** Estado final de um clipe em seu tempo local (keyframes + animações de entrada/saída). */
export function resolveClip(clip: Clip, lt: number, W: number, H: number): ResolvedState {
  const st: ResolvedState = {
    x: valueAt(clip, 'x', lt),
    y: valueAt(clip, 'y', lt),
    scale: valueAt(clip, 'scale', lt) / 100,
    rotation: valueAt(clip, 'rotation', lt),
    opacity: Math.min(1, Math.max(0, valueAt(clip, 'opacity', lt) / 100)),
    chars: 1,
  };
  const a = clip.anim;
  if (a.in !== 'none' && a.inDuration > 0) animEffect(a.in, lt / a.inDuration, W, H, st);
  if (a.out !== 'none' && a.outDuration > 0) {
    // Typewriter na saída "apaga" o texto.
    animEffect(a.out, (clip.duration - lt) / a.outDuration, W, H, st);
  }
  return st;
}

// ---------- Texto ----------

function fontString(c: TextClip) {
  const s = c.style;
  const fam = /\s/.test(s.font) ? `"${s.font}"` : s.font;
  return `${s.italic ? 'italic ' : ''}${s.bold ? '700 ' : '400 '}${s.size}px ${fam}, Inter, Arial, sans-serif`;
}

export function layoutText(ctx: Ctx, c: TextClip, W: number): { lines: string[]; width: number; height: number; lineH: number } {
  ctx.font = fontString(c);
  const maxW = (W * c.style.maxWidth) / 100;
  const lines: string[] = [];
  for (const para of c.text.split('\n')) {
    const words = para.split(/ +/);
    let line = '';
    for (const w of words) {
      const test = line ? line + ' ' + w : w;
      if (line && ctx.measureText(test).width > maxW) { lines.push(line); line = w; }
      else line = test;
    }
    lines.push(line);
  }
  const lineH = c.style.size * c.style.lineHeight;
  let width = 0;
  for (const l of lines) width = Math.max(width, ctx.measureText(l).width);
  const pad = c.style.boxColor ? c.style.size * 0.35 : 0;
  return { lines, width: width + pad * 2 + c.style.strokeWidth, height: lines.length * lineH + pad * 2, lineH };
}

function drawText(ctx: Ctx, c: TextClip, st: ResolvedState, W: number) {
  const s = c.style;
  const lay = layoutText(ctx, c, W);
  const totalChars = lay.lines.reduce((a, l) => a + l.length, 0);
  let budget = Math.floor(totalChars * Math.min(1, Math.max(0, st.chars)) + 1e-6);
  const pad = s.boxColor ? s.size * 0.35 : 0;
  const innerW = lay.width - pad * 2;
  if (s.boxColor) {
    ctx.fillStyle = s.boxColor;
    roundRect(ctx, -lay.width / 2, -lay.height / 2, lay.width, lay.height, s.size * 0.2);
    ctx.fill();
  }
  ctx.font = fontString(c);
  ctx.textAlign = s.align;
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  const xAnchor = s.align === 'left' ? -innerW / 2 : s.align === 'right' ? innerW / 2 : 0;
  const top = -lay.height / 2 + pad + lay.lineH / 2;
  lay.lines.forEach((line, i) => {
    if (budget <= 0) return;
    const visible = line.slice(0, budget);
    budget -= line.length;
    const y = top + i * lay.lineH;
    if (s.shadow) { ctx.shadowColor = s.shadowColor; ctx.shadowBlur = s.shadowBlur; ctx.shadowOffsetY = s.shadowBlur / 3; }
    if (s.strokeWidth > 0) {
      ctx.strokeStyle = s.strokeColor;
      ctx.lineWidth = s.strokeWidth;
      ctx.strokeText(visible, xAnchor, y);
      ctx.shadowColor = 'transparent';
    }
    ctx.fillStyle = s.color;
    ctx.fillText(visible, xAnchor, y);
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
  });
  return lay;
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------- Quadro ----------

export interface RenderOptions {
  /** Fator entre o tamanho do canvas e o tamanho do projeto (prévia em baixa resolução usa < 1). */
  pixelScale: number;
  getImage: ImageGetter;
  /** Desenha um placeholder para imagens ainda não carregadas (prévia). */
  placeholders?: boolean;
}

export function renderFrame(ctx: Ctx, project: Project, t: number, opt: RenderOptions): DrawnItem[] {
  const { width: W, height: H } = project.settings;
  const k = opt.pixelScale;
  ctx.save();
  ctx.setTransform(k, 0, 0, k, 0, 0);
  const { scene, start } = sceneAt(project, t);
  ctx.fillStyle = scene.background || '#000';
  ctx.fillRect(0, 0, W, H);
  const lt0 = t - start;
  const drawn: DrawnItem[] = [];
  // Faixas: a primeira da lista é a camada da frente, então desenhamos de trás para frente.
  for (let ti = project.tracks.length - 1; ti >= 0; ti--) {
    const track = project.tracks[ti];
    if (track.hidden) continue;
    for (const clip of scene.clips) {
      if (clip.trackId !== track.id) continue;
      if (lt0 < clip.start - 1e-9 || lt0 >= clip.start + clip.duration - 1e-9) continue;
      const lt = lt0 - clip.start;
      const st = resolveClip(clip, lt, W, H);
      if (st.opacity <= 0.001 || st.scale <= 0) continue;
      ctx.save();
      ctx.translate(W / 2 + st.x, H / 2 + st.y);
      ctx.rotate((st.rotation * Math.PI) / 180);
      ctx.scale(st.scale, st.scale);
      ctx.globalAlpha = st.opacity;
      let w = 0, h = 0;
      if (clip.type === 'image') {
        const img = opt.getImage(clip.assetId);
        const asset = project.assets.find((a) => a.id === clip.assetId);
        const iw = img?.width || asset?.width || 400;
        const ih = img?.height || asset?.height || 400;
        const fit = clip.fit === 'cover' ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih);
        w = iw * fit; h = ih * fit;
        if (img) ctx.drawImage(img, -w / 2, -h / 2, w, h);
        else if (opt.placeholders) {
          ctx.fillStyle = '#1d2230';
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }
      } else {
        const lay = drawText(ctx, clip, st, W);
        w = lay.width; h = lay.height;
      }
      ctx.restore();
      drawn.push({ clipId: clip.id, cx: W / 2 + st.x, cy: H / 2 + st.y, w: w * st.scale, h: h * st.scale, rotation: st.rotation });
    }
  }
  ctx.restore();
  return drawn;
}

/** Teste de clique: retorna o clipe mais à frente sob o ponto (coordenadas do quadro). */
export function hitTest(items: DrawnItem[], px: number, py: number): string | null {
  // "drawn" está do fundo para a frente; percorremos ao contrário.
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    const a = (-it.rotation * Math.PI) / 180;
    const dx = px - it.cx, dy = py - it.cy;
    const lx = dx * Math.cos(a) - dy * Math.sin(a);
    const ly = dx * Math.sin(a) + dy * Math.cos(a);
    if (Math.abs(lx) <= it.w / 2 && Math.abs(ly) <= it.h / 2) return it.clipId;
  }
  return null;
}
