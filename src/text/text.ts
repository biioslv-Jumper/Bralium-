// Layout e desenho de texto: fonte, peso, espaçamento, quebra automática, contorno, sombra, gradiente e caixa.
// Desenha palavra por palavra, o que permite destacar palavras (legendas da Fase 3).
import type { Ctx } from '../engine/canvas';
import type { TextStyle } from '../model/types';

export interface WordBox { text: string; index: number; x: number; y: number; w: number; line: number }
export interface TextLayout { lines: WordBox[][]; width: number; height: number; lineH: number; pad: number; innerW: number; spaceW: number }

export interface WordStyle { color?: string; scale?: number; alpha?: number; dy?: number; box?: string }

const hasNativeSpacing = typeof CanvasRenderingContext2D !== 'undefined' && 'letterSpacing' in CanvasRenderingContext2D.prototype;

export function fontString(s: TextStyle, size = s.size) {
  const fam = /\s/.test(s.font) ? `"${s.font}"` : s.font;
  const w = s.weight || (s.bold ? 700 : 400);
  return `${s.italic ? 'italic ' : ''}${w} ${size}px ${fam}, Arial, sans-serif`;
}

function setFont(ctx: Ctx, s: TextStyle, size: number, spacing: number) {
  ctx.font = fontString(s, size);
  if (hasNativeSpacing) (ctx as CanvasRenderingContext2D).letterSpacing = `${spacing}px`;
}

function measure(ctx: Ctx, text: string, spacing: number) {
  const w = ctx.measureText(text).width;
  return hasNativeSpacing ? w : w + spacing * Math.max(0, text.length - 1);
}

export function layoutText(ctx: Ctx, text: string, s: TextStyle, W: number, size = s.size, spacing = s.letterSpacing || 0): TextLayout {
  setFont(ctx, s, size, spacing);
  const maxW = (W * s.maxWidth) / 100;
  const spaceW = measure(ctx, ' ', 0) + spacing;
  const lines: WordBox[][] = [];
  let idx = 0;
  for (const para of text.split('\n')) {
    const words = para.split(/ +/).filter((w, i, a) => w || a.length === 1);
    let line: WordBox[] = [];
    let lw = 0;
    for (const w of words) {
      const ww = measure(ctx, w, spacing);
      if (line.length && lw + spaceW + ww > maxW) { lines.push(line); line = []; lw = 0; }
      line.push({ text: w, index: idx++, x: lw + (line.length ? spaceW : 0), y: 0, w: ww, line: lines.length });
      lw += (line.length > 1 ? spaceW : 0) + ww;
    }
    lines.push(line);
  }
  const lineH = size * s.lineHeight;
  let width = 0;
  for (const l of lines) { const last = l[l.length - 1]; width = Math.max(width, last ? last.x + last.w : 0); }
  const pad = s.boxColor ? size * 0.35 : 0;
  const innerW = width;
  // Posições finais (centro do bloco = 0,0).
  const top = -(lines.length * lineH) / 2 + lineH / 2;
  lines.forEach((l, li) => {
    const last = l[l.length - 1];
    const lwid = last ? last.x + last.w : 0;
    const off = s.align === 'left' ? -innerW / 2 : s.align === 'right' ? innerW / 2 - lwid : -lwid / 2;
    for (const b of l) { b.x += off; b.y = top + li * lineH; }
  });
  return { lines, width: width + pad * 2 + s.strokeWidth, height: lines.length * lineH + pad * 2, lineH, pad, innerW, spaceW };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawRun(ctx: Ctx, text: string, x: number, y: number, spacing: number, stroke: boolean) {
  if (hasNativeSpacing || !spacing) { stroke ? ctx.strokeText(text, x, y) : ctx.fillText(text, x, y); return; }
  let cx = x;
  for (const ch of text) { stroke ? ctx.strokeText(ch, cx, y) : ctx.fillText(ch, cx, y); cx += ctx.measureText(ch).width + spacing; }
}

/**
 * Desenha o texto centrado em (0,0). `chars` (0–1) controla o efeito typewriter.
 * `wordStyle` permite estilizar palavras individualmente (legendas).
 */
export function drawText(
  ctx: Ctx, text: string, s: TextStyle, W: number,
  opts: { size?: number; spacing?: number; chars?: number; wordStyle?: (i: number) => WordStyle | null; visibleWords?: number } = {},
): TextLayout {
  const size = opts.size ?? s.size;
  const spacing = opts.spacing ?? s.letterSpacing ?? 0;
  const lay = layoutText(ctx, text, s, W, size, spacing);
  if (s.boxColor) {
    ctx.fillStyle = s.boxColor;
    roundRect(ctx, -lay.width / 2, -lay.height / 2, lay.width, lay.height, size * 0.2);
    ctx.fill();
  }
  setFont(ctx, s, size, spacing);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  let fill: string | CanvasGradient = s.color;
  if (s.gradient?.enabled) {
    const a = (s.gradient.angle * Math.PI) / 180;
    const rx = (Math.cos(a) * lay.width) / 2, ry = (Math.sin(a) * lay.height) / 2;
    const g = ctx.createLinearGradient(-rx, -ry, rx, ry);
    g.addColorStop(0, s.color);
    g.addColorStop(1, s.gradient.color2);
    fill = g;
  }
  const total = lay.lines.reduce((n, l) => n + l.reduce((m, w) => m + w.text.length, 0), 0);
  let budget = opts.chars == null ? Infinity : Math.floor(total * Math.min(1, Math.max(0, opts.chars)) + 1e-6);
  const baseAlpha = ctx.globalAlpha;
  for (const line of lay.lines) {
    for (const w of line) {
      if (budget <= 0) break;
      if (opts.visibleWords != null && w.index >= opts.visibleWords) { budget = 0; break; }
      const visible = w.text.slice(0, budget);
      budget -= w.text.length;
      const ws = opts.wordStyle?.(w.index) || null;
      ctx.save();
      const sc = ws?.scale ?? 1;
      const cx = w.x + w.w / 2, cy = w.y + (ws?.dy || 0);
      if (sc !== 1) { ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy); }
      if (ws?.alpha != null) ctx.globalAlpha = baseAlpha * ws.alpha;
      if (ws?.box) {
        ctx.fillStyle = ws.box;
        roundRect(ctx, w.x - size * 0.12, cy - lay.lineH * 0.46, w.w + size * 0.24, lay.lineH * 0.92, size * 0.14);
        ctx.fill();
      }
      if (s.shadow) { ctx.shadowColor = s.shadowColor; ctx.shadowBlur = s.shadowBlur; ctx.shadowOffsetY = s.shadowBlur / 3; }
      if (s.strokeWidth > 0) {
        ctx.strokeStyle = s.strokeColor;
        ctx.lineWidth = s.strokeWidth;
        drawRun(ctx, visible, w.x, cy, spacing, true);
        ctx.shadowColor = 'transparent';
      }
      ctx.fillStyle = ws?.color || fill;
      drawRun(ctx, visible, w.x, cy, spacing, false);
      ctx.restore();
    }
  }
  ctx.shadowColor = 'transparent';
  return lay;
}
