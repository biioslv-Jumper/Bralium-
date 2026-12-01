// Fila de exportação: os trabalhos rodam um por vez, com progresso, tempo estimado, cancelamento e histórico.
import { useSyncExternalStore } from 'react';
import { host, ExportHistoryEntry } from '../host/host';
import { totalDuration } from '../model/project';
import type { Project } from '../model/types';
import { exportVideo, ExportOptions, ExportProgress, ExportResult } from './exportVideo';

export interface QueueJob {
  id: string;
  name: string;
  project: Project;
  assetsDir: string;
  options: ExportOptions;
  status: 'queued' | 'running' | 'done' | 'error' | 'cancelled';
  progress: ExportProgress | null;
  result?: ExportResult;
  error?: string;
  addedAt: number;
  startedAt?: number;
  finishedAt?: number;
  cancel: boolean;
}

let jobs: QueueJob[] = [];
let history: ExportHistoryEntry[] = [];
const listeners = new Set<() => void>();
let running = false;
let version = 0;

function emit() { version++; listeners.forEach((l) => l()); }
export function subscribeQueue(l: () => void) { listeners.add(l); return () => listeners.delete(l); }
export function getJobs() { return jobs; }
export function getHistory() { return history; }
export function useQueue() {
  useSyncExternalStore(subscribeQueue, () => version);
  return { jobs, history };
}

export async function loadHistory() { try { history = await host.exportHistory(); emit(); } catch { /* sem histórico */ } }

/** Adiciona à fila. O projeto é copiado: editar depois não altera o que está sendo exportado. */
export function enqueue(project: Project, assetsDir: string, options: ExportOptions): QueueJob {
  const job: QueueJob = {
    id: Math.random().toString(36).slice(2, 9), name: options.name, project: structuredClone(project), assetsDir, options,
    status: 'queued', progress: null, addedAt: Date.now(), cancel: false,
  };
  jobs = [...jobs, job];
  emit();
  pump();
  return job;
}

export function cancelJob(id: string) {
  const j = jobs.find((x) => x.id === id);
  if (!j) return;
  if (j.status === 'queued') { j.status = 'cancelled'; j.finishedAt = Date.now(); record(j); }
  else if (j.status === 'running') j.cancel = true;
  emit();
}

export function clearFinished() { jobs = jobs.filter((j) => j.status === 'queued' || j.status === 'running'); emit(); }

export function waitFor(id: string): Promise<QueueJob> {
  return new Promise((resolve) => {
    const check = () => {
      const j = jobs.find((x) => x.id === id);
      if (j && (j.status === 'done' || j.status === 'error' || j.status === 'cancelled')) { off(); resolve(j); }
    };
    const off = subscribeQueue(check);
    check();
  });
}

async function record(j: QueueJob) {
  const p = j.project.settings;
  const entry: ExportHistoryEntry = {
    id: j.id, name: j.name, outPath: j.result?.outPath, status: j.status === 'done' ? 'done' : j.status === 'cancelled' ? 'cancelled' : 'error', error: j.error,
    width: j.result?.width || Math.round(p.width * j.options.resolution), height: j.result?.height || Math.round(p.height * j.options.resolution), fps: p.fps,
    duration: totalDuration(j.project), size: j.result?.size, startedAt: new Date(j.startedAt || j.addedAt).toISOString(), finishedAt: new Date(j.finishedAt || Date.now()).toISOString(),
    seconds: j.result?.seconds,
  };
  try { history = await host.addExportHistory(entry); } catch { history = [entry, ...history]; }
  emit();
}

async function pump() {
  if (running) return;
  const j = jobs.find((x) => x.status === 'queued');
  if (!j) return;
  running = true;
  j.status = 'running';
  j.startedAt = Date.now();
  emit();
  try {
    const r = await exportVideo(j.project, j.assetsDir, j.options, (p) => { j.progress = p; emit(); }, () => j.cancel);
    if (r) { j.status = 'done'; j.result = r; } else j.status = 'cancelled';
  } catch (e) {
    j.status = 'error';
    j.error = e instanceof Error ? e.message : String(e);
  }
  j.finishedAt = Date.now();
  running = false;
  emit();
  await record(j);
  pump();
}
