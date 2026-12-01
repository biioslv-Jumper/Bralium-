// Ações da Fase 3: mídia na timeline (vídeo/áudio), legendas (manual, por roteiro, sincronizadas com a voz, SRT),
// narração (TTS local) e gravação de voz pelo microfone.
import { host } from '../host/host';
import { probeMedia } from '../engine/assets';
import { CAPTION_STYLES } from '../engine/captions';
import { createAudioClip, createSubtitleClip, createTrack, createVideoClip, uid } from '../model/defaults';
import { findClip, round3, sceneAt, sceneStarts, totalDuration } from '../model/project';
import type { Asset, AudioRole, Project, SubtitleClip } from '../model/types';
import { ensureTrack, importFiles, select } from './actions';
import { chunkWords, timeWords } from '../subtitles/timing';
import { parseSrt } from '../subtitles/srt';
export { exportSrt, parseSrt } from '../subtitles/srt';
export { chunkWords, timeWords } from '../subtitles/timing';
import { commit, getState, toast } from './store';

export function audioTrack(p: Project, role: AudioRole): string {
  const t = p.tracks.find((x) => x.kind === 'audio' && x.role === role && !x.locked);
  if (t) return t.id;
  const nt = createTrack('audio', p.tracks.filter((x) => x.kind === 'audio' && x.role === role).length + 1, role);
  p.tracks.push(nt);
  return nt.id;
}

/** Coloca vídeo ou áudio na timeline a partir do cursor. */
export function addMediaToTimeline(assetId: string, role: AudioRole = 'music', at?: number) {
  const s = getState();
  const asset = s.project.assets.find((a) => a.id === assetId);
  if (!asset || asset.kind === 'image') return null;
  let id = '';
  commit(asset.kind === 'video' ? 'Adicionar vídeo' : 'Adicionar áudio', (p) => {
    const t = at ?? s.time;
    const { scene, start, index } = sceneAt(p, t);
    const local = Math.max(0, Math.min(t - start, scene.duration - 0.2));
    const st = local < 0.05 ? 0 : round3(local);
    const srcDur = asset.duration || 5;
    if (asset.kind === 'video') {
      const c = createVideoClip(ensureTrack(p, 'video'), asset, st, round3(Math.min(srcDur, scene.duration - st)));
      scene.clips.push(c);
      id = c.id;
    } else {
      const remaining = totalDuration(p) - sceneStarts(p)[index] - st;
      const c = createAudioClip(audioTrack(p, role), asset, st, round3(Math.max(0.1, Math.min(srcDur, remaining))));
      if (role === 'music') { c.fadeIn = 0.5; c.fadeOut = Math.min(1.5, c.duration / 4); c.volume = 80; }
      scene.clips.push(c);
      id = c.id;
    }
  });
  if (id) select({ clipId: id });
  return id;
}

// ---------------- Legendas ----------------

function captionPosition(p: Project) {
  const { width: W, height: H } = p.settings;
  return Math.round(H > W ? H * 0.2 : H * 0.34);
}

export interface CaptionOptions {
  text: string;
  /** Intervalo global (s). Ignorado quando `audioClipId` é usado. */
  start?: number;
  end?: number;
  /** Sincroniza com os trechos de fala deste clipe de áudio (detecção de silêncio via FFmpeg). */
  audioClipId?: string;
  wordsPerCaption?: number;
  styleId?: string;
  replace?: boolean;
}

/** Cria clipes de legenda com tempos por palavra. Retorna quantas legendas foram criadas. */
export async function generateCaptions(o: CaptionOptions): Promise<number> {
  const s = getState();
  const p = s.project;
  const words = o.text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (!words.length) { toast('Escreva o texto das legendas.'); return 0; }
  let segments: { start: number; end: number }[];
  let rangeStart: number, rangeEnd: number;
  if (o.audioClipId) {
    const f = findClip(p, o.audioClipId);
    if (!f || f.clip.type !== 'audio') { toast('Clipe de áudio não encontrado.'); return 0; }
    const asset = p.assets.find((a) => a.id === (f.clip as { assetId: string }).assetId)!;
    const g0 = f.sceneStart + f.clip.start;
    rangeStart = g0; rangeEnd = g0 + f.clip.duration;
    try {
      const info = await host.detectSpeech(s.assetsDir, asset.file);
      const trimIn = f.clip.trimIn;
      segments = info.speech
        .map((x) => ({ start: x.start - trimIn + g0, end: x.end - trimIn + g0 }))
        .map((x) => ({ start: Math.max(rangeStart, x.start), end: Math.min(rangeEnd, x.end) }))
        .filter((x) => x.end - x.start > 0.05);
      if (!segments.length) segments = [{ start: rangeStart, end: rangeEnd }];
    } catch (e) {
      toast('Não foi possível analisar o áudio; tempos distribuídos uniformemente. ' + (e as Error).message, 'error');
      segments = [{ start: rangeStart, end: rangeEnd }];
    }
  } else {
    rangeStart = o.start ?? 0;
    rangeEnd = o.end ?? totalDuration(p);
    segments = [{ start: rangeStart, end: rangeEnd }];
  }
  const timed = timeWords(words, segments);
  const chunks = chunkWords(timed, o.wordsPerCaption || 4);
  const style = CAPTION_STYLES.find((x) => x.id === (o.styleId || 'shorts')) || CAPTION_STYLES[2];
  let created = 0;
  commit('Gerar legendas', (pr) => {
    const track = ensureTrack(pr, 'subtitle');
    const starts = sceneStarts(pr);
    if (o.replace) for (const sc of pr.scenes) sc.clips = sc.clips.filter((c) => !(c.type === 'subtitle' && (starts[pr.scenes.indexOf(sc)] + c.start) >= rangeStart - 1e-6 && (starts[pr.scenes.indexOf(sc)] + c.start) < rangeEnd));
    chunks.forEach((ch, i) => {
      const gs = ch[0].start;
      const next = chunks[i + 1]?.[0].start;
      let ge = ch[ch.length - 1].end;
      if (next != null && next - ge < 0.35) ge = next; // sem "piscadas" entre legendas
      const { scene, index } = sceneAt(pr, gs + 1e-6);
      const ls = round3(gs - starts[index]);
      const dur = round3(Math.max(0.2, Math.min(ge - gs, scene.duration - ls)));
      if (dur < 0.1) return;
      const c = createSubtitleClip(track, ls, dur, ch.map((w) => w.text).join(' '), style.style, style.id);
      c.captionAnim = style.anim;
      c.highlightColor = style.highlight;
      c.transform.y = captionPosition(pr);
      c.words = ch.map((w) => ({ text: w.text, start: round3(Math.max(0, w.start - gs)), end: round3(Math.min(dur, w.end - gs)) }));
      scene.clips.push(c);
      created++;
    });
  });
  toast(`${created} legenda(s) criada(s)`, 'success');
  return created;
}

export function addCaption(text = 'Legenda', duration = 2) {
  const s = getState();
  let id = '';
  commit('Adicionar legenda', (p) => {
    const { scene, start } = sceneAt(p, s.time);
    const st = round3(Math.max(0, Math.min(s.time - start, scene.duration - 0.3)));
    const style = CAPTION_STYLES.find((x) => x.id === 'shorts')!;
    const c = createSubtitleClip(ensureTrack(p, 'subtitle'), st, round3(Math.min(duration, scene.duration - st)), text, style.style, style.id);
    c.transform.y = captionPosition(p);
    c.highlightColor = style.highlight;
    c.captionAnim = style.anim;
    scene.clips.push(c);
    id = c.id;
  });
  select({ clipId: id });
}

export function applyCaptionStyle(clipIds: string[], styleId: string) {
  const style = CAPTION_STYLES.find((x) => x.id === styleId);
  if (!style) return;
  commit('Estilo de legenda', (p) => {
    for (const id of clipIds) {
      const c = findClip(p, id)?.clip as SubtitleClip | undefined;
      if (!c || c.type !== 'subtitle') continue;
      c.style = { ...c.style, ...style.style };
      c.captionStyle = style.id;
      c.captionAnim = style.anim;
      c.highlightColor = style.highlight;
    }
  });
}

export function importSrt(text: string) {
  const items = parseSrt(text);
  if (!items.length) { toast('Arquivo SRT sem legendas válidas.', 'error'); return 0; }
  let n = 0;
  commit('Importar SRT', (p) => {
    const track = ensureTrack(p, 'subtitle');
    const starts = sceneStarts(p);
    const total = totalDuration(p);
    const style = CAPTION_STYLES.find((x) => x.id === 'classico')!;
    for (const it of items) {
      if (it.start >= total) continue;
      const { scene, index } = sceneAt(p, it.start + 1e-6);
      const ls = round3(it.start - starts[index]);
      const dur = round3(Math.min(it.end - it.start, scene.duration - ls));
      if (dur < 0.1) continue;
      const c = createSubtitleClip(track, ls, dur, it.text, style.style, style.id);
      c.captionAnim = 'none';
      c.transform.y = captionPosition(p);
      scene.clips.push(c);
      n++;
    }
  });
  toast(`${n} legenda(s) importada(s) do SRT`, 'success');
  return n;
}

// ---------------- Narração (TTS) e gravação ----------------

export interface VoiceOptions { text: string; voice?: string; rate: number; pitch: number; volume: number; withCaptions: boolean; captionStyle?: string }

export async function generateVoice(o: VoiceOptions): Promise<string | null> {
  const s = getState();
  try {
    const r = await host.ttsSynthesize({ assetsDir: s.assetsDir, text: o.text, voice: o.voice, rate: o.rate, pitch: o.pitch, volume: o.volume });
    const meta = await probeMedia(host.assetUrl(s.assetsDir, r.file), 'audio');
    const asset: Asset = { id: uid('ast_'), name: 'Narração — ' + o.text.slice(0, 30), file: r.file, kind: 'audio', mime: 'audio/wav', size: r.size, folder: '', source: 'tts:' + r.engine, ...meta };
    commit('Adicionar narração', (p) => { p.assets.push(asset); });
    const clipId = addMediaToTimeline(asset.id, 'voice');
    if (clipId && o.withCaptions) await generateCaptions({ text: o.text, audioClipId: clipId, styleId: o.captionStyle || 'shorts' });
    return clipId;
  } catch (e) {
    toast('Narração: ' + (e as Error).message, 'error', 8000);
    return null;
  }
}

let recorder: MediaRecorder | null = null;
let chunks: Blob[] = [];

export async function startRecording(): Promise<boolean> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    chunks = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    recorder.start(250);
    return true;
  } catch (e) {
    toast('Microfone indisponível: ' + (e as Error).message, 'error', 6000);
    return false;
  }
}

export function isRecording() { return recorder?.state === 'recording'; }

/** Para a gravação, importa o arquivo e coloca na faixa de voz. */
export async function stopRecording(): Promise<string | null> {
  if (!recorder) return null;
  const r = recorder;
  await new Promise<void>((res) => { r.onstop = () => res(); r.stop(); });
  r.stream.getTracks().forEach((t) => t.stop());
  recorder = null;
  const type = r.mimeType || 'audio/webm';
  const ext = type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'm4a' : 'weba';
  const file = new File(chunks, `gravacao-${new Date().toISOString().slice(11, 19).replace(/:/g, '')}.${ext}`, { type });
  const added = await importFiles([file]);
  if (!added.length) return null;
  return addMediaToTimeline(added[0].id, 'voice');
}
