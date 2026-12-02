// Linguagem de comandos da IA: operações tipadas e serializáveis (JSON) aplicadas ao projeto.
// Tanto o interpretador local quanto um LLM produzem esta mesma lista de operações.
import type { AnimPreset, AudioRole, EffectType, Easing, ParticlePreset, TransitionType } from '../model/types';
import type { CameraPresetId } from '../camera/camera';

/** Cena: número (1 = primeira), 'current' (cena do cursor), 'last', ou '$n' (n-ésima cena criada neste lote). */
export type SceneRef = number | 'current' | 'last' | string;

/** Clipe: id, 'selected', '$n' (n-ésimo clipe criado neste lote), '@rótulo' (clipe criado com `label`) ou um filtro. */
export type ClipRef = string | { type?: string; name?: string; text?: string; scene?: SceneRef; index?: number };

/** Valor absoluto, ou relativo: '+100', '-50', '*1.3'. */
export type NumOrRel = number | string;

export type Op =
  | { op: 'setFormat'; preset: string }
  | { op: 'setProjectName'; name: string }
  | { op: 'addScene'; name?: string; duration?: number; background?: string; notes?: string; at?: 'start' | 'end' | number }
  | { op: 'setScene'; scene: SceneRef; name?: string; duration?: NumOrRel; background?: string; notes?: string }
  | { op: 'deleteScene'; scene: SceneRef }
  | { op: 'duplicateScene'; scene: SceneRef }
  | { op: 'clearProject' }
  | { op: 'addText'; scene?: SceneRef; label?: string; text: string; preset?: string; start?: number; duration?: number; x?: number; y?: number; animIn?: AnimPreset; animOut?: AnimPreset }
  | { op: 'addImage'; scene?: SceneRef; label?: string; asset: string; start?: number; duration?: number; x?: number; y?: number; scale?: number; fit?: 'contain' | 'cover'; animIn?: AnimPreset; background?: boolean }
  | { op: 'addParticles'; scene?: SceneRef; label?: string; preset: ParticlePreset; start?: number; duration?: number; count?: number; behind?: boolean; opacity?: number }
  | { op: 'addAudio'; asset: string; role?: AudioRole; scene?: SceneRef; start?: number; volume?: number }
  | { op: 'setClip'; clip: ClipRef; x?: NumOrRel; y?: NumOrRel; scale?: NumOrRel; rotation?: NumOrRel; opacity?: NumOrRel; start?: NumOrRel; duration?: NumOrRel;
      text?: string; size?: NumOrRel; color?: string; font?: string; weight?: number; animIn?: AnimPreset; animOut?: AnimPreset; volume?: NumOrRel }
  | { op: 'animate'; clip: ClipRef; prop: string; from?: number; to: NumOrRel; start?: number; end?: number; easing?: Easing }
  | { op: 'retime'; clip: ClipRef; duration: number }
  | { op: 'replaceAsset'; clip: ClipRef; asset: string }
  | { op: 'deleteClip'; clip: ClipRef }
  | { op: 'duplicateClip'; clip: ClipRef }
  | { op: 'addEffect'; scene?: SceneRef; clip?: ClipRef; effect: EffectType; params?: Record<string, number | string> }
  | { op: 'removeEffects'; scene?: SceneRef; clip?: ClipRef; effect?: EffectType }
  | { op: 'camera'; scene?: SceneRef; preset: CameraPresetId; focus?: ClipRef; focusUV?: { u: number; v: number }; intensity?: number }
  | { op: 'cameraSpeed'; scene?: SceneRef; factor: number }
  | { op: 'transition'; scene: SceneRef; type: TransitionType; duration?: number }
  | { op: 'captions'; text: string; styleId?: string; from?: number; to?: number; wordsPerCaption?: number }
  | { op: 'setTotalDuration'; seconds: number };

export interface AiPlan {
  ops: Op[];
  /** Resposta curta para o usuário (o que será/foi feito). */
  reply: string;
  /** Ações fora do projeto (não são operações de projeto). */
  actions?: ('undo' | 'redo' | 'export' | 'play')[];
  /** Origem: 'local' (interpretador local) ou id do provider. */
  provider: string;
  /** O chat pede que o pedido seja tratado pelo AI Director (criação de cenas a partir de descrição). */
  route?: 'director';
}

export interface ApplyResult { summary: string[]; createdScenes: string[]; createdClips: string[]; warnings: string[] }
