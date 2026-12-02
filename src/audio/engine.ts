// Motor de áudio da prévia: decodifica arquivos, calcula waveform e toca a mixagem sincronizada com a timeline.
import { host } from '../host/host';
import type { Asset, Project } from '../model/types';
import { audioEvents, AudioEvent, gainCurve } from './mix';

type Entry = { promise: Promise<AudioBuffer | null>; buffer: AudioBuffer | null; peaks: Float32Array | null; failed: boolean };

let ctx: AudioContext | null = null;
const cache = new Map<string, Entry>();
const MAX_AUDIO_SECONDS = 60 * 60; // ~1 h de áudio decodificado em memória

function evictAudio(keep: string) {
  let total = 0;
  for (const e of cache.values()) total += e.buffer?.duration || 0;
  for (const [k, e] of cache) { if (total <= MAX_AUDIO_SECONDS) break; if (k !== keep) { total -= e.buffer?.duration || 0; cache.delete(k); } }
}
const listeners = new Set<() => void>();
let playing: { sources: AudioBufferSourceNode[]; ctxStart: number; from: number } | null = null;
let master: GainNode | null = null;
let masterVolume = 1;

/** Volume geral da prévia (Configurações → Áudio). Não afeta a exportação. */
export function setMasterVolume(v: number) { masterVolume = Math.max(0, Math.min(2, v)); if (master) master.gain.value = masterVolume; }
function masterNode(c: AudioContext) { if (!master) { master = c.createGain(); master.connect(c.destination); } master.gain.value = masterVolume; return master; }

export function onAudioLoaded(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }

export function audioContext(): AudioContext {
  if (!ctx) ctx = new AudioContext({ latencyHint: 'interactive' });
  return ctx;
}

const PEAKS_PER_SEC = 100;

function computePeaks(buf: AudioBuffer): Float32Array {
  const n = Math.ceil(buf.duration * PEAKS_PER_SEC);
  const out = new Float32Array(n);
  const step = buf.sampleRate / PEAKS_PER_SEC;
  for (let ch = 0; ch < buf.numberOfChannels; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < n; i++) {
      let m = 0;
      const a = Math.floor(i * step), b = Math.min(d.length, Math.floor((i + 1) * step));
      for (let j = a; j < b; j += 4) { const v = Math.abs(d[j]); if (v > m) m = v; }
      if (m > out[i]) out[i] = m;
    }
  }
  return out;
}

/** Decodifica (uma vez) o áudio de um asset. Vídeos sem trilha de áudio retornam null. */
export function loadAudio(url: string): Entry {
  let e = cache.get(url);
  if (e) return e;
  const entry: Entry = { buffer: null, peaks: null, failed: false, promise: Promise.resolve(null) };
  entry.promise = (async () => {
    try {
      const data = await (await fetch(url)).arrayBuffer();
      const buf = await audioContext().decodeAudioData(data);
      entry.buffer = buf;
      entry.peaks = computePeaks(buf);
      evictAudio(url);
      return buf;
    } catch {
      entry.failed = true;
      return null;
    } finally {
      listeners.forEach((l) => l());
    }
  })();
  cache.set(url, entry);
  return entry;
}

export function assetAudioUrl(assetsDir: string, a: Asset) { return host.assetUrl(assetsDir, a.file); }

export function peaksFor(assetsDir: string, a: Asset): Float32Array | null {
  return loadAudio(assetAudioUrl(assetsDir, a)).peaks;
}

export { PEAKS_PER_SEC };

/** Pré-carrega todos os áudios usados (evita atraso ao dar play). */
export async function preloadProjectAudio(p: Project, assetsDir: string) {
  const ids = new Set(audioEvents(p).map((e) => e.assetId));
  const list = p.assets.filter((a) => ids.has(a.id));
  return Promise.all(list.map((a) => loadAudio(assetAudioUrl(assetsDir, a)).promise));
}

function schedule(c: BaseAudioContext, ev: AudioEvent, buf: AudioBuffer, from: number, when0: number, dest: AudioNode): AudioBufferSourceNode | null {
  const end = ev.globalStart + ev.duration;
  if (end <= from) return null;
  const startLt = Math.max(0, from - ev.globalStart);
  const offset = ev.offset + startLt * ev.rate;
  if (offset >= buf.duration) return null;
  const dur = Math.min(ev.duration - startLt, (buf.duration - offset) / ev.rate);
  if (dur <= 0.001) return null;
  const when = when0 + Math.max(0, ev.globalStart - from);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = ev.rate;
  const g = c.createGain();
  g.gain.setValueAtTime(ev.gain(startLt), when);
  if (dur > 0.02) g.gain.setValueCurveAtTime(gainCurve(ev, startLt, startLt + dur), when, dur);
  src.connect(g).connect(dest);
  src.start(when, offset, dur);
  return src;
}

/** Começa a tocar a mixagem a partir do tempo `from`. Retorna o relógio do áudio. */
export async function startPlayback(p: Project, assetsDir: string, from: number) {
  stopPlayback();
  const c = audioContext();
  if (c.state === 'suspended') await c.resume().catch(() => {});
  const events = audioEvents(p);
  const sources: AudioBufferSourceNode[] = [];
  const when0 = c.currentTime + 0.05;
  for (const ev of events) {
    const a = p.assets.find((x) => x.id === ev.assetId);
    if (!a) continue;
    const e = loadAudio(assetAudioUrl(assetsDir, a));
    if (!e.buffer) continue; // ainda carregando: será ignorado nesta reprodução
    const s = schedule(c, ev, e.buffer, from, when0, masterNode(c));
    if (s) sources.push(s);
  }
  playing = { sources, ctxStart: when0, from };
  // Sem áudio no projeto, ou com o áudio "congelado" (no iPhone o contexto pode ficar suspenso/interrompido
  // no modo silencioso), o relógio passa a ser o do sistema: a prévia nunca trava.
  const w0 = performance.now(), a0 = c.currentTime;
  let wall = sources.length === 0;
  return {
    now: () => {
      const elapsed = (performance.now() - w0) / 1000;
      if (!wall && elapsed > 0.35 && c.currentTime - a0 < elapsed * 0.25) wall = true;
      return wall ? from + elapsed : from + Math.max(0, c.currentTime - when0);
    },
  };
}

export function stopPlayback() {
  if (!playing) return;
  for (const s of playing.sources) { try { s.stop(); } catch { /* já parou */ } }
  playing = null;
}

/** Mixagem completa offline (exportação). */
export async function renderMixdown(p: Project, assetsDir: string, duration: number, sampleRate = 48000): Promise<AudioBuffer | null> {
  const events = audioEvents(p);
  if (!events.length) return null;
  await preloadProjectAudio(p, assetsDir);
  const oc = new OfflineAudioContext(2, Math.max(1, Math.ceil(duration * sampleRate)), sampleRate);
  let n = 0;
  for (const ev of events) {
    const a = p.assets.find((x) => x.id === ev.assetId);
    if (!a) continue;
    const e = loadAudio(assetAudioUrl(assetsDir, a));
    if (!e.buffer) continue;
    if (schedule(oc, ev, e.buffer, 0, 0, oc.destination)) n++;
  }
  if (!n) return null;
  return oc.startRendering();
}
