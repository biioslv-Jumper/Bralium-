// Transições entre cenas. A cena anterior aparece congelada no último quadro durante a transição.
import { ease } from '../model/easing';
import type { TransitionType } from '../model/types';
import type { AnyCanvas, Ctx } from './canvas';

export const TRANSITIONS: { id: TransitionType; label: string }[] = [
  { id: 'none', label: 'Corte seco' },
  { id: 'fade', label: 'Fade (preto)' },
  { id: 'dissolve', label: 'Dissolve' },
  { id: 'slideLeft', label: 'Slide ←' },
  { id: 'slideUp', label: 'Slide ↑' },
  { id: 'zoom', label: 'Zoom' },
  { id: 'wipe', label: 'Wipe' },
  { id: 'flash', label: 'Flash' },
];

export function compositeTransition(ctx: Ctx, a: AnyCanvas, b: AnyCanvas, type: TransitionType, p: number, w: number, h: number) {
  p = Math.max(0, Math.min(1, p));
  const e = ease('easeInOut', p);
  const A = a as CanvasImageSource, B = b as CanvasImageSource;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  switch (type) {
    case 'fade':
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      if (p < 0.5) { ctx.globalAlpha = 1 - p * 2; ctx.drawImage(A, 0, 0); }
      else { ctx.globalAlpha = p * 2 - 1; ctx.drawImage(B, 0, 0); }
      break;
    case 'dissolve':
      ctx.drawImage(A, 0, 0);
      ctx.globalAlpha = e;
      ctx.drawImage(B, 0, 0);
      break;
    case 'slideLeft':
      ctx.drawImage(A, -e * w, 0);
      ctx.drawImage(B, (1 - e) * w, 0);
      break;
    case 'slideUp':
      ctx.drawImage(A, 0, -e * h);
      ctx.drawImage(B, 0, (1 - e) * h);
      break;
    case 'zoom': {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, w, h);
      const sa = 1 + e * 0.6;
      ctx.globalAlpha = 1 - e;
      ctx.drawImage(A, (w - w * sa) / 2, (h - h * sa) / 2, w * sa, h * sa);
      const sb = 0.6 + 0.4 * e;
      ctx.globalAlpha = e;
      ctx.drawImage(B, (w - w * sb) / 2, (h - h * sb) / 2, w * sb, h * sb);
      break;
    }
    case 'wipe': {
      ctx.drawImage(A, 0, 0);
      const x = e * w;
      ctx.drawImage(B, 0, 0, x, h, 0, 0, x, h);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      if (p > 0 && p < 1) ctx.fillRect(x - Math.max(2, w * 0.004), 0, Math.max(2, w * 0.004), h);
      break;
    }
    case 'flash':
      ctx.drawImage(p < 0.5 ? A : B, 0, 0);
      ctx.globalAlpha = 1 - Math.abs(p * 2 - 1);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, w, h);
      break;
    default:
      ctx.drawImage(B, 0, 0);
  }
  ctx.restore();
}
