// Ações das Fases 7–9: personagens e referências, gerador de Shorts, legendas automáticas (STT),
// edição automática, templates e produção em lote.
import { applyOps } from '../ai/executor';
import { addPunchIns, cutSilence, detectBeats, findPeaks, jumpCuts, snapScenesToBeats } from '../autoedit/autoedit';
import { applyMotion, CharacterMotion, createCharacter, lipSyncSwaps } from '../characters/characters';
import { enqueue } from '../export/queue';
import { host } from '../host/host';
import { createImageClip, createProject, uid } from '../model/defaults';
import { findClip, normalizeProject, round3, sceneAt, sceneStarts, totalDuration } from '../model/project';
import type { Asset, AssetReference, Character, ImageClip, Project } from '../model/types';
import { BUILTIN_TEMPLATES, extractPlaceholders, fillTemplate, templateOps } from '../templates/templates';
import { llmScript, localScript, narrationText, ShortScript, shortOps } from '../templates/shorts';
import { chunkWords } from '../subtitles/timing';
import { CAPTION_STYLES } from '../engine/captions';
import { createSubtitleClip } from '../model/defaults';
import { activeProvider, generateImageAsset } from './ai';
import { fillOps, pluginTemplates } from '../plugins/registry';
import type { Op } from '../ai/types';
import { ensureTrack, select } from './actions';
import { addMediaToTimeline, generateCaptions, generateVoice } from './media';
import { commit, getState, setState, toast } from './store';

// ---------------- Personagens ----------------

export function createCharacterFromAsset(assetId: string | null, name: string, description = '') {
  const c = createCharacter(name || 'Personagem', assetId, description);
  commit('Novo personagem', (p) => { p.characters.push(c); });
  return c.id;
}

export function updateCharacter(id: string, fn: (c: Character) => void, merge?: string) {
  commit('Editar personagem', (p) => { const c = p.characters.find((x) => x.id === id); if (c) fn(c); }, { merge });
}

export function addCharacterImage(id: string, group: 'poses' | 'expressions', assetId: string, name: string) {
  updateCharacter(id, (c) => {
    c[group].push({ id: uid('pose_'), name: name || (group === 'poses' ? 'Pose' : 'Expressão') + ' ' + (c[group].length + 1), assetId });
    if (!c.assetId) c.assetId = assetId;
  });
}

export function deleteCharacter(id: string) {
  commit('Excluir personagem', (p) => {
    p.characters = p.characters.filter((c) => c.id !== id);
    for (const s of p.scenes) for (const c of s.clips) if (c.characterId === id) delete c.characterId;
  });
}

export function addCharacterToScene(id: string) {
  const s = getState();
  const ch = s.project.characters.find((c) => c.id === id);
  const asset = ch && s.project.assets.find((a) => a.id === ch.assetId);
  if (!ch || !asset) { toast('Defina a imagem principal do personagem primeiro.', 'error'); return null; }
  let clipId = '';
  commit('Personagem na cena', (p) => {
    const { scene, start } = sceneAt(p, s.time);
    const st = round3(Math.max(0, Math.min(s.time - start, scene.duration - 0.5)));
    const c = createImageClip(ensureTrack(p, 'image'), asset, st < 0.05 ? 0 : st, round3(scene.duration - (st < 0.05 ? 0 : st)));
    c.characterId = id;
    c.name = ch.name;
    scene.clips.push(c);
    clipId = c.id;
  });
  select({ clipId });
  return clipId;
}

export function setClipImage(clipId: string, assetId: string, at?: 'now') {
  const s = getState();
  commit('Trocar pose/expressão', (p) => {
    const f = findClip(p, clipId);
    if (!f || f.clip.type !== 'image') return;
    const c = f.clip as ImageClip;
    if (at === 'now') {
      // Troca a partir do cursor (mantém a imagem anterior antes disso).
      const lt = round3(Math.max(0, s.time - f.sceneStart - c.start));
      c.swaps = [...(c.swaps || []).filter((x) => x.t < lt - 1e-6), { t: lt, assetId }].sort((a, b) => a.t - b.t);
      if (lt === 0) { c.assetId = assetId; c.swaps = c.swaps.filter((x) => x.t > 0); }
    } else { c.assetId = assetId; c.swaps = []; }
  });
}

export function characterMotion(clipId: string, motion: CharacterMotion) {
  commit('Animação do personagem', (p) => {
    const f = findClip(p, clipId);
    if (f && f.clip.type === 'image') applyMotion(f.clip, motion, p.settings.width, p.settings.height);
  });
}

/** Lip sync: troca boca aberta/fechada pela energia da fala (FFmpeg analisa o áudio real). */
export async function lipSync(clipId: string, audioClipId: string, openId: string, closedId: string) {
  const s = getState();
  const fc = findClip(s.project, clipId), fa = findClip(s.project, audioClipId);
  if (!fc || !fa || fa.clip.type !== 'audio') { toast('Escolha o clipe de voz.', 'error'); return 0; }
  const asset = s.project.assets.find((a) => a.id === (fa.clip as { assetId: string }).assetId)!;
  const en = await host.audioEnergy(s.assetsDir, asset.file, 0.04);
  const offset = (fa.sceneStart + fa.clip.start) - (fc.sceneStart + fc.clip.start) - (fa.clip as { trimIn: number }).trimIn;
  const swaps = lipSyncSwaps(en.values, en.windowSec, { openId, closedId, offset, duration: fc.clip.duration });
  commit('Lip sync', (p) => { const c = findClip(p, clipId)?.clip as ImageClip; if (c) c.swaps = swaps; });
  toast(`Lip sync: ${swaps.length - 1} trocas de boca`, 'success');
  return swaps.length;
}

export async function saveCharacterToLibrary(id: string) {
  const s = getState();
  const ch = s.project.characters.find((c) => c.id === id);
  if (!ch) return;
  const ids = new Set([ch.assetId, ...ch.poses.map((x) => x.assetId), ...ch.expressions.map((x) => x.assetId)]);
  const assets = s.project.assets.filter((a) => ids.has(a.id));
  await host.librarySave({ kind: 'characters', item: { ...ch, preview: ch.assetId }, assets, assetsDir: s.assetsDir });
  toast(`"${ch.name}" salvo na biblioteca de personagens`, 'success');
}

export async function importCharacterFromLibrary(libId: string) {
  const s = getState();
  const j = await host.libraryLoad({ kind: 'characters', id: libId, assetsDir: s.assetsDir });
  const assets: Asset[] = (j.assets || []).filter((a: Asset) => !s.project.assets.some((x) => x.id === a.id));
  const ch: Character = { id: j.id, name: j.name, description: j.description, assetId: j.assetId, poses: j.poses || [], expressions: j.expressions || [], rig: j.rig };
  commit('Importar personagem', (p) => {
    p.assets.push(...assets);
    const i = p.characters.findIndex((c) => c.id === ch.id);
    if (i >= 0) p.characters[i] = ch; else p.characters.push(ch);
  });
  toast(`Personagem "${ch.name}" importado`, 'success');
}

export function setReference(assetId: string, ref: AssetReference | null) {
  commit('Referência visual', (p) => { const a = p.assets.find((x) => x.id === assetId); if (a) a.reference = ref; });
}

// ---------------- Gerador de Shorts ----------------

export interface ShortOptions {
  theme: string; duration: number; style: string; platform: 'tiktok' | 'shorts' | 'reels'; userScript?: string;
  voice: string | null; rate?: number; music: string | null; captions: boolean; captionStyle: string; useImages: boolean; generateImages: boolean;
}

export async function generateShort(o: ShortOptions): Promise<{ script: ShortScript; scenes: number } | null> {
  setState({ aiBusy: true });
  try {
    // 1) Roteiro
    let script: ShortScript;
    const prov = activeProvider('text');
    if (!o.userScript?.trim() && prov && prov !== 'local') {
      try { script = await llmScript(prov, o.theme, o.style, o.duration); }
      catch (e) { toast(`Roteiro pelo provider falhou (${(e as Error).message}); usando estrutura modelo.`, 'error', 7000); script = localScript(o.theme, o.duration, o.userScript); }
    } else script = localScript(o.theme, o.duration, o.userScript);
    // 2) Imagens: dos assets e, se pedido, geradas pelo provider
    let s = getState();
    let images = o.useImages ? s.project.assets.filter((a) => a.kind === 'image' && !a.reference).map((a) => a.id) : [];
    if (o.generateImages && activeProvider('image')) {
      for (const [i, line] of [script.hook, ...script.points].slice(0, 4).entries()) {
        try { const a = await generateImageAsset(`${o.theme}. ${line}. Imagem vertical, estilo ${o.style}, sem texto.`, `${o.theme}-${i + 1}`); if (a) images.push(a.id); }
        catch (e) { toast('Imagem: ' + (e as Error).message, 'error'); }
      }
    }
    // 3) Estrutura (um passo de desfazer)
    commit('Gerar Short: ' + o.theme.slice(0, 30), (p) => {
      applyOps(p, shortOps(script, o.style, o.duration, o.platform, images, o.captions && !!o.voice), { time: 0, selectedClipId: null });
      p.aiHistory.push({ id: uid('ai_'), at: new Date().toISOString(), prompt: `Short: ${o.theme}`, summary: `${p.scenes.length} cenas, estilo ${o.style}`, provider: script.source === 'llm' ? String(prov) : 'local' });
    });
    setState({ time: 0 });
    // 4) Narração (TTS) + duração das cenas acompanhando a fala + legendas sincronizadas
    const text = narrationText(script);
    if (o.voice && text) {
      const clipId = await generateVoice({ text, voice: o.voice === 'default' ? undefined : o.voice, rate: o.rate || 1, pitch: 0, volume: 100, withCaptions: false });
      s = getState();
      const vc = clipId ? findClip(s.project, clipId) : null;
      if (vc) {
        const voiceLen = vc.clip.duration;
        if (voiceLen > totalDuration(s.project) - 0.2 || voiceLen < totalDuration(s.project) * 0.7) {
          commit('Ajustar à narração', (p) => applyOps(p, [{ op: 'setTotalDuration', seconds: Math.max(3, Math.round((voiceLen + 0.6) * 10) / 10) }], { time: 0, selectedClipId: null }));
        }
        if (o.captions) await generateCaptions({ text, audioClipId: clipId!, styleId: o.captionStyle, wordsPerCaption: 3 });
      }
    } else if (o.captions && text) {
      await generateCaptions({ text, start: 0, end: totalDuration(getState().project), styleId: o.captionStyle, wordsPerCaption: 3 });
    }
    // 5) Música (volume baixo para não cobrir a voz)
    if (o.music) {
      const id = addMediaToTimeline(o.music, 'music', 0);
      if (id) commit('Volume da música', (p) => { const c = findClip(p, id)?.clip; if (c && c.type === 'audio') c.volume = o.voice ? 25 : 80; });
    }
    toast(script.source === 'modelo' ? 'Short criado. Os textos marcados com [edite este texto] são modelos: troque pelos fatos do seu vídeo.' : 'Short criado.', 'success', 7000);
    return { script, scenes: getState().project.scenes.length };
  } finally { setState({ aiBusy: false }); }
}

// ---------------- Legendas automáticas (STT) ----------------

export async function autoCaptions(audioClipId: string, styleId = 'shorts', wordsPerCaption = 3) {
  const provider = activeProvider('stt');
  if (!provider) { toast('Configure um provider de transcrição (Whisper local ou OpenAI) em Configurações → IA.', 'error', 8000); return 0; }
  const s = getState();
  const f = findClip(s.project, audioClipId);
  if (!f || (f.clip.type !== 'audio' && f.clip.type !== 'video')) return 0;
  const clip = f.clip as { assetId: string; trimIn: number; duration: number };
  const asset = s.project.assets.find((a) => a.id === clip.assetId)!;
  setState({ aiBusy: true });
  try {
    const r = await host.aiTranscribe({ provider, assetsDir: s.assetsDir, file: asset.file, language: 'pt' });
    const g0 = f.sceneStart + f.clip.start;
    const words = r.words
      .filter((w) => w.end > clip.trimIn && w.start < clip.trimIn + clip.duration)
      .map((w) => ({ text: w.text.trim(), start: round3(g0 + Math.max(0, w.start - clip.trimIn)), end: round3(g0 + Math.min(clip.duration, w.end - clip.trimIn)) }))
      .filter((w) => w.text);
    if (!words.length) { toast('Nenhuma fala reconhecida.', 'error'); return 0; }
    const style = CAPTION_STYLES.find((x) => x.id === styleId) || CAPTION_STYLES[2];
    let n = 0;
    commit('Legendas automáticas', (p) => {
      const track = ensureTrack(p, 'subtitle');
      const starts = sceneStarts(p);
      for (const ch of chunkWords(words, wordsPerCaption)) {
        const gs = ch[0].start;
        const { scene, index } = sceneAt(p, gs + 1e-6);
        const ls = round3(gs - starts[index]);
        const dur = round3(Math.min(Math.max(0.2, ch[ch.length - 1].end - gs), scene.duration - ls));
        if (dur < 0.1) continue;
        const c = createSubtitleClip(track, ls, dur, ch.map((w) => w.text).join(' '), style.style, style.id);
        c.captionAnim = style.anim; c.highlightColor = style.highlight;
        c.transform.y = Math.round(p.settings.height > p.settings.width ? p.settings.height * 0.2 : p.settings.height * 0.34);
        c.words = ch.map((w) => ({ text: w.text, start: round3(w.start - gs), end: round3(Math.min(dur, w.end - gs)) }));
        scene.clips.push(c);
        n++;
      }
    });
    toast(`${n} legenda(s) a partir da transcrição (${provider})`, 'success');
    return n;
  } catch (e) {
    toast('Transcrição: ' + (e as Error).message, 'error', 9000);
    return 0;
  } finally { setState({ aiBusy: false }); }
}

// ---------------- Edição automática ----------------

export async function autoCutSilence(clipId: string, shrinkScene = true, noiseDb = -35) {
  const s = getState();
  const f = findClip(s.project, clipId);
  if (!f || (f.clip.type !== 'audio' && f.clip.type !== 'video')) { toast('Selecione um clipe de áudio ou vídeo.', 'error'); return null; }
  const asset = s.project.assets.find((a) => a.id === (f.clip as { assetId: string }).assetId)!;
  const info = await host.detectSpeech(s.assetsDir, asset.file, { noiseDb, minSilence: 0.3 });
  let res = { removed: 0, pieces: [] as string[] };
  commit('Cortar silêncio', (p) => { res = cutSilence(p, clipId, info.speech, { shrinkScene }); });
  toast(res.removed > 0.05 ? `Silêncio cortado: ${res.removed.toFixed(2)}s removidos em ${res.pieces.length} trecho(s)` : 'Nenhum silêncio relevante encontrado.', 'success');
  return res;
}

async function energyOf(clipId: string) {
  const s = getState();
  const f = findClip(s.project, clipId);
  if (!f || (f.clip.type !== 'audio' && f.clip.type !== 'video')) throw new Error('Selecione um clipe de áudio ou vídeo.');
  const asset = s.project.assets.find((a) => a.id === (f.clip as { assetId: string }).assetId)!;
  const en = await host.audioEnergy(s.assetsDir, asset.file, 0.05);
  const c = f.clip as { trimIn: number; duration: number };
  const g0 = f.sceneStart + f.clip.start;
  // Converte para tempo global, apenas o trecho usado pelo clipe.
  const a = Math.floor(c.trimIn / en.windowSec), b = Math.ceil((c.trimIn + c.duration) / en.windowSec);
  return { values: en.values.slice(a, b), windowSec: en.windowSec, g0 };
}

export async function autoHighlights(clipId: string, count = 3) {
  try {
    const e = await energyOf(clipId);
    const peaks = findPeaks(e.values, e.windowSec, count).map((t) => round3(e.g0 + t));
    let n = 0;
    commit('Zoom nos destaques', (p) => { n = addPunchIns(p, peaks); });
    toast(`${n} momento(s) de destaque com zoom: ${peaks.map((t) => t.toFixed(1) + 's').join(', ')}`, 'success');
    return peaks;
  } catch (err) { toast((err as Error).message, 'error'); return []; }
}

export async function autoBeatSync(musicClipId: string) {
  try {
    const e = await energyOf(musicClipId);
    const beats = detectBeats(e.values, e.windowSec).map((t) => round3(e.g0 + t));
    let moved = 0;
    commit('Cortes na batida', (p) => { moved = snapScenesToBeats(p, beats); });
    toast(`${beats.length} batidas detectadas; ${moved} corte(s) de cena alinhado(s) à batida.`, 'success');
    return { beats, moved };
  } catch (err) { toast((err as Error).message, 'error'); return null; }
}

export function autoJumpCuts(sceneId: string, every = 1.5) {
  let n = 0;
  commit('Cortes rápidos', (p) => { const sc = p.scenes.find((x) => x.id === sceneId); if (sc) n = jumpCuts(sc, every, 116, p.settings.fps); });
  toast(`${n} cortes rápidos na cena`, 'success');
  return n;
}

// ---------------- Templates e lote ----------------

function freshProject(base: Project): Project {
  const p = createProject(base.settings.presetId, base.settings.fps);
  p.assets = JSON.parse(JSON.stringify(base.assets));
  p.assetFolders = [...base.assetFolders];
  p.characters = JSON.parse(JSON.stringify(base.characters));
  return p;
}

export function buildFromBuiltin(templateId: string, values: Record<string, string>, opts: { format?: string; duration?: number } = {}): Project {
  const t = BUILTIN_TEMPLATES.find((x) => x.id === templateId)!;
  const p = freshProject(getState().project);
  const H = (opts.format || 'tiktok') === 'youtube' ? 1080 : 1920;
  applyOps(p, templateOps(t, values, { ...opts, H }), { time: 0, selectedClipId: null });
  p.metadata.templateId = templateId;
  return p;
}

export function buildFromPlugin(templateId: string, values: Record<string, string>): Project {
  const t = pluginTemplates.find((x) => x.id === templateId);
  if (!t) throw new Error('Template de plugin não encontrado: ' + templateId);
  const vals = Object.fromEntries(t.fields.map((f) => [f.key, values[f.key] ?? f.default ?? '']));
  const p = freshProject(getState().project);
  const r = applyOps(p, fillOps(t.ops, vals) as Op[], { time: 0, selectedClipId: null });
  if (r.warnings.length) toast('Template: ' + r.warnings.join(' · '), 'error', 7000);
  p.metadata.templateId = templateId;
  return p;
}

export function applyPluginTemplate(templateId: string, values: Record<string, string>) {
  const built = buildFromPlugin(templateId, values);
  commit('Template: ' + templateId, (p) => { Object.assign(p, { ...built, id: p.id, aiHistory: p.aiHistory }); });
  setState({ time: 0 });
}

export function applyBuiltinTemplate(templateId: string, values: Record<string, string>, opts: { format?: string; duration?: number } = {}) {
  const built = buildFromBuiltin(templateId, values, opts);
  commit('Template: ' + templateId, (p) => { Object.assign(p, { ...built, id: p.id, aiHistory: p.aiHistory }); });
  setState({ time: 0, selection: { ...getState().selection, clipId: null, sceneId: getState().project.scenes[0].id } });
}

export async function saveAsTemplate(name: string, description: string) {
  const s = getState();
  const fields = extractPlaceholders(s.project).map((k) => ({ key: k, label: k }));
  const usedAssets = new Set(s.project.scenes.flatMap((sc) => sc.clips.map((c) => ('assetId' in c ? c.assetId : null)).filter(Boolean)));
  const assets = s.project.assets.filter((a) => usedAssets.has(a.id) || a.kind === 'image');
  const item = { id: uid('tpl_'), name, description, fields, project: s.project };
  await host.librarySave({ kind: 'templates', item, assets, assetsDir: s.assetsDir });
  toast(`Template "${name}" salvo (${fields.length} campo(s): ${fields.map((f) => f.key).join(', ') || 'nenhum — use {{campo}} nos textos'})`, 'success', 7000);
  return item.id;
}

export async function loadUserTemplate(id: string): Promise<{ project: Project; fields: { key: string; label: string }[]; name: string }> {
  const s = getState();
  const j = await host.libraryLoad({ kind: 'templates', id, assetsDir: s.assetsDir });
  return { project: normalizeProject(j.project), fields: j.fields || [], name: j.name };
}

export function buildFromUser(tpl: Project, values: Record<string, string>): Project {
  const base = getState().project;
  const filled = fillTemplate(tpl, values);
  // Mantém os assets do projeto atual (para trocar imagens por nome) + os do template.
  const ids = new Set(filled.assets.map((a) => a.id));
  filled.assets.push(...base.assets.filter((a) => !ids.has(a.id)));
  filled.id = uid('prj_');
  return filled;
}

export function applyUserTemplate(tpl: Project, values: Record<string, string>) {
  const built = buildFromUser(tpl, values);
  commit('Template do usuário', (p) => { Object.assign(p, { ...built, id: p.id, aiHistory: p.aiHistory }); });
  setState({ time: 0 });
}

/** Produção em lote: um vídeo por linha de dados, exportados automaticamente pela fila. */
export async function runBatch(source: { kind: 'builtin' | 'user' | 'plugin'; id: string }, rows: Record<string, string>[], opts: { format?: string; duration?: number; namePattern: string; resolution: number }) {
  const s = getState();
  let userTpl: Project | null = null;
  if (source.kind === 'user') userTpl = (await loadUserTemplate(source.id)).project;
  const ids: string[] = [];
  rows.forEach((row, i) => {
    const p = source.kind === 'builtin' ? buildFromBuiltin(source.id, row, opts) : source.kind === 'plugin' ? buildFromPlugin(source.id, row) : buildFromUser(userTpl!, row);
    const name = opts.namePattern.replace(/\{\{\s*n\s*\}\}/g, String(i + 1)).replace(/\{\{\s*([\p{L}\w-]+)\s*\}\}/gu, (_, k) => row[k] ?? '').replace(/[\\/:*?"<>|]+/g, '').trim() || `video-${i + 1}`;
    p.name = name;
    ids.push(enqueue(p, s.assetsDir, { name, quality: 'alta', resolution: opts.resolution }).id);
  });
  toast(`${ids.length} vídeo(s) adicionados à fila de exportação`, 'success');
  return ids;
}
