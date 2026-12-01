import type { Easing } from './types';

export const EASINGS: { id: Easing; label: string }[] = [
  { id: 'linear', label: 'Linear' },
  { id: 'easeIn', label: 'Ease In' },
  { id: 'easeOut', label: 'Ease Out' },
  { id: 'easeInOut', label: 'Ease In Out' },
  { id: 'cubic', label: 'Cubic' },
  { id: 'back', label: 'Back' },
  { id: 'elastic', label: 'Elastic' },
  { id: 'bounce', label: 'Bounce' },
];

const c1 = 1.70158;
const c3 = c1 + 1;

export function backOut(p: number) {
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
}

export function elasticOut(p: number) {
  if (p === 0 || p === 1) return p;
  return Math.pow(2, -10 * p) * Math.sin((p * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
}

export function bounceOut(p: number) {
  const n1 = 7.5625, d1 = 2.75;
  if (p < 1 / d1) return n1 * p * p;
  if (p < 2 / d1) return n1 * (p -= 1.5 / d1) * p + 0.75;
  if (p < 2.5 / d1) return n1 * (p -= 2.25 / d1) * p + 0.9375;
  return n1 * (p -= 2.625 / d1) * p + 0.984375;
}

export function ease(kind: Easing, p: number): number {
  p = Math.min(1, Math.max(0, p));
  switch (kind) {
    case 'linear': return p;
    case 'easeIn': return p * p;
    case 'easeOut': return 1 - (1 - p) * (1 - p);
    case 'easeInOut': return p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    case 'cubic': return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
    case 'back': return backOut(p);
    case 'elastic': return elasticOut(p);
    case 'bounce': return bounceOut(p);
    default: return p;
  }
}
