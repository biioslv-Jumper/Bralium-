// Camada de "host": separa a interface (React) do sistema local.
// Electron usa IPC; o modo navegador usa o servidor local (web/server.js). Ambos chamam core/service.js.
import type { Project } from '../model/types';
import { browserHost } from './browserHost';

export interface SystemInfo {
  platform: string; cpu: string; cores: number; ramTotalMB: number; ramFreeMB: number;
  gpu: string | null; vramMB: number | null; gpuSource: string | null;
  ffmpeg: { found: boolean; path: string | null; version: string | null; hasX264: boolean; help?: string };
  disk?: { freeMB: number; totalMB: number } | null;
  electronGpu?: string | null;
}

export interface SpeechInfo { duration: number; speech: { start: number; end: number }[]; silences: { start: number; end: number }[] }

export interface ExportHistoryEntry {
  id: string; name: string; outPath?: string; status: 'done' | 'error' | 'cancelled'; error?: string;
  width: number; height: number; fps: number; duration: number; size?: number; startedAt: string; finishedAt: string; seconds?: number;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AppSettings = any;

export interface PluginInfo {
  id: string; name: string; version: string; description: string; source: string; enabled: boolean; error: string | null;
  contributes: {
    effects: { type: string; label: string; params: any[]; filters: { fn: string; value: string }[]; tint: { colorParam: string | null; color: string; amountParam: string | null; blend: string } | null }[];
    templates: { id: string; label: string; emoji: string; description: string; duration: number; fields: { key: string; label: string; default: string }[]; ops: any[] }[];
    textPresets: { id: string; label: string; style: any }[];
    captionStyles: { id: string; label: string; style: any; highlight: string; anim: string }[];
    exportPresets: { id: string; label: string; ext: string; args: string[]; audio: boolean }[];
  };
}

export interface RecoveryData { json: Project; path: string | null; assetsDir: string; writtenAt?: number }

export interface Host {
  kind: 'electron' | 'web' | 'browser';
  nativeDialogs: boolean;
  newWorkspace(): Promise<{ assetsDir: string }>;
  importAsset(assetsDir: string, name: string, bytes: ArrayBuffer): Promise<{ file: string; size: number }>;
  assetUrl(assetsDir: string, file: string): string;
  saveProject(path: string, json: Project, assetsDir: string): Promise<{ path: string; assetsDir: string; savedAt: string }>;
  openProject(path: string): Promise<{ project: Project; path: string; assetsDir: string; missing: string[] }>;
  listProjects(): Promise<{ name: string; path: string; mtime: number }[]>;
  defaultPaths(): Promise<{ projects: string; exports: string; base: string; plugins: string }>;
  pickSavePath(suggestedName: string): Promise<string | null>;
  pickOpenPath(): Promise<string | null>;
  pickExportPath(suggestedName: string): Promise<string | null>;
  writeRecovery(data: RecoveryData): Promise<unknown>;
  readRecovery(): Promise<RecoveryData | null>;
  clearRecovery(): Promise<unknown>;
  exportBegin(opts: { name: string; outPath?: string; width: number; height: number; fps: number; totalFrames: number; quality: string; presetId?: string }): Promise<{ jobId: string; outPath: string; encoder: string }>;
  exportFrame(jobId: string, bytes: ArrayBuffer): Promise<unknown>;
  exportEnd(jobId: string): Promise<{ outPath: string; size: number; frames: number }>;
  exportCancel(jobId: string): Promise<unknown>;
  exportAudio(jobId: string, wav: ArrayBuffer): Promise<unknown>;
  exportHistory(): Promise<ExportHistoryEntry[]>;
  addExportHistory(e: ExportHistoryEntry): Promise<ExportHistoryEntry[]>;
  clearExportHistory(): Promise<unknown>;
  convertAsset(assetsDir: string, file: string, kind: 'video' | 'audio'): Promise<{ file: string; size: number }>;
  detectSpeech(assetsDir: string, file: string, opts?: { noiseDb?: number; minSilence?: number }): Promise<SpeechInfo>;
  audioEnergy(assetsDir: string, file: string, windowSec?: number): Promise<{ windowSec: number; values: number[] }>;
  ttsVoices(): Promise<{ engine: string | null; voices: { id: string; name: string; lang: string }[]; help?: string }>;
  ttsSynthesize(o: { assetsDir: string; text: string; voice?: string; rate: number; pitch: number; volume: number }): Promise<{ file: string; size: number; engine: string }>;
  getSettings(): Promise<AppSettings>;
  updateSettings(patch: unknown): Promise<AppSettings>;
  aiChat(o: { provider: string; system: string; messages: { role: 'user' | 'assistant'; content: string }[]; json?: boolean }): Promise<string>;
  aiImage(o: { provider: string; prompt: string; aspect?: string; assetsDir: string }): Promise<{ file: string; size: number }>;
  aiTts(o: { provider: string; text: string; voice?: string; assetsDir: string }): Promise<{ file: string; size: number; engine: string }>;
  aiTranscribe(o: { provider: string; assetsDir: string; file: string; language?: string }): Promise<{ text: string; words: { text: string; start: number; end: number }[] }>;
  libraryList(kind: 'characters' | 'templates'): Promise<{ id: string; name: string; description: string; savedAt: string; fields: { key: string; label: string }[] }[]>;
  librarySave(o: { kind: 'characters' | 'templates'; item: unknown; assets: unknown[]; assetsDir: string }): Promise<{ id: string }>;
  libraryLoad(o: { kind: 'characters' | 'templates'; id: string; assetsDir: string }): Promise<any>;
  libraryRemove(o: { kind: 'characters' | 'templates'; id: string }): Promise<unknown>;
  pluginsList(): Promise<PluginInfo[]>;
  pluginsSetEnabled(o: { id: string; enabled: boolean }): Promise<PluginInfo[]>;
  log(o: { level: 'info' | 'warn' | 'error'; source?: string; message: string; extra?: unknown }): Promise<unknown>;
  logsTail(o?: { limit?: number }): Promise<{ t: string; level: string; source: string; message: string; extra?: unknown }[]>;
  diagnostics(): Promise<any>;
  revealFile(path: string): Promise<boolean>;
  systemInfo(): Promise<SystemInfo>;
  setDirty(dirty: boolean): void;
}

declare global {
  interface Window {
    rafaNative?: { invoke: (channel: string, ...args: unknown[]) => Promise<any>; platform: string };
  }
}

function joinPath(dir: string, file: string) {
  const sep = dir.includes('\\') && !dir.includes('/') ? '\\' : '/';
  return dir.replace(/[\\/]+$/, '') + sep + file;
}

function electronHost(): Host {
  const n = window.rafaNative!;
  const svc = (fn: string, arg?: unknown) => n.invoke('service', fn, arg);
  return {
    kind: 'electron',
    nativeDialogs: true,
    newWorkspace: () => svc('newWorkspace'),
    importAsset: (assetsDir, name, bytes) => svc('importAsset', { assetsDir, name, bytes: new Uint8Array(bytes) }),
    assetUrl: (assetsDir, file) => 'rafa://asset/?p=' + encodeURIComponent(joinPath(assetsDir, file)),
    saveProject: (path, json, assetsDir) => svc('saveProject', { path, json, assetsDir }),
    openProject: (path) => svc('openProject', { path }),
    listProjects: () => svc('listProjects'),
    defaultPaths: () => svc('defaultPaths'),
    pickSavePath: (name) => n.invoke('dialog:saveProject', name),
    pickOpenPath: () => n.invoke('dialog:openProject'),
    pickExportPath: (name) => n.invoke('dialog:export', name),
    writeRecovery: (d) => svc('writeRecovery', d),
    readRecovery: () => svc('readRecovery'),
    clearRecovery: () => svc('clearRecovery'),
    exportBegin: (o) => svc('exportBegin', o),
    exportFrame: (jobId, bytes) => n.invoke('export:frame', jobId, new Uint8Array(bytes)),
    exportEnd: (jobId) => svc('exportEnd', jobId),
    exportCancel: (jobId) => svc('exportCancel', jobId),
    exportAudio: (jobId, wav) => n.invoke('export:audio', jobId, new Uint8Array(wav)),
    exportHistory: () => svc('exportHistory'),
    addExportHistory: (e) => svc('addExportHistory', e),
    clearExportHistory: () => svc('clearExportHistory'),
    convertAsset: (assetsDir, file, kind) => svc('convertAsset', { assetsDir, file, kind }),
    detectSpeech: (assetsDir, file, o) => svc('detectSpeech', { assetsDir, file, ...(o || {}) }),
    audioEnergy: (assetsDir, file, windowSec) => svc('audioEnergy', { assetsDir, file, windowSec }),
    ttsVoices: () => svc('ttsVoices'),
    ttsSynthesize: (o) => svc('ttsSynthesize', o),
    getSettings: () => svc('getSettings'),
    updateSettings: (patch) => svc('updateSettings', patch),
    aiChat: (o) => svc('aiChat', o),
    aiImage: (o) => svc('aiImage', o),
    aiTts: (o) => svc('aiTts', o),
    aiTranscribe: (o) => svc('aiTranscribe', o),
    libraryList: (kind) => svc('libraryList', { kind }),
    librarySave: (o) => svc('librarySave', o),
    libraryLoad: (o) => svc('libraryLoad', o),
    libraryRemove: (o) => svc('libraryRemove', o),
    pluginsList: () => svc('pluginsList'),
    pluginsSetEnabled: (o) => svc('pluginsSetEnabled', o),
    log: (o) => svc('log', o),
    logsTail: (o) => svc('logsTail', o || {}),
    diagnostics: () => svc('diagnostics'),
    revealFile: (p) => n.invoke('shell:reveal', p),
    systemInfo: () => n.invoke('system:info'),
    setDirty: (d) => { n.invoke('app:setDirty', d); },
  };
}

function webHost(): Host {
  async function call(fn: string, arg?: unknown) {
    const r = await fetch('/api/' + fn, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(arg ?? null) });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || r.statusText);
    return j.result;
  }
  async function raw(fn: string, q: Record<string, string>, bytes: ArrayBuffer) {
    const r = await fetch('/api/' + fn + '?' + new URLSearchParams(q), { method: 'POST', body: bytes });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error || r.statusText);
    return j.result;
  }
  return {
    kind: 'web',
    nativeDialogs: false,
    newWorkspace: () => call('newWorkspace'),
    importAsset: (assetsDir, name, bytes) => raw('importAsset', { assetsDir, name }, bytes),
    assetUrl: (assetsDir, file) => '/asset?p=' + encodeURIComponent(joinPath(assetsDir, file)),
    saveProject: (path, json, assetsDir) => call('saveProject', { path, json, assetsDir }),
    openProject: (path) => call('openProject', { path }),
    listProjects: () => call('listProjects'),
    defaultPaths: () => call('defaultPaths'),
    pickSavePath: async () => null,
    pickOpenPath: async () => null,
    pickExportPath: async () => null,
    writeRecovery: (d) => call('writeRecovery', d),
    readRecovery: () => call('readRecovery'),
    clearRecovery: () => call('clearRecovery'),
    exportBegin: (o) => call('exportBegin', o),
    exportFrame: (jobId, bytes) => raw('exportFrame', { jobId }, bytes),
    exportEnd: (jobId) => call('exportEnd', jobId),
    exportCancel: (jobId) => call('exportCancel', jobId),
    exportAudio: (jobId, wav) => raw('exportAudio', { jobId }, wav),
    exportHistory: () => call('exportHistory'),
    addExportHistory: (e) => call('addExportHistory', e),
    clearExportHistory: () => call('clearExportHistory'),
    convertAsset: (assetsDir, file, kind) => call('convertAsset', { assetsDir, file, kind }),
    detectSpeech: (assetsDir, file, o) => call('detectSpeech', { assetsDir, file, ...(o || {}) }),
    audioEnergy: (assetsDir, file, windowSec) => call('audioEnergy', { assetsDir, file, windowSec }),
    ttsVoices: () => call('ttsVoices'),
    ttsSynthesize: (o) => call('ttsSynthesize', o),
    getSettings: () => call('getSettings'),
    updateSettings: (patch) => call('updateSettings', patch),
    aiChat: (o) => call('aiChat', o),
    aiImage: (o) => call('aiImage', o),
    aiTts: (o) => call('aiTts', o),
    aiTranscribe: (o) => call('aiTranscribe', o),
    libraryList: (kind) => call('libraryList', { kind }),
    librarySave: (o) => call('librarySave', o),
    libraryLoad: (o) => call('libraryLoad', o),
    libraryRemove: (o) => call('libraryRemove', o),
    pluginsList: () => call('pluginsList'),
    pluginsSetEnabled: (o) => call('pluginsSetEnabled', o),
    log: (o) => call('log', o),
    logsTail: (o) => call('logsTail', o || {}),
    diagnostics: () => call('diagnostics'),
    revealFile: (p) => call('revealFile', p),
    systemInfo: () => call('systemInfo'),
    setDirty: () => {},
  };
}

declare const __RAFA_TARGET__: string;

/** Electron (desktop) → IPC; modo navegador local → servidor 127.0.0.1; build "browser" (celular/Vercel) → tudo no aparelho. */
export const host: Host = typeof window !== 'undefined' && window.rafaNative ? electronHost()
  : (typeof __RAFA_TARGET__ !== 'undefined' && __RAFA_TARGET__ === 'browser') ? browserHost() : webHost();
export { joinPath };
