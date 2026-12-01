// Estado global do editor com histórico (Desfazer/Refazer) baseado em snapshots do projeto.
import { useSyncExternalStore } from 'react';
import { createProject } from '../model/defaults';
import type { Project } from '../model/types';

export type PanelId = 'scenes' | 'assets' | 'text' | 'camera' | 'effects' | 'particles' | 'audio' | 'captions' | 'ai' | 'chat' | 'characters' | 'shorts' | 'autoedit' | 'templates' | 'system';

export interface Selection {
  clipId: string | null;
  sceneId: string | null;
  assetId: string | null;
  /** Câmera da cena selecionada. */
  cameraSceneId: string | null;
  /** Camada (faixa) selecionada. */
  trackId: string | null;
  /** Keyframe(s) selecionados: dono ('clip:<id>' | 'cam:<sceneId>') e tempo local. */
  key: { owner: string; t: number } | null;
}

export type Modal =
  | null
  | { kind: 'export' }
  | { kind: 'queue' }
  | { kind: 'settings'; tab?: string }
  | { kind: 'about' }
  | { kind: 'open' }
  | { kind: 'saveAs' }
  | { kind: 'new' }
  | { kind: 'recovery'; data: { json: Project; path: string | null; assetsDir: string; writtenAt?: number } }
  | { kind: 'confirm'; title: string; message: string; confirmLabel: string; onConfirm: () => void };

export interface ChatMessage { id: number; role: 'user' | 'assistant'; text: string; provider?: string; changed?: boolean; warnings?: string[]; at: number; depthBefore?: number }

export interface Toast { id: number; text: string; kind: 'info' | 'error' | 'success'; expires?: number }

export interface EditorState {
  project: Project;
  projectPath: string | null;
  assetsDir: string;
  selection: Selection;
  previewQuality: 'auto' | 'high' | 'medium' | 'low';
  /** Imagem de referência sobreposta na prévia (não sai na exportação). */
  refOverlay: { assetId: string; opacity: number } | null;
  time: number;
  playing: boolean;
  dirty: boolean;
  savedAt: number | null;
  lastChangeAt: number;
  panel: PanelId;
  zoom: number;
  toasts: Toast[];
  modal: Modal;
  canUndo: boolean;
  canRedo: boolean;
  ready: boolean;
  layout: 'classic' | 'studio';
  notifications: { id: number; text: string; kind: Toast['kind']; at: number; read: boolean }[];
  /** Tamanho do histórico de desfazer (para 'voltar até aqui' no chat). */
  historyDepth: number;
  chat: ChatMessage[];
  aiBusy: boolean;
  settings: any;
}

const HISTORY_LIMIT = 150;
let past: { project: Project; label: string }[] = [];
let future: { project: Project; label: string }[] = [];
let lastMergeKey: string | null = null;

let state: EditorState = {
  project: createProject(),
  projectPath: null,
  assetsDir: '',
  selection: { clipId: null, sceneId: null, assetId: null, cameraSceneId: null, trackId: null, key: null },
  previewQuality: 'auto',
  refOverlay: null,
  time: 0,
  playing: false,
  dirty: false,
  savedAt: null,
  lastChangeAt: 0,
  panel: 'scenes',
  zoom: 60,
  toasts: [],
  modal: null,
  canUndo: false,
  canRedo: false,
  ready: false,
  layout: 'classic',
  notifications: [],
  historyDepth: 0,
  chat: [],
  aiBusy: false,
  settings: null,
};

const listeners = new Set<() => void>();

export function getState() { return state; }

export function setState(patch: Partial<EditorState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore<T>(sel: (s: EditorState) => T): T {
  return useSyncExternalStore(subscribe, () => sel(state), () => sel(state));
}

/**
 * Aplica uma alteração ao projeto registrando no histórico.
 * `merge`: alterações seguidas com a mesma chave (ex.: arrastar) viram um único passo de desfazer.
 */
export function commit(label: string, fn: (draft: Project) => void, opts: { merge?: string } = {}) {
  const draft = structuredClone(state.project);
  fn(draft);
  if (!(opts.merge && opts.merge === lastMergeKey)) {
    past.push({ project: state.project, label });
    if (past.length > HISTORY_LIMIT) past.shift();
  }
  lastMergeKey = opts.merge || null;
  future = [];
  setState({ project: draft, dirty: true, lastChangeAt: Date.now(), canUndo: past.length > 0, canRedo: false, historyDepth: past.length });
}

export function endMerge() { lastMergeKey = null; }

export function undo() {
  const prev = past.pop();
  if (!prev) return null;
  future.push({ project: state.project, label: prev.label });
  lastMergeKey = null;
  setState({ project: prev.project, dirty: true, lastChangeAt: Date.now(), canUndo: past.length > 0, canRedo: true, historyDepth: past.length });
  return prev.label;
}

export function redo() {
  const next = future.pop();
  if (!next) return null;
  past.push({ project: state.project, label: next.label });
  lastMergeKey = null;
  setState({ project: next.project, dirty: true, lastChangeAt: Date.now(), canUndo: true, canRedo: future.length > 0, historyDepth: past.length });
  return next.label;
}

export function resetHistory() {
  past = [];
  future = [];
  lastMergeKey = null;
  setState({ canUndo: false, canRedo: false, historyDepth: 0 });
}

/** Rótulos do histórico (mais recente por último) — usado pela lista de ações da IA. */
export function historyLabels() { return past.map((p) => p.label); }

/** Desfaz até o histórico ter `depth` passos. */
export function undoTo(depth: number) {
  let n = 0;
  while (past.length > depth && undo()) n++;
  return n;
}

let toastId = 1;
export function toast(text: string, kind: Toast['kind'] = 'info', ms = 3500) {
  const t = { id: toastId++, text, kind, expires: Date.now() + ms };
  setState({ toasts: [...state.toasts, t].slice(-4), notifications: [{ id: t.id, text, kind, at: Date.now(), read: false }, ...state.notifications].slice(0, 200) });
  setTimeout(pruneToasts, ms + 20);
}

/** Remove avisos vencidos (também chamado periodicamente, caso algum temporizador se perca). */
export function pruneToasts() {
  const now = Date.now();
  if (state.toasts.some((x) => (x.expires || 0) <= now)) setState({ toasts: state.toasts.filter((x) => (x.expires || 0) > now) });
}
