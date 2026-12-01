// Modelo de dados do projeto Rafa Studio AI (formato .rafa).
// Tempos em segundos. Posições em pixels do quadro final, com (0,0) no CENTRO do quadro.
// Versão do formato: 3 (v1 e v2 são migradas automaticamente — ver src/projects/migrations.ts).

export type Easing = 'linear' | 'easeIn' | 'easeOut' | 'easeInOut' | 'cubic' | 'back' | 'elastic' | 'bounce';

/**
 * Caminho de uma propriedade animável:
 *  - transformação: 'x' | 'y' | 'scale' | 'scaleX' | 'scaleY' | 'rotation' | 'opacity' | 'blur'
 *  - câmera: 'x' | 'y' | 'zoom' | 'rotation' | 'shake'
 *  - efeito: 'fx.<idDoEfeito>.<parametro>'
 *  - texto: 'text.size' | 'text.letterSpacing'
 *  - áudio: 'volume'
 */
export type PropPath = string;
export type AnimProp = 'x' | 'y' | 'scale' | 'scaleX' | 'scaleY' | 'rotation' | 'opacity' | 'blur';

export type AnimPreset =
  | 'none' | 'fade' | 'slideUp' | 'slideDown' | 'slideLeft' | 'slideRight'
  | 'zoom' | 'pop' | 'bounce' | 'typewriter' | 'glitch' | 'shake';

export type TrackKind = 'image' | 'text' | 'particles' | 'video' | 'audio' | 'subtitle';
export type AudioRole = 'music' | 'voice' | 'sfx' | 'ambient';
export type AssetKind = 'image' | 'video' | 'audio';
export type BlendMode = 'normal' | 'screen' | 'multiply' | 'overlay' | 'lighter' | 'soft-light';

export interface Keyframe {
  id: string;
  /** Tempo relativo ao início do dono (clipe ou cena, no caso da câmera). */
  t: number;
  value: number;
  /** Curva usada do keyframe atual até o próximo. */
  easing: Easing;
}

export type KeyframeMap = Record<PropPath, Keyframe[]>;

export interface Transform {
  x: number;
  y: number;
  /** Escala uniforme em %. 100 = tamanho base. */
  scale: number;
  /** Escala horizontal/vertical em % (multiplica a uniforme). */
  scaleX: number;
  scaleY: number;
  rotation: number;
  /** 0–100. */
  opacity: number;
  /** Desfoque em px. */
  blur: number;
}

export interface ClipAnimation {
  in: AnimPreset;
  inDuration: number;
  out: AnimPreset;
  outDuration: number;
}

export type EffectType =
  | 'blur' | 'glow' | 'shadow' | 'brightness' | 'contrast' | 'saturation'
  | 'vignette' | 'noise' | 'rgbSplit' | 'glitch' | 'shake';

export interface Effect {
  id: string;
  type: EffectType;
  enabled: boolean;
  params: Record<string, number | string>;
}

interface ClipBase {
  id: string;
  name: string;
  trackId: string;
  /** Início relativo à cena. */
  start: number;
  duration: number;
  transform: Transform;
  keyframes: KeyframeMap;
  anim: ClipAnimation;
  effects: Effect[];
  /** Personagem associado (Fase 7). */
  characterId?: string;
}

export interface ImageClip extends ClipBase {
  type: 'image';
  assetId: string;
  /** contain: cabe inteira no quadro; cover: preenche o quadro. Escala 100% = esse tamanho. */
  fit: 'contain' | 'cover';
  crop: Crop;
  /** Troca de imagem ao longo do tempo (poses, expressões, lip sync). t relativo ao clipe. */
  swaps?: { t: number; assetId: string }[];
}

export interface Crop { left: number; right: number; top: number; bottom: number }

export interface Gradient { enabled: boolean; color2: string; angle: number }

export interface TextStyle {
  font: string;
  size: number;
  color: string;
  /** Mantido por compatibilidade com a v1; o peso real é `weight`. */
  bold: boolean;
  weight: number;
  italic: boolean;
  align: 'left' | 'center' | 'right';
  letterSpacing: number;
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
  gradient: Gradient;
}

export interface TextClip extends ClipBase {
  type: 'text';
  text: string;
  style: TextStyle;
}

export type ParticlePreset = 'smoke' | 'fire' | 'rain' | 'snow' | 'dust' | 'sparks' | 'stars' | 'magic';
export type ParticleShape = 'soft' | 'circle' | 'line' | 'square' | 'star';

export interface ParticleParams {
  /** Partículas vivas ao mesmo tempo (aprox.). */
  count: number;
  speed: number;
  size: number;
  /** Vida de cada partícula, em segundos. */
  life: number;
  /** Direção em graus (0 = direita, -90 = para cima, 90 = para baixo). */
  direction: number;
  /** Abertura em graus. */
  spread: number;
  gravity: number;
  wind: number;
  color1: string;
  color2: string;
  /** Área do emissor (px). */
  emitterW: number;
  emitterH: number;
  shape: ParticleShape;
  additive: boolean;
  /** 0–1: quanto o tamanho cresce (+) ou diminui (–) ao longo da vida. */
  grow: number;
  turbulence: number;
  seed: number;
}

export interface ParticleClip extends ClipBase {
  type: 'particles';
  preset: ParticlePreset;
  params: ParticleParams;
}

export interface VideoClip extends ClipBase {
  type: 'video';
  assetId: string;
  fit: 'contain' | 'cover';
  crop: Crop;
  /** Início dentro do arquivo de origem (s). */
  trimIn: number;
  speed: number;
  reverse: boolean;
  volume: number;
  muted: boolean;
}

export interface AudioClip extends ClipBase {
  type: 'audio';
  assetId: string;
  trimIn: number;
  /** 0–200 (%). Animável em 'volume'. */
  volume: number;
  muted: boolean;
  fadeIn: number;
  fadeOut: number;
}

export type CaptionAnim = 'none' | 'wordByWord' | 'letterByLetter' | 'highlight' | 'bounce' | 'pop' | 'zoom' | 'colorChange' | 'karaoke';

export interface CaptionWord { text: string; start: number; end: number }

export interface SubtitleClip extends ClipBase {
  type: 'subtitle';
  text: string;
  /** Tempos de cada palavra relativos ao clipe (gerados ou vindos de STT). */
  words: CaptionWord[];
  style: TextStyle;
  captionStyle: string;
  captionAnim: CaptionAnim;
  highlightColor: string;
}

export type Clip = ImageClip | TextClip | ParticleClip | VideoClip | AudioClip | SubtitleClip;
export type VisualClip = ImageClip | TextClip | ParticleClip | VideoClip | SubtitleClip;

export interface Track {
  id: string;
  kind: TrackKind;
  name: string;
  hidden: boolean;
  locked: boolean;
  /** Camada: opacidade e modo de mesclagem aplicados a tudo da faixa. */
  opacity: number;
  blend: BlendMode;
  /** Só para faixas de áudio. */
  role?: AudioRole;
  muted?: boolean;
  volume?: number;
}

export interface CameraTransform { x: number; y: number; zoom: number; rotation: number; shake: number }

export interface Camera {
  transform: CameraTransform;
  keyframes: KeyframeMap;
  /** Frequência do tremor (Hz). */
  shakeSpeed: number;
}

export type TransitionType = 'none' | 'fade' | 'dissolve' | 'slideLeft' | 'slideUp' | 'zoom' | 'wipe' | 'flash';
export interface Transition { type: TransitionType; duration: number }

export interface Scene {
  id: string;
  name: string;
  duration: number;
  background: string;
  clips: Clip[];
  camera: Camera;
  /** Efeitos de ajuste aplicados ao quadro inteiro da cena (após a câmera). */
  effects: Effect[];
  /** Transição de ENTRADA nesta cena (a partir da cena anterior). */
  transition: Transition;
  /** Anotações do diretor/roteiro (Fases 4 e 8). */
  notes?: string;
}

export type ReferenceKind = 'character' | 'scenery' | 'style' | 'object' | 'composition';

export interface AssetReference { kind: ReferenceKind; note: string; sceneId?: string | null; characterId?: string | null }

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
  hasAudio?: boolean;
  /** Imagem usada como referência visual (Fase 7.1). */
  reference?: AssetReference | null;
  /** Origem: importado, gerado por IA (provider), TTS… */
  source?: string;
}

export interface CharacterPose { id: string; name: string; assetId: string }

export interface Character {
  id: string;
  name: string;
  description: string;
  /** Pose padrão / imagem principal. */
  assetId: string | null;
  poses: CharacterPose[];
  expressions: CharacterPose[];
  /** Arquitetura para rigging futuro (Fase 7.2). */
  rig?: { kind: 'none' | 'bones'; bones?: { id: string; parent: string | null; x: number; y: number; rotation: number }[] };
}

export interface ProjectSettings {
  presetId: string;
  width: number;
  height: number;
  fps: number;
}

export interface Marker { id: string; t: number; label: string; color: string }

export interface AiHistoryEntry { id: string; at: string; prompt: string; summary: string; provider: string }

export interface Project {
  format: 'rafa-studio-project';
  version: 3;
  id: string;
  name: string;
  settings: ProjectSettings;
  tracks: Track[];
  scenes: Scene[];
  assets: Asset[];
  assetFolders: string[];
  characters: Character[];
  aiHistory: AiHistoryEntry[];
  /** Marcadores na timeline (tempo global). */
  markers: Marker[];
  createdAt: string;
  savedAt?: string;
  metadata: {
    app: string; appVersion: string; description?: string; tags?: string[]; templateId?: string;
    /** Histórico de versões do formato pelas quais o arquivo passou (migrações). */
    formatHistory?: { version: number; at: string }[];
    /** Resumo gravado ao salvar (para listas e diagnósticos). */
    stats?: { duration: number; scenes: number; clips: number; assets: number };
    modifiedAt?: string;
  };
}
