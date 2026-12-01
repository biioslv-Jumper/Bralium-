import type {
  Asset, AudioClip, AudioRole, Camera, Crop, ImageClip, ParticleClip, Project, Scene, SubtitleClip, TextClip, TextStyle, Track, TrackKind, Transform, VideoClip,
} from './types';

export const APP_VERSION = '1.0.0';

export const FORMAT_PRESETS = [
  { id: 'tiktok', label: 'TikTok', width: 1080, height: 1920, ratio: '9:16' },
  { id: 'shorts', label: 'YouTube Shorts', width: 1080, height: 1920, ratio: '9:16' },
  { id: 'reels', label: 'Instagram Reels', width: 1080, height: 1920, ratio: '9:16' },
  { id: 'youtube', label: 'YouTube', width: 1920, height: 1080, ratio: '16:9' },
  { id: 'square', label: 'Quadrado', width: 1080, height: 1080, ratio: '1:1' },
  { id: 'youtube4k', label: 'YouTube 4K', width: 3840, height: 2160, ratio: '16:9' },
] as const;

export const FPS_OPTIONS = [24, 30, 60];

export const FONTS = ['Arial', 'Helvetica', 'Impact', 'Georgia', 'Times New Roman', 'Courier New', 'Verdana', 'Trebuchet MS', 'Comic Sans MS', 'Segoe UI', 'Roboto'];

export function uid(prefix = ''): string {
  return prefix + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

export const TRACK_LABEL: Record<TrackKind, string> = { image: 'Imagem', text: 'Texto', particles: 'Partículas', video: 'Vídeo', audio: 'Áudio', subtitle: 'Legendas' };
export const AUDIO_ROLE_LABEL: Record<AudioRole, string> = { music: 'Música', voice: 'Voz', sfx: 'Efeitos', ambient: 'Ambiente' };

export function createTrack(kind: TrackKind, n: number, role?: AudioRole): Track {
  const t: Track = { id: uid('trk_'), kind, name: `${role ? AUDIO_ROLE_LABEL[role] : TRACK_LABEL[kind]} ${n}`, hidden: false, locked: false, opacity: 100, blend: 'normal' };
  if (kind === 'audio') { t.role = role || 'music'; t.muted = false; t.volume = 100; }
  return t;
}

export function defaultCamera(): Camera {
  return { transform: { x: 0, y: 0, zoom: 100, rotation: 0, shake: 0 }, keyframes: {}, shakeSpeed: 10 };
}

export function createScene(n: number, duration = 4): Scene {
  return { id: uid('scn_'), name: `Cena ${n}`, duration, background: '#0b0d12', clips: [], camera: defaultCamera(), effects: [], transition: { type: 'none', duration: 0.5 } };
}

export function createProject(presetId = 'tiktok', fps = 30): Project {
  const p = FORMAT_PRESETS.find((f) => f.id === presetId) || FORMAT_PRESETS[0];
  return {
    format: 'rafa-studio-project',
    version: 3,
    id: uid('prj_'),
    name: 'Projeto sem título',
    settings: { presetId: p.id, width: p.width, height: p.height, fps },
    // Ordem das faixas = ordem de camadas: a primeira fica na frente. Faixas de áudio ficam no fim.
    tracks: [createTrack('subtitle', 1), createTrack('text', 1), createTrack('particles', 1), createTrack('image', 1), createTrack('video', 1),
      createTrack('audio', 1, 'voice'), createTrack('audio', 1, 'music'), createTrack('audio', 1, 'sfx'), createTrack('audio', 1, 'ambient')],
    scenes: [createScene(1)],
    assets: [],
    assetFolders: [],
    characters: [],
    aiHistory: [],
    markers: [],
    createdAt: new Date().toISOString(),
    metadata: { app: 'Rafa Studio AI', appVersion: APP_VERSION },
  };
}

export const DEFAULT_TEXT_STYLE: TextStyle = {
  font: 'Arial',
  size: 96,
  color: '#ffffff',
  bold: true,
  weight: 700,
  italic: false,
  align: 'center',
  letterSpacing: 0,
  strokeColor: '#000000',
  strokeWidth: 0,
  shadow: true,
  shadowColor: 'rgba(0,0,0,0.6)',
  shadowBlur: 18,
  lineHeight: 1.15,
  boxColor: null,
  maxWidth: 88,
  gradient: { enabled: false, color2: '#7c5cff', angle: 90 },
};

export const TEXT_STYLE_PRESETS: { id: string; label: string; style: Partial<TextStyle> }[] = [
  { id: 'titulo', label: 'Título', style: { size: 120, bold: true, weight: 800, strokeWidth: 0, shadow: true, boxColor: null, color: '#ffffff', font: 'Arial' } },
  { id: 'shorts', label: 'Legenda Shorts', style: { size: 84, bold: true, weight: 900, color: '#ffffff', strokeColor: '#000000', strokeWidth: 10, shadow: false, boxColor: null, font: 'Impact' } },
  { id: 'destaque', label: 'Destaque amarelo', style: { size: 90, bold: true, weight: 900, color: '#ffe14d', strokeColor: '#111111', strokeWidth: 8, shadow: true, boxColor: null, font: 'Impact' } },
  { id: 'caixa', label: 'Caixa', style: { size: 64, bold: true, weight: 700, color: '#0b0d12', strokeWidth: 0, shadow: false, boxColor: '#ffffff', font: 'Arial' } },
  { id: 'sutil', label: 'Sutil', style: { size: 52, bold: false, weight: 400, color: '#d7dbe6', strokeWidth: 0, shadow: true, boxColor: null, font: 'Georgia', italic: true } },
  { id: 'neon', label: 'Gradiente neon', style: { size: 110, bold: true, weight: 900, color: '#2ee6d6', strokeWidth: 0, shadow: true, shadowColor: 'rgba(124,92,255,0.9)', shadowBlur: 40, font: 'Arial', gradient: { enabled: true, color2: '#c25cff', angle: 0 } } },
];

export function baseTransform(): Transform {
  return { x: 0, y: 0, scale: 100, scaleX: 100, scaleY: 100, rotation: 0, opacity: 100, blur: 0 };
}

export const NO_CROP: Crop = { left: 0, right: 0, top: 0, bottom: 0 };

export function createTextClip(trackId: string, start: number, duration: number, text = 'Seu texto aqui', style: Partial<TextStyle> = {}): TextClip {
  return {
    id: uid('clp_'),
    type: 'text',
    name: text.slice(0, 24) || 'Texto',
    trackId,
    start,
    duration,
    text,
    style: { ...DEFAULT_TEXT_STYLE, ...style, gradient: { ...DEFAULT_TEXT_STYLE.gradient, ...(style.gradient || {}) } },
    transform: baseTransform(),
    keyframes: {},
    anim: { in: 'pop', inDuration: 0.5, out: 'fade', outDuration: 0.35 },
    effects: [],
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
    crop: { ...NO_CROP },
    transform: baseTransform(),
    keyframes: {},
    anim: { in: 'none', inDuration: 0.4, out: 'none', outDuration: 0.4 },
    effects: [],
  };
}

export function createVideoClip(trackId: string, asset: Asset, start: number, duration: number): VideoClip {
  return {
    id: uid('clp_'), type: 'video', name: asset.name, trackId, start, duration, assetId: asset.id, fit: 'cover', crop: { ...NO_CROP },
    trimIn: 0, speed: 1, reverse: false, volume: 100, muted: false,
    transform: baseTransform(), keyframes: {}, anim: { in: 'none', inDuration: 0.4, out: 'none', outDuration: 0.4 }, effects: [],
  };
}

export function createAudioClip(trackId: string, asset: Asset, start: number, duration: number): AudioClip {
  return {
    id: uid('clp_'), type: 'audio', name: asset.name, trackId, start, duration, assetId: asset.id, trimIn: 0, volume: 100, muted: false, fadeIn: 0, fadeOut: 0,
    transform: baseTransform(), keyframes: {}, anim: { in: 'none', inDuration: 0.4, out: 'none', outDuration: 0.4 }, effects: [],
  };
}

export function createSubtitleClip(trackId: string, start: number, duration: number, text: string, style: Partial<TextStyle> = {}, captionStyle = 'shorts'): SubtitleClip {
  return {
    id: uid('clp_'), type: 'subtitle', name: text.slice(0, 24) || 'Legenda', trackId, start, duration, text, words: [],
    style: { ...DEFAULT_TEXT_STYLE, size: 72, maxWidth: 84, ...style, gradient: { ...DEFAULT_TEXT_STYLE.gradient, ...(style.gradient || {}) } },
    captionStyle, captionAnim: 'highlight', highlightColor: '#ffe14d',
    transform: { ...baseTransform(), y: 0 }, keyframes: {}, anim: { in: 'none', inDuration: 0.2, out: 'none', outDuration: 0.2 }, effects: [],
  };
}

export function createParticleClip(trackId: string, start: number, duration: number, preset: ParticleClip['preset'], params: ParticleClip['params']): ParticleClip {
  return {
    id: uid('clp_'), type: 'particles', name: 'Partículas', trackId, start, duration, preset, params,
    transform: baseTransform(), keyframes: {}, anim: { in: 'fade', inDuration: 0.4, out: 'fade', outDuration: 0.6 }, effects: [],
  };
}

export function assetKindFromName(name: string): { kind: 'image' | 'video' | 'audio'; mime: string; needsConversion?: boolean } | null {
  const ext = name.toLowerCase().split('.').pop() || '';
  const map: Record<string, ['image' | 'video' | 'audio', string, boolean?]> = {
    png: ['image', 'image/png'], jpg: ['image', 'image/jpeg'], jpeg: ['image', 'image/jpeg'], webp: ['image', 'image/webp'],
    svg: ['image', 'image/svg+xml'], gif: ['image', 'image/gif'],
    mp4: ['video', 'video/mp4'], mov: ['video', 'video/quicktime'], webm: ['video', 'video/webm'], m4v: ['video', 'video/mp4'],
    avi: ['video', 'video/x-msvideo', true], mkv: ['video', 'video/x-matroska', true],
    mp3: ['audio', 'audio/mpeg'], wav: ['audio', 'audio/wav'], ogg: ['audio', 'audio/ogg'], aac: ['audio', 'audio/aac'], m4a: ['audio', 'audio/mp4'], flac: ['audio', 'audio/flac'], weba: ['audio', 'audio/webm'], opus: ['audio', 'audio/ogg'],
  };
  const m = map[ext];
  return m ? { kind: m[0], mime: m[1], needsConversion: m[2] } : null;
}

export const ACCEPTED_EXTENSIONS = '.png,.jpg,.jpeg,.webp,.svg,.gif,.mp4,.mov,.webm,.m4v,.avi,.mkv,.mp3,.wav,.ogg,.aac,.m4a,.flac,.weba,.opus,.srt';
