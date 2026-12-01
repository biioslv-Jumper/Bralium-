// Aplicação dos efeitos no canvas. Filtros nativos (blur, brilho, contraste, saturação, sombra) usam ctx.filter,
// que o Chromium acelera na GPU. Glow, RGB split, glitch, vinheta e ruído trabalham sobre uma camada.
import { AnyCanvas, Ctx, ctx2d, LayerPool, makeCanvas } from '../engine/canvas';
import { smoothNoise } from '../camera/camera';
import { effectDef } from './registry';
import type { Effect } from '../model/types';

export type ParamResolver = (fx: Effect, key: string) => number;

export function activeEffects(effects: Effect[] | undefined) { return (effects || []).filter((e) => e.enabled && effectDef(e.type)); }

export function needsLayer(effects: Effect[]) {
  return effects.some((e) => { const d = effectDef(e.type)!; return d.pipeline === 'layer' || d.pipeline === 'post' || !!d.custom?.tint; });
}

/** Monta a string de ctx.filter. `k` = pixels do canvas por pixel do projeto. */
export function filterString(effects: Effect[], val: ParamResolver, k: number, extraBlur = 0): string {
  const parts: string[] = [];
  let blur = extraBlur;
  for (const fx of effects) {
    const def = effectDef(fx.type);
    if (def?.custom) {
      // Efeito de plugin: substitui {parâmetro} pelos valores (animáveis) e monta as funções de filtro.
      for (const f of def.custom.filters) {
        const v = f.value.replace(/\{([a-zA-Z0-9]+)\}/g, (_, k) => String(Math.round(val(fx, k) * 1000) / 1000));
        parts.push(`${f.fn}(${f.fn === 'blur' ? (parseFloat(v) || 0) * k + 'px' : v})`);
      }
      continue;
    }
    switch (fx.type) {
      case 'blur': blur += val(fx, 'amount'); break;
      case 'brightness': parts.push(`brightness(${val(fx, 'amount')}%)`); break;
      case 'contrast': parts.push(`contrast(${val(fx, 'amount')}%)`); break;
      case 'saturation': parts.push(`saturate(${val(fx, 'amount')}%)`); break;
      case 'shadow': {
        const c = String(fx.params.color || '#000000');
        const a = Math.max(0, Math.min(1, val(fx, 'opacity') / 100));
        const r = parseInt(c.slice(1, 3), 16) || 0, g = parseInt(c.slice(3, 5), 16) || 0, b = parseInt(c.slice(5, 7), 16) || 0;
        parts.push(`drop-shadow(${val(fx, 'x') * k}px ${val(fx, 'y') * k}px ${val(fx, 'blur') * k}px rgba(${r},${g},${b},${a}))`);
        break;
      }
    }
  }
  if (blur > 0.01) parts.unshift(`blur(${blur * k}px)`);
  return parts.length ? parts.join(' ') : 'none';
}

/** Deslocamento do efeito Tremor (por clipe). */
export function shakeOffset(effects: Effect[], val: ParamResolver, t: number) {
  let x = 0, y = 0;
  for (const fx of effects) {
    if (fx.type !== 'shake') continue;
    const a = val(fx, 'amount'), f = val(fx, 'speed');
    x += smoothNoise(t * f, 2.1) * a;
    y += smoothNoise(t * f, 5.7) * a;
  }
  return { x, y };
}

function rand(n: number) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

/** Separa os canais RGB de `src` e recompõe com deslocamento, em `dst` (limpo). */
function rgbSplit(pool: LayerPool, src: AnyCanvas, dst: Ctx, dx: number, dy: number) {
  const w = src.width, h = src.height;
  const colors = ['#ff0000', '#00ff00', '#0000ff'];
  const offs = [[-dx, -dy], [0, 0], [dx, dy]];
  dst.save();
  dst.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 3; i++) {
    const ch = pool.acquire(w, h);
    const c = ctx2d(ch);
    c.drawImage(src, 0, 0);
    c.globalCompositeOperation = 'multiply';
    c.fillStyle = colors[i];
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-in';
    c.drawImage(src, 0, 0);
    dst.globalCompositeOperation = 'lighter';
    dst.drawImage(ch, offs[i][0], offs[i][1]);
    pool.release(ch);
  }
  dst.restore();
}

const noiseTiles: AnyCanvas[] = [];
function noiseTile(i: number) {
  if (!noiseTiles[i]) {
    const c = makeCanvas(256, 256);
    const x = ctx2d(c);
    const img = x.createImageData(256, 256);
    let s = (i + 1) * 9301;
    for (let p = 0; p < img.data.length; p += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const v = (s >> 16) & 255;
      img.data[p] = img.data[p + 1] = img.data[p + 2] = v;
      img.data[p + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    noiseTiles[i] = c;
  }
  return noiseTiles[i];
}

/**
 * Aplica os efeitos de camada sobre `layer` (conteúdo já desenhado) e devolve o canvas final.
 * `clipOnly`: vinheta/ruído só afetam os pixels do próprio conteúdo (efeito de clipe).
 */
export function applyLayerEffects(pool: LayerPool, layer: AnyCanvas, effects: Effect[], val: ParamResolver, t: number, k: number, clipOnly: boolean, frameIndex: number): AnyCanvas {
  let cur = layer;
  const w = layer.width, h = layer.height;
  for (const fx of effects) {
    const def = effectDef(fx.type)!;
    const pipe = def.pipeline;
    if (def.custom?.tint) {
      // Camada de cor do plugin (ex.: duotone): mistura a cor e mantém o contorno do conteúdo.
      const tint = def.custom.tint;
      const out = pool.acquire(w, h);
      const o = ctx2d(out);
      o.drawImage(cur, 0, 0);
      o.globalCompositeOperation = tint.blend as GlobalCompositeOperation;
      o.globalAlpha = tint.amountParam ? Math.max(0, Math.min(1, val(fx, tint.amountParam) / 100)) : 1;
      o.fillStyle = tint.colorParam ? String(fx.params[tint.colorParam] || tint.color) : tint.color;
      o.fillRect(0, 0, w, h);
      o.globalAlpha = 1;
      o.globalCompositeOperation = 'destination-in';
      o.drawImage(cur, 0, 0);
      o.globalCompositeOperation = 'source-over';
      if (cur !== layer) pool.release(cur);
      cur = out;
      continue;
    }
    if (pipe === 'filter') continue;
    if (fx.type === 'glow') {
      const out = pool.acquire(w, h);
      const o = ctx2d(out);
      const color = String(fx.params.color || '#ffffff').toLowerCase();
      let glowSrc: AnyCanvas = cur;
      let tinted: AnyCanvas | null = null;
      if (color !== '#ffffff') {
        tinted = pool.acquire(w, h);
        const tc = ctx2d(tinted);
        tc.drawImage(cur, 0, 0);
        tc.globalCompositeOperation = 'source-in';
        tc.fillStyle = color;
        tc.fillRect(0, 0, w, h);
        glowSrc = tinted;
      }
      o.drawImage(cur, 0, 0);
      o.globalCompositeOperation = 'lighter';
      o.filter = `blur(${Math.max(0, val(fx, 'radius')) * k}px)`;
      const inten = Math.max(0, val(fx, 'intensity')) / 100;
      for (let a = inten; a > 0; a -= 1) { o.globalAlpha = Math.min(1, a); o.drawImage(glowSrc, 0, 0); }
      o.filter = 'none'; o.globalAlpha = 1; o.globalCompositeOperation = 'source-over';
      if (tinted) pool.release(tinted);
      if (cur !== layer) pool.release(cur);
      cur = out;
    } else if (fx.type === 'rgbSplit') {
      const out = pool.acquire(w, h);
      const amt = val(fx, 'amount') * k, ang = (val(fx, 'angle') * Math.PI) / 180;
      rgbSplit(pool, cur, ctx2d(out), Math.cos(ang) * amt, Math.sin(ang) * amt);
      if (cur !== layer) pool.release(cur);
      cur = out;
    } else if (fx.type === 'glitch') {
      const inten = Math.max(0, Math.min(100, val(fx, 'intensity'))) / 100;
      const step = Math.floor(t * Math.max(1, val(fx, 'speed')));
      const active = rand(step * 3.1) < 0.35 + inten * 0.6;
      if (!active || inten <= 0) continue;
      const sliced = pool.acquire(w, h);
      const s = ctx2d(sliced);
      s.drawImage(cur, 0, 0);
      const n = 3 + Math.floor(inten * 9);
      for (let i = 0; i < n; i++) {
        const y = rand(step * 13 + i) * h;
        const sh = Math.max(2, rand(step * 7 + i * 3) * h * 0.08 * (0.5 + inten));
        const off = (rand(step * 5 + i * 11) - 0.5) * w * 0.12 * inten;
        s.clearRect(0, y, w, sh);
        s.drawImage(cur, 0, y, w, sh, off, y, w, sh);
      }
      const out = pool.acquire(w, h);
      const amt = (4 + rand(step * 17) * 18) * inten * k * 2;
      rgbSplit(pool, sliced, ctx2d(out), amt, 0);
      pool.release(sliced);
      if (cur !== layer) pool.release(cur);
      cur = out;
    } else if (fx.type === 'vignette' || fx.type === 'noise') {
      if (cur === layer) { const copy = pool.acquire(w, h); ctx2d(copy).drawImage(layer, 0, 0); cur = copy; }
      postEffect(ctx2d(cur), fx, val, w, h, clipOnly, frameIndex);
    }
  }
  return cur;
}

/** Vinheta e ruído sobre a área (w,h) do contexto. */
export function postEffect(c: Ctx, fx: Effect, val: ParamResolver, w: number, h: number, clipOnly: boolean, frameIndex: number) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.globalCompositeOperation = clipOnly ? 'source-atop' : 'source-over';
  if (fx.type === 'vignette') {
    const inten = Math.max(0, Math.min(100, val(fx, 'intensity'))) / 100;
    const size = Math.max(0.1, Math.min(1, val(fx, 'size') / 100));
    const r = Math.hypot(w, h) / 2;
    const g = c.createRadialGradient(w / 2, h / 2, r * size * 0.6, w / 2, h / 2, r);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, `rgba(0,0,0,${inten})`);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  } else if (fx.type === 'noise') {
    const amt = Math.max(0, Math.min(100, val(fx, 'amount'))) / 100;
    const tile = noiseTile(frameIndex % 6);
    const pat = c.createPattern(tile as CanvasImageSource, 'repeat');
    if (pat) {
      c.globalAlpha = amt * 0.5;
      c.globalCompositeOperation = clipOnly ? 'source-atop' : 'overlay';
      c.fillStyle = pat;
      c.fillRect(0, 0, w, h);
    }
  }
  c.restore();
}
