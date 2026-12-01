import type { Asset, ImageClip, Project, Scene, TextClip, TextStyle, Track, TrackKind } from './types';

export const FORMAT_PRESETS = [
  { id: 'tiktok', label: 'TikTok', width: 1080, height: 1920, ratio: '9:16' },
  { id: 'shorts', label: 'YouTube Shorts', width: 1080, height: 1920, ratio: '9:16' },
  { id: 'reels', label: 'Instagram Reels', width: 1080, height: 1920, ratio: '9:16' },
  { id: 'youtube', label: 'YouTube', width: 1920, height: 1080, ratio: '16:9' },
  { id: 'square', label: 'Quadrado', width: 1080, height: 1080, ratio: '1:1' },
] as const;

export const FPS_OPTIONS = [24, 30, 60];

export const FONTS = ['Arial', 'Helvetica', 'Impact', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Trebuchet MS', 'Comic Sans MS'];

export function uid(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

export function createTrack(kind: TrackKind, n: number): Track {
  return { id: uid('trk_'), kind, name: `${kind === 'text' ? 'Texto' : 'Imagem'} ${n}`, hidden: false, locked: false };
}

export function createScene(n: number, duration = 4): Scene {
  return { id: uid('scn_'), name: `Cena ${n}`, duration, background: '#0b0d12', clips: [] };
}

export function createProject(presetId = 'tiktok', fps = 30): Project {
  const p = FORMAT_PRESETS.find((f) => f.id === presetId) || FORMAT_PRESETS[0];
  return {
    format: 'rafa-studio-project',
    version: 1,
    id: uid('prj_'),
    name: 'Projeto sem título',
    settings: { presetId: p.id, width: p.width, height: p.height, fps },
    // Ordem das faixas = ordem de camadas: a primeira fica na frente.
    tracks: [createTrack('text', 1), createTrack('image', 1)],
    scenes: [createScene(1)],
    assets: [],
    assetFolders: [],
    createdAt: new Date().toISOString(),
  };
}

export const DEFAULT_TEXT_STYLE: TextStyle = {
  font: 'Arial',
  size: 96,
  color: '#ffffff',
  bold: true,
  italic: false,
  align: 'center',
  strokeColor: '#000000',
  strokeWidth: 0,
  shadow: true,
  shadowColor: 'rgba(0,0,0,0.6)',
  shadowBlur: 18,
  lineHeight: 1.15,
  boxColor: null,
  maxWidth: 88,
};

export const TEXT_STYLE_PRESETS: { id: string; label: string; style: Partial<TextStyle> }[] = [
  { id: 'titulo', label: 'Título', style: { size: 120, bold: true, strokeWidth: 0, shadow: true, boxColor: null, color: '#ffffff', font: 'Arial' } },
  { id: 'shorts', label: 'Legenda Shorts', style: { size: 84, bold: true, color: '#ffffff', strokeColor: '#000000', strokeWidth: 10, shadow: false, boxColor: null, font: 'Impact' } },
  { id: 'destaque', label: 'Destaque amarelo', style: { size: 90, bold: true, color: '#ffe14d', strokeColor: '#111111', strokeWidth: 8, shadow: true, boxColor: null, font: 'Impact' } },
  { id: 'caixa', label: 'Caixa', style: { size: 64, bold: true, color: '#0b0d12', strokeWidth: 0, shadow: false, boxColor: '#ffffff', font: 'Arial' } },
  { id: 'sutil', label: 'Sutil', style: { size: 52, bold: false, color: '#d7dbe6', strokeWidth: 0, shadow: true, boxColor: null, font: 'Georgia', italic: true } },
];

export function createTextClip(trackId: string, start: number, duration: number, text = 'Seu texto aqui', style: Partial<TextStyle> = {}): TextClip {
  return {
    id: uid('clp_'),
    type: 'text',
    name: text.slice(0, 24) || 'Texto',
    trackId,
    start,
    duration,
    text,
    style: { ...DEFAULT_TEXT_STYLE, ...style },
    transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 },
    keyframes: {},
    anim: { in: 'pop', inDuration: 0.5, out: 'fade', outDuration: 0.35 },
  };
}

export function createImageClip(trackId: string, asset: Asset, start: number, duration: number): ImageClip {
  return {
    id: uid('clp_'),
    type: 'image',
    name: asset.name,
    trackId,
    start,
    duration,
    assetId: asset.id,
    fit: 'contain',
    transform: { x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 },
    keyframes: {},
    anim: { in: 'none', inDuration: 0.4, out: 'none', outDuration: 0.4 },
  };
}

export function assetKindFromName(name: string): { kind: 'image' | 'video' | 'audio'; mime: string } | null {
  const ext = name.toLowerCase().split('.').pop() || '';
  const map: Record<string, ['image' | 'video' | 'audio', string]> = {
    png: ['image', 'image/png'], jpg: ['image', 'image/jpeg'], jpeg: ['image', 'image/jpeg'], webp: ['image', 'image/webp'],
    svg: ['image', 'image/svg+xml'], gif: ['image', 'image/gif'],
    mp4: ['video', 'video/mp4'], mov: ['video', 'video/quicktime'], webm: ['video', 'video/webm'],
    mp3: ['audio', 'audio/mpeg'], wav: ['audio', 'audio/wav'], ogg: ['audio', 'audio/ogg'],
  };
  const m = map[ext];
  return m ? { kind: m[0], mime: m[1] } : null;
}

export const ACCEPTED_EXTENSIONS = '.png,.jpg,.jpeg,.webp,.svg,.gif,.mp4,.mov,.webm,.mp3,.wav,.ogg';
