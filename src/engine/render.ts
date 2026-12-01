// Motor de renderização: o MESMO código desenha a prévia e os quadros da exportação.
// Ordem: transição → cena (fundo → câmera → camadas de trás para frente → efeitos de clipe) → efeitos da cena.
import { valueAt } from '../animation/props';
import { applyCamera, CameraState, resolveCamera, smoothNoise } from '../camera/camera';
import { activeEffects, applyLayerEffects, filterString, needsLayer, ParamResolver, postEffect, shakeOffset } from '../effects/apply';
import { effectDef } from '../effects/registry';
import { backOut, bounceOut, ease } from '../model/easing';
import { cameraOf, sceneAt } from '../model/project';
import type { AnimPreset, Clip, Project, Scene, Track, VisualClip } from '../model/types';
import { drawParticles } from '../particles/particles';
import { drawText } from '../text/text';
import { AnyCanvas, Ctx, ctx2d, LayerPool } from './canvas';
import { drawCaption } from './captions';
import { compositeTransition } from './transitions';

export type ImageSource = CanvasImageSource & { width: number; height: number };
export type ImageGetter = (assetId: string) => ImageSource | null;
export type VideoFrameGetter = (clip: Extract<Clip, { type: 'video' }>, sourceTime: number) => ImageSource | null;

export interface DrawnItem {
  clipId: string;
  /** Matriz (a,b,c,d,e,f) do espaço local do clipe para pixels do quadro. */
  m: [number, number, number, number, number, number];
  /** Matriz da câmera (mundo → quadro). */
  pm: [number, number, number, number, number, number];
  /** Tamanho local (antes de escala), centrado em (0,0). */
  w: number;
  h: number;
  /** Compatibilidade com a Fase 1: centro e tamanho final no quadro. */
  cx: number; cy: number; rotation: number;
}

export interface ResolvedState {
  x: number; y: number; scale: number; sx: number; sy: number; rotation: number; opacity: number; blur: number;
  /** Fração de caracteres visíveis (typewriter). */
  chars: number;
}

export interface RenderOptions {
  /** Pixels do canvas por pixel do projeto (prévia em baixa resolução usa < 1). */
  pixelScale: number;
  getImage: ImageGetter;
  getVideoFrame?: VideoFrameGetter;
  /** Desenha um placeholder para mídias ainda não carregadas (prévia). */
  placeholders?: boolean;
  pool?: LayerPool;
  /** Ignora efeitos pesados (modo econômico da prévia). */
  lowQuality?: boolean;
}

const defaultPool = new LayerPool();

function animEffect(preset: AnimPreset, p: number, W: number, H: number, st: ResolvedState, lt: number) {
  if (preset === 'none' || p >= 1) return;
  p = Math.max(0, p);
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
    case 'shake': {
      const a = (1 - p) * W * 0.035;
      st.x += smoothNoise(lt * 30, 1.1) * a; st.y += smoothNoise(lt * 30, 3.3) * a; st.rotation += smoothNoise(lt * 30, 8.8) * (1 - p) * 6;
      st.opacity *= Math.min(1, p * 4);
      break;
    }
    case 'glitch': {
      const step = Math.floor(lt * 24);
      const r = Math.sin(step * 91.7) * 43758.5;
      const rr = r - Math.floor(r);
      st.x += (rr - 0.5) * W * 0.08 * (1 - p);
      st.opacity *= rr < 0.25 * (1 - p) ? 0.15 : Math.min(1, 0.4 + p);
      st.sx *= 1 + (rr - 0.5) * 0.3 * (1 - p);
      break;
    }
  }
}

/** Estado final de um clipe em seu tempo local (keyframes + animações de entrada/saída). */
export function resolveClip(clip: Clip, lt: number, W: number, H: number): ResolvedState {
  const st: ResolvedState = {
    x: valueAt(clip, 'x', lt),
    y: valueAt(clip, 'y', lt),
    scale: valueAt(clip, 'scale', lt) / 100,
    sx: valueAt(clip, 'scaleX', lt) / 100,
    sy: valueAt(clip, 'scaleY', lt) / 100,
    rotation: valueAt(clip, 'rotation', lt),
    opacity: Math.min(1, Math.max(0, valueAt(clip, 'opacity', lt) / 100)),
    blur: Math.max(0, valueAt(clip, 'blur', lt)),
    chars: 1,
  };
  const a = clip.anim;
  if (a.in !== 'none' && a.inDuration > 0) animEffect(a.in, lt / a.inDuration, W, H, st, lt);
  if (a.out !== 'none' && a.outDuration > 0) animEffect(a.out, (clip.duration - lt) / a.outDuration, W, H, st, lt);
  return st;
}

function matrixOf(ctx: Ctx, k: number): [number, number, number, number, number, number] {
  const m = ctx.getTransform();
  return [m.a / k, m.b / k, m.c / k, m.d / k, m.e / k, m.f / k];
}

function blendOp(track: Track): GlobalCompositeOperation {
  return (track.blend && track.blend !== 'normal' ? track.blend : 'source-over') as GlobalCompositeOperation;
}

/** Imagem ativa do clipe no tempo local (considera trocas de pose/expressão/lip sync). */
export function imageAssetAt(clip: Extract<Clip, { type: 'image' }>, lt: number): string {
  const sw = clip.swaps;
  if (!sw || !sw.length) return clip.assetId;
  let id = clip.assetId;
  for (const s of sw) { if (s.t <= lt + 1e-6) id = s.assetId; else break; }
  return id;
}

/** Desenha o conteúdo do clipe centrado em (0,0) no espaço local; retorna o tamanho local. */
function drawContent(ctx: Ctx, project: Project, clip: VisualClip, lt: number, st: ResolvedState, opt: RenderOptions): { w: number; h: number } {
  const { width: W, height: H } = project.settings;
  if (clip.type === 'image' || clip.type === 'video') {
    let img: ImageSource | null = null;
    const assetId = clip.type === 'image' ? imageAssetAt(clip, lt) : clip.assetId;
    if (clip.type === 'image') img = opt.getImage(assetId);
    else if (opt.getVideoFrame) {
      const src = clip.reverse ? clip.trimIn + (clip.duration - lt) * clip.speed : clip.trimIn + lt * clip.speed;
      img = opt.getVideoFrame(clip, Math.max(0, src));
    }
    const asset = project.assets.find((a) => a.id === assetId);
    const iw = img?.width || asset?.width || 400;
    const ih = img?.height || asset?.height || 400;
    const fit = clip.fit === 'cover' ? Math.max(W / iw, H / ih) : Math.min(W / iw, H / ih);
    const w = iw * fit, h = ih * fit;
    const cr = clip.crop || { left: 0, right: 0, top: 0, bottom: 0 };
    const l = cr.left / 100, r = cr.right / 100, t = cr.top / 100, b = cr.bottom / 100;
    const sw = Math.max(0.001, 1 - l - r), sh = Math.max(0.001, 1 - t - b);
    if (img) ctx.drawImage(img, iw * l, ih * t, iw * sw, ih * sh, -w / 2 + w * l, -h / 2 + h * t, w * sw, h * sh);
    else if (opt.placeholders) { ctx.fillStyle = '#1d2230'; ctx.fillRect(-w / 2, -h / 2, w, h); }
    return { w, h };
  }
  if (clip.type === 'text') {
    const lay = drawText(ctx, clip.text, clip.style, W, {
      size: valueAt(clip, 'text.size', lt), spacing: valueAt(clip, 'text.letterSpacing', lt), chars: st.chars,
    });
    return { w: lay.width, h: lay.height };
  }
  if (clip.type === 'subtitle') return drawCaption(ctx, clip, lt, W);
  if (clip.type === 'particles') return drawParticles(ctx, clip, lt);
  return { w: 0, h: 0 };
}

function drawClip(target: Ctx, project: Project, clip: VisualClip, lt: number, cam: CameraState, track: Track, opt: RenderOptions, frameIndex: number): DrawnItem | null {
  const { width: W, height: H } = project.settings;
  const k = opt.pixelScale;
  const st = resolveClip(clip, lt, W, H);
  const alpha = st.opacity * ((track.opacity ?? 100) / 100);
  if (alpha <= 0.001 || st.scale === 0 || st.sx === 0 || st.sy === 0) return null;
  const fxs = opt.lowQuality ? activeEffects(clip.effects).filter((e) => effectDef(e.type)!.pipeline === 'filter') : activeEffects(clip.effects);
  const val: ParamResolver = (fx, key) => valueAt(clip, `fx.${fx.id}.${key}`, lt);
  const shake = shakeOffset(fxs, val, lt);
  const filter = filterString(fxs, val, k, st.blur);
  const useLayer = needsLayer(fxs);
  const pool = opt.pool || defaultPool;
  const cw = Math.round(W * k), ch = Math.round(H * k);
  let layer: AnyCanvas | null = null;
  const c = useLayer ? ctx2d((layer = pool.acquire(cw, ch))) : target;
  c.save();
  c.setTransform(k, 0, 0, k, 0, 0);
  applyCamera(c, cam, W, H);
  const pm = matrixOf(c, k);
  c.translate(W / 2 + st.x + shake.x, H / 2 + st.y + shake.y);
  c.rotate((st.rotation * Math.PI) / 180);
  c.scale(st.scale * st.sx, st.scale * st.sy);
  const m = matrixOf(c, k);
  if (!useLayer) {
    c.globalAlpha = alpha;
    c.globalCompositeOperation = blendOp(track);
    if (filter !== 'none') c.filter = filter;
  }
  const size = drawContent(c, project, clip, lt, st, opt);
  c.restore();
  if (useLayer && layer) {
    const out = applyLayerEffects(pool, layer, fxs, val, lt, k, true, frameIndex);
    target.save();
    target.setTransform(1, 0, 0, 1, 0, 0);
    target.globalAlpha = alpha;
    target.globalCompositeOperation = blendOp(track);
    if (filter !== 'none') target.filter = filter;
    target.drawImage(out as CanvasImageSource, 0, 0);
    target.restore();
    if (out !== layer) pool.release(out);
    pool.release(layer);
  }
  return { clipId: clip.id, m, pm, w: size.w, h: size.h, cx: m[4], cy: m[5], rotation: (Math.atan2(m[1], m[0]) * 180) / Math.PI };
}

/** Renderiza uma cena inteira (fundo, câmera, camadas, efeitos da cena) em `ctx` (canvas W*k × H*k). */
export function renderScene(ctx: Ctx, project: Project, scene: Scene, lt: number, opt: RenderOptions, frameIndex = 0): DrawnItem[] {
  const { width: W, height: H } = project.settings;
  const k = opt.pixelScale;
  const pool = opt.pool || defaultPool;
  const cw = Math.round(W * k), ch = Math.round(H * k);
  const sceneFx = opt.lowQuality ? [] : activeEffects(scene.effects);
  const camObj = cameraOf(scene);
  const val: ParamResolver = (fx, key) => valueAt(camObj, `fx.${fx.id}.${key}`, lt);
  let sceneLayer: AnyCanvas | null = null;
  const c = sceneFx.length ? ctx2d((sceneLayer = pool.acquire(cw, ch))) : ctx;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = scene.background || '#000';
  c.fillRect(0, 0, cw, ch);
  c.restore();
  const cam = resolveCamera(scene, lt);
  const drawn: DrawnItem[] = [];
  // Faixas: a primeira da lista é a camada da frente, então desenhamos de trás para frente.
  for (let ti = project.tracks.length - 1; ti >= 0; ti--) {
    const track = project.tracks[ti];
    if (track.hidden || track.kind === 'audio') continue;
    for (const clip of scene.clips) {
      if (clip.trackId !== track.id || clip.type === 'audio') continue;
      if (lt < clip.start - 1e-9 || lt >= clip.start + clip.duration - 1e-9) continue;
      const item = drawClip(c, project, clip, lt - clip.start, cam, track, opt, frameIndex);
      if (item) drawn.push(item);
    }
  }
  if (sceneLayer) {
    const out = applyLayerEffects(pool, sceneLayer, sceneFx, val, lt, k, false, frameIndex);
    const shake = shakeOffset(sceneFx, val, lt);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const filter = filterString(sceneFx, val, k);
    if (filter !== 'none') ctx.filter = filter;
    ctx.drawImage(out as CanvasImageSource, shake.x * k, shake.y * k);
    ctx.restore();
    if (out !== sceneLayer) pool.release(out);
    pool.release(sceneLayer);
  }
  return drawn;
}

export function renderFrame(ctx: Ctx, project: Project, t: number, opt: RenderOptions): DrawnItem[] {
  const { width: W, height: H } = project.settings;
  const k = opt.pixelScale;
  const frameIndex = Math.round(t * project.settings.fps);
  const { scene, index, start } = sceneAt(project, t);
  const lt = t - start;
  const tr = scene.transition;
  if (index > 0 && tr && tr.type !== 'none' && tr.duration > 0 && lt < tr.duration) {
    const pool = opt.pool || defaultPool;
    const cw = Math.round(W * k), ch = Math.round(H * k);
    const prev = project.scenes[index - 1];
    const a = pool.acquire(cw, ch), b = pool.acquire(cw, ch);
    renderScene(ctx2d(a), project, prev, Math.max(0, prev.duration - 1e-4), opt, frameIndex);
    const items = renderScene(ctx2d(b), project, scene, lt, opt, frameIndex);
    compositeTransition(ctx, a, b, tr.type, lt / tr.duration, cw, ch);
    pool.release(a); pool.release(b);
    return items;
  }
  return renderScene(ctx, project, scene, lt, opt, frameIndex);
}

/** Converte um ponto do quadro para o espaço local da matriz. */
export function invertPoint(m: DrawnItem['m'], px: number, py: number) {
  const [a, b, c, d, e, f] = m;
  const det = a * d - b * c || 1e-9;
  const x = px - e, y = py - f;
  return { x: (d * x - c * y) / det, y: (-b * x + a * y) / det };
}

export function applyMatrix(m: DrawnItem['m'], x: number, y: number) {
  return { x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] };
}

/** Teste de clique: retorna o clipe mais à frente sob o ponto (coordenadas do quadro). */
export function hitTest(items: DrawnItem[], px: number, py: number): string | null {
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    let m = it.m;
    if (!m) { // itens no formato antigo (cx, cy, w, h já escalados, rotação)
      const r = (it.rotation * Math.PI) / 180;
      m = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), it.cx, it.cy];
    }
    const p = invertPoint(m, px, py);
    if (Math.abs(p.x) <= it.w / 2 && Math.abs(p.y) <= it.h / 2) return it.clipId;
  }
  return null;
}

// Mantido para compatibilidade com código antigo.
export { postEffect };
