// Registro modular de efeitos. Cada efeito declara seus parâmetros; os numéricos podem receber keyframes
// pelo caminho 'fx.<id>.<param>'. Novos efeitos (inclusive de plugins) entram aqui.
import { uid } from '../model/defaults';
import type { Effect, EffectType } from '../model/types';

export interface EffectParamDef {
  key: string;
  label: string;
  kind: 'number' | 'color';
  default: number | string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}

export interface EffectDef {
  type: EffectType | `plugin:${string}`;
  label: string;
  /** Efeitos de plugin: funções de filtro com {parâmetros} e camada de cor opcional. */
  custom?: { filters: { fn: string; value: string }[]; tint: { colorParam: string | null; color: string; amountParam: string | null; blend: string } | null; plugin: string };
  /** Usa filtro nativo do canvas (rápido, acelerado por GPU no Chromium) ou precisa de camada própria. */
  pipeline: 'filter' | 'layer' | 'post';
  params: EffectParamDef[];
}

export const EFFECTS: EffectDef[] = [
  { type: 'blur', label: 'Desfoque', pipeline: 'filter', params: [{ key: 'amount', label: 'Intensidade', kind: 'number', default: 8, min: 0, max: 200, unit: 'px' }] },
  { type: 'brightness', label: 'Brilho', pipeline: 'filter', params: [{ key: 'amount', label: 'Brilho', kind: 'number', default: 120, min: 0, max: 300, unit: '%' }] },
  { type: 'contrast', label: 'Contraste', pipeline: 'filter', params: [{ key: 'amount', label: 'Contraste', kind: 'number', default: 125, min: 0, max: 300, unit: '%' }] },
  { type: 'saturation', label: 'Saturação', pipeline: 'filter', params: [{ key: 'amount', label: 'Saturação', kind: 'number', default: 140, min: 0, max: 400, unit: '%' }] },
  {
    type: 'shadow', label: 'Sombra', pipeline: 'filter', params: [
      { key: 'x', label: 'Desloc. X', kind: 'number', default: 0, min: -200, max: 200, unit: 'px' },
      { key: 'y', label: 'Desloc. Y', kind: 'number', default: 18, min: -200, max: 200, unit: 'px' },
      { key: 'blur', label: 'Suavidade', kind: 'number', default: 30, min: 0, max: 200, unit: 'px' },
      { key: 'opacity', label: 'Opacidade', kind: 'number', default: 60, min: 0, max: 100, unit: '%' },
      { key: 'color', label: 'Cor', kind: 'color', default: '#000000' },
    ],
  },
  {
    type: 'glow', label: 'Glow / Bloom', pipeline: 'layer', params: [
      { key: 'radius', label: 'Raio', kind: 'number', default: 24, min: 0, max: 200, unit: 'px' },
      { key: 'intensity', label: 'Intensidade', kind: 'number', default: 80, min: 0, max: 300, unit: '%' },
      { key: 'color', label: 'Cor', kind: 'color', default: '#ffffff' },
    ],
  },
  {
    type: 'rgbSplit', label: 'RGB Split', pipeline: 'layer', params: [
      { key: 'amount', label: 'Distância', kind: 'number', default: 10, min: 0, max: 120, unit: 'px' },
      { key: 'angle', label: 'Ângulo', kind: 'number', default: 0, min: -180, max: 180, unit: '°' },
    ],
  },
  {
    type: 'glitch', label: 'Glitch', pipeline: 'layer', params: [
      { key: 'intensity', label: 'Intensidade', kind: 'number', default: 50, min: 0, max: 100, unit: '%' },
      { key: 'speed', label: 'Velocidade', kind: 'number', default: 12, min: 1, max: 60, unit: 'Hz' },
    ],
  },
  {
    type: 'shake', label: 'Tremor', pipeline: 'filter', params: [
      { key: 'amount', label: 'Amplitude', kind: 'number', default: 12, min: 0, max: 200, unit: 'px' },
      { key: 'speed', label: 'Velocidade', kind: 'number', default: 14, min: 1, max: 60, unit: 'Hz' },
    ],
  },
  {
    type: 'vignette', label: 'Vinheta', pipeline: 'post', params: [
      { key: 'intensity', label: 'Intensidade', kind: 'number', default: 60, min: 0, max: 100, unit: '%' },
      { key: 'size', label: 'Tamanho', kind: 'number', default: 55, min: 10, max: 100, unit: '%' },
    ],
  },
  {
    type: 'noise', label: 'Ruído / Grão', pipeline: 'post', params: [
      { key: 'amount', label: 'Quantidade', kind: 'number', default: 20, min: 0, max: 100, unit: '%' },
    ],
  },
];

export function effectDef(type: string) { return EFFECTS.find((e) => e.type === type); }

/** Registra (ou substitui) um efeito vindo de plugin. */
export function registerEffect(def: EffectDef) {
  const i = EFFECTS.findIndex((e) => e.type === def.type);
  if (i >= 0) EFFECTS[i] = def; else EFFECTS.push(def);
}

export function unregisterPluginEffects() {
  for (let i = EFFECTS.length - 1; i >= 0; i--) if (EFFECTS[i].custom) EFFECTS.splice(i, 1);
}

export function createEffect(type: EffectType | string): Effect {
  const def = effectDef(type)!;
  const params: Record<string, number | string> = {};
  for (const p of def.params) params[p.key] = p.default;
  return { id: uid('fx_'), type: type as EffectType, enabled: true, params };
}
