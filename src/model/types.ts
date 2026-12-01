// Modelo de dados do projeto Rafa Studio AI (formato .rafa).
// Tempos em segundos. Posições em pixels do quadro final, com (0,0) no CENTRO do quadro.

export type Easing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'cubic' | 'back' | 'elastic';
export type AnimProp = 'x' | 'y' | 'scale' | 'rotation' | 'opacity';
export type AnimPreset = 'none' | 'fade' | 'slideUp' | 'slideDown' | 'slideLeft' | 'slideRight' | 'zoom' | 'pop' | 'bounce' | 'typewriter';
export type TrackKind = 'image' | 'text';
export type AssetKind = 'image' | 'video' | 'audio';

export interface Keyframe {
  id: string;
  /** Tempo relativo ao início do clipe. */
  t: number;
  value: number;
  /** Curva usada do keyframe atual até o próximo. */
  easing: Easing;
}

export interface Transform {
  x: number;
  y: number;
  /** Porcentagem. 100 = tamanho base. */
  scale: number;
  /** Graus. */
  rotation: number;
  /** 0–100. */
  opacity: number;
}

export interface ClipAnimation {
  in: AnimPreset;
  inDuration: number;
  out: AnimPreset;
  outDuration: number;
}

interface ClipBase {
  id: string;
  name: string;
  trackId: string;
  /** Início relativo à cena. */
  start: number;
  duration: number;
  transform: Transform;
  keyframes: Partial<Record<AnimProp, Keyframe[]>>;
  anim: ClipAnimation;
}

export interface ImageClip extends ClipBase {
  type: 'image';
  assetId: string;
  /** contain: cabe inteira no quadro; cover: preenche o quadro. Escala 100% = esse tamanho. */
  fit: 'contain' | 'cover';
}

export interface TextStyle {
  font: string;
  size: number;
  color: string;
  bold: boolean;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  strokeColor: string;
  strokeWidth: number;
  shadow: boolean;
  shadowColor: string;
  shadowBlur: number;
  lineHeight: number;
  /** Cor da caixa de fundo (null = sem caixa). */
  boxColor: string | null;
  /** Largura máxima em % do quadro antes de quebrar linha. */
  maxWidth: number;
}

export interface TextClip extends ClipBase {
  type: 'text';
  text: string;
  style: TextStyle;
}

export type Clip = ImageClip | TextClip;

export interface Track {
  id: string;
  kind: TrackKind;
  name: string;
  hidden: boolean;
  locked: boolean;
}

export interface Scene {
  id: string;
  name: string;
  duration: number;
  background: string;
  clips: Clip[];
}

export interface Asset {
  id: string;
  name: string;
  /** Nome do arquivo dentro da pasta de assets do projeto. */
  file: string;
  kind: AssetKind;
  mime: string;
  size: number;
  folder: string;
  width?: number;
  height?: number;
  duration?: number;
}

export interface ProjectSettings {
  presetId: string;
  width: number;
  height: number;
  fps: number;
}

export interface Project {
  format: 'rafa-studio-project';
  version: 1;
  id: string;
  name: string;
  settings: ProjectSettings;
  tracks: Track[];
  scenes: Scene[];
  assets: Asset[];
  assetFolders: string[];
  createdAt: string;
  savedAt?: string;
}
