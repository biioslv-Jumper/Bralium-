// Ações do editor usadas pela interface e pelos atalhos de teclado.
import { host } from '../host/host';
import { probeMedia } from '../engine/assets';
import { deleteSelectedKeys, duplicateSelectedKeys, duplicateTrack } from './motion';
import { importSrt } from './media';
import { preloadProjectAudio, startPlayback, stopPlayback } from '../audio/engine';
import { pauseIdleVideos } from '../engine/media';
import { projectStats } from '../projects/migrations';
import { assetKindFromName, createImageClip, createProject, createTextClip, createTrack, FORMAT_PRESETS, TEXT_STYLE_PRESETS, uid } from '../model/defaults';
import {
  addScene, deleteClip, deleteScene, duplicateClip, duplicateScene, findClip, normalizeProject, round3, sceneAt, sceneStarts,
  splitClip, totalDuration,
} from '../model/project';
import type { Asset, Project, TrackKind } from '../model/types';
import { commit, getState, redo, resetHistory, Selection, setState, toast, undo } from './store';

// ---------- Projeto ----------

async function loadIntoEditor(project: Project, path: string | null, assetsDir: string, dirty = false) {
  stop();
  setState({
    project, projectPath: path, assetsDir, dirty, savedAt: path && !dirty ? Date.now() : null,
    selection: { clipId: null, sceneId: project.scenes[0]?.id || null, assetId: null, cameraSceneId: null, trackId: null, key: null }, time: 0, modal: null,
  });
  resetHistory();
  host.setDirty(dirty);
  preloadProjectAudio(project, assetsDir).catch(() => {});
}

export async function newProject(presetId = 'tiktok', fps = 30, name = 'Projeto sem título') {
  const { assetsDir } = await host.newWorkspace();
  const p = createProject(presetId, fps);
  p.name = name;
  await loadIntoEditor(p, null, assetsDir);
  await host.clearRecovery();
}

export async function save(): Promise<boolean> {
  import('./learn').then((m) => m.finalizePending()).catch(() => {});
  const s = getState();
  if (!s.projectPath) return saveAs();
  return saveTo(s.projectPath);
}

export async function saveAs(): Promise<boolean> {
  const s = getState();
  if (!host.nativeDialogs) { setState({ modal: { kind: 'saveAs' } }); return false; }
  const path = await host.pickSavePath(s.project.name);
  if (!path) return false;
  return saveTo(path);
}

export async function saveTo(path: string, silent = false): Promise<boolean> {
  const s = getState();
  try {
    const name = path.split(/[\\/]/).pop()!.replace(/\.rafa$/i, '');
    const json = { ...s.project, name: s.projectPath === path ? s.project.name : name };
    json.metadata = { ...json.metadata, stats: projectStats(json), modifiedAt: new Date().toISOString() };
    const r = await host.saveProject(path, json, s.assetsDir);
    const still = getState().project === s.project; // nada mudou durante o salvamento
    setState({
      projectPath: r.path, assetsDir: r.assetsDir, savedAt: Date.now(),
      project: still ? { ...getState().project, name: json.name, savedAt: r.savedAt } : getState().project,
      dirty: !still, modal: getState().modal?.kind === 'saveAs' ? null : getState().modal,
    });
    host.setDirty(!still);
    await host.clearRecovery();
    if (!silent) toast('Projeto salvo em ' + r.path, 'success');
    return true;
  } catch (e: any) {
    toast('Erro ao salvar: ' + e.message, 'error', 6000);
    return false;
  }
}

export async function openPath(path: string) {
  try {
    const r = await host.openProject(path);
    await loadIntoEditor(normalizeProject(r.project), r.path, r.assetsDir);
    toast('Projeto aberto: ' + r.project.name, 'success');
    if (r.missing.length) toast('Arquivos não encontrados: ' + r.missing.join(', '), 'error', 8000);
  } catch (e: any) {
    toast('Erro ao abrir: ' + e.message, 'error', 6000);
  }
}

export async function openProjectDialog() {
  if (!host.nativeDialogs) { setState({ modal: { kind: 'open' } }); return; }
  const p = await host.pickOpenPath();
  if (p) await openPath(p);
}

export async function restoreRecovery(data: { json: Project; path: string | null; assetsDir: string }) {
  await loadIntoEditor(normalizeProject(data.json), data.path, data.assetsDir, true);
  toast('Projeto recuperado. Salve para manter as alterações.', 'success');
}

/** Salvamento automático: grava o projeto (se já tem arquivo) e sempre o arquivo de recuperação. */
export async function autosaveTick() {
  const s = getState();
  if (!s.dirty || !s.ready || Date.now() - s.lastChangeAt < 1200 || s.playing) return;
  try {
    if (s.projectPath) await saveTo(s.projectPath, true);
    else {
      await host.writeRecovery({ json: s.project, path: null, assetsDir: s.assetsDir });
    }
  } catch (e) { console.warn('autosave', e); }
}

export function setProjectSettings(presetId: string, fps?: number) {
  const pr = FORMAT_PRESETS.find((f) => f.id === presetId);
  commit('Formato', (p) => {
    if (pr) { p.settings.presetId = pr.id; p.settings.width = pr.width; p.settings.height = pr.height; }
    if (fps) p.settings.fps = fps;
  });
}

// ---------- Reprodução ----------

let raf = 0;
export function play() {
  const s = getState();
  if (s.playing) return;
  const total = totalDuration(s.project);
  const from = s.time >= total - 1e-3 ? 0 : s.time;
  const t0 = performance.now();
  let clock: (() => number) | null = null;
  setState({ playing: true, time: from });
  // O áudio é o relógio mestre quando existe (mantém som e imagem sincronizados).
  startPlayback(s.project, s.assetsDir, from).then((c) => { if (getState().playing) clock = c.now; }).catch(() => {});
  const step = () => {
    const st = getState();
    if (!st.playing) return;
    const t = clock ? clock() : from + (performance.now() - t0) / 1000;
    const tot = totalDuration(st.project);
    if (t >= tot) { stop(); setState({ time: tot }); return; }
    setState({ time: t });
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
}
export function stop() {
  cancelAnimationFrame(raf);
  stopPlayback();
  pauseIdleVideos(true);
  if (getState().playing) setState({ playing: false });
}
export function togglePlay() { getState().playing ? stop() : play(); }
export function seek(t: number) {
  const s = getState();
  const fps = s.project.settings.fps;
  const tot = totalDuration(s.project);
  const snapped = Math.round(Math.min(tot, Math.max(0, t)) * fps) / fps;
  setState({ time: snapped });
}
export function stepFrames(n: number) { stop(); seek(getState().time + n / getState().project.settings.fps); }

// ---------- Assets ----------

export async function importFiles(files: File[], folder = '') {
  const s = getState();
  let ok = 0;
  const added: Asset[] = [];
  for (const f of files) {
    if (/\.srt$/i.test(f.name)) { importSrt(await f.text()); continue; }
    const k = assetKindFromName(f.name);
    if (!k) { toast(`Formato não suportado: ${f.name}`, 'error'); continue; }
    try {
      const dir = getState().assetsDir;
      const bytes = await f.arrayBuffer();
      let r = await host.importAsset(dir, f.name, bytes);
      let meta = k.needsConversion ? {} : await probeMedia(host.assetUrl(dir, r.file), k.kind);
      // Formatos/codecs que o editor não reproduz (AVI, MKV, HEVC…) são convertidos com o FFmpeg.
      const unreadable = k.kind !== 'image' && !(meta as { duration?: number }).duration;
      if (k.needsConversion || unreadable) {
        toast(`Convertendo ${f.name} com FFmpeg…`);
        r = await host.convertAsset(dir, r.file, k.kind === 'video' ? 'video' : 'audio');
        meta = await probeMedia(host.assetUrl(dir, r.file), k.kind);
        if (!(meta as { duration?: number }).duration) throw new Error('arquivo não pôde ser lido mesmo após conversão');
      }
      added.push({ id: uid('ast_'), name: f.name, file: r.file, kind: k.kind, mime: k.needsConversion || unreadable ? (k.kind === 'video' ? 'video/mp4' : 'audio/wav') : k.mime, size: r.size, folder, source: 'import', ...meta });
      ok++;
    } catch (e: any) {
      toast(`Falha ao importar ${f.name}: ${e.message}`, 'error', 7000);
    }
  }
  if (added.length) {
    commit('Importar assets', (p) => { p.assets.push(...added); });
    setState({ selection: { ...getState().selection, assetId: added[added.length - 1].id } });
    if (s.panel !== 'assets') setState({ panel: 'assets' });
    toast(`${ok} asset(s) importado(s)`, 'success');
  }
  return added;
}

export function ensureTrack(p: Project, kind: TrackKind): string {
  const t = p.tracks.find((x) => x.kind === kind && !x.locked);
  if (t) return t.id;
  const nt = createTrack(kind, p.tracks.filter((x) => x.kind === kind).length + 1);
  p.tracks.push(nt);
  return nt.id;
}

/** Coloca a imagem na timeline, na cena do cursor, a partir do tempo do cursor. */
export function addImageToTimeline(assetId: string) {
  const s = getState();
  const asset = s.project.assets.find((a) => a.id === assetId);
  if (!asset || asset.kind !== 'image') return;
  let newId = '';
  commit('Adicionar imagem', (p) => {
    const { scene, start } = sceneAt(p, s.time);
    const local = Math.max(0, Math.min(s.time - start, scene.duration - 0.5));
    const startAt = local < 0.05 ? 0 : round3(local);
    const c = createImageClip(ensureTrack(p, 'image'), asset, startAt, round3(scene.duration - startAt));
    scene.clips.push(c);
    newId = c.id;
  });
  select({ clipId: newId });
}

export function addText(presetId = 'titulo', text = 'Seu texto aqui') {
  const s = getState();
  const preset = TEXT_STYLE_PRESETS.find((x) => x.id === presetId);
  let newId = '';
  commit('Adicionar texto', (p) => {
    const { scene, start } = sceneAt(p, s.time);
    const local = Math.max(0, Math.min(s.time - start, scene.duration - 0.5));
    const startAt = local < 0.05 ? 0 : round3(local);
    const dur = round3(Math.min(3, scene.duration - startAt));
    const c = createTextClip(ensureTrack(p, 'text'), startAt, dur, text, preset?.style);
    if (presetId === 'shorts') c.transform.y = Math.round(p.settings.height * 0.22);
    scene.clips.push(c);
    newId = c.id;
  });
  select({ clipId: newId });
}

export function addTrack(kind: TrackKind) {
  commit('Nova faixa', (p) => {
    const t = createTrack(kind, p.tracks.filter((x) => x.kind === kind).length + 1);
    if (kind === 'audio') p.tracks.push(t); else p.tracks.unshift(t);
  });
}

// ---------- Seleção e edição ----------

export function select(sel: Partial<Selection>) {
  const s = getState();
  const next: Selection = { ...s.selection, ...sel };
  // Selecionar um alvo desmarca os outros tipos de alvo (clipe, câmera, camada).
  if (sel.clipId) { next.cameraSceneId = null; next.trackId = null; }
  if (sel.cameraSceneId) { next.clipId = null; next.trackId = null; next.sceneId = sel.cameraSceneId; }
  if (sel.trackId) { next.clipId = null; next.cameraSceneId = null; }
  if (sel.clipId !== undefined || sel.cameraSceneId !== undefined) { if (!('key' in sel)) next.key = null; }
  if (sel.clipId) {
    const f = findClip(s.project, sel.clipId);
    if (f) next.sceneId = f.scene.id;
  }
  setState({ selection: next });
}

export function deleteSelection() {
  const s = getState();
  if (s.selection.key) { deleteSelectedKeys(); return; }
  if (s.selection.clipId) {
    const id = s.selection.clipId;
    commit('Excluir clipe', (p) => { deleteClip(p, id); });
    select({ clipId: null });
    return;
  }
  if (s.panel === 'assets' && s.selection.assetId) return requestDeleteAsset(s.selection.assetId);
  if (s.panel === 'scenes' && s.selection.sceneId) return requestDeleteScene(s.selection.sceneId);
}

export function duplicateSelection() {
  const s = getState();
  if (s.selection.key) { duplicateSelectedKeys(); return; }
  if (s.selection.trackId) { duplicateTrack(s.selection.trackId); return; }
  if (s.selection.clipId) {
    let id: string | null = null;
    commit('Duplicar clipe', (p) => { id = duplicateClip(p, s.selection.clipId!); });
    if (id) select({ clipId: id });
  } else if (s.selection.sceneId) {
    let sid = '';
    commit('Duplicar cena', (p) => { sid = duplicateScene(p, s.selection.sceneId!)?.id || ''; });
    select({ sceneId: sid });
  }
}

export function splitAtPlayhead() {
  const s = getState();
  const clipId = s.selection.clipId;
  if (!clipId) { toast('Selecione um clipe para cortar.'); return; }
  const f = findClip(s.project, clipId);
  const lt = f ? s.time - f.sceneStart - f.clip.start : -1;
  if (!f || lt < 0.1 || f.clip.duration - lt < 0.1) { toast('Posicione o cursor dentro do clipe selecionado para cortar.'); return; }
  let newId: string | null = null;
  commit('Cortar clipe', (p) => { newId = splitClip(p, clipId, s.time); });
  if (newId) select({ clipId: newId });
}

export function requestDeleteScene(sceneId: string) {
  const s = getState();
  if (s.project.scenes.length <= 1) { toast('O projeto precisa ter pelo menos uma cena.'); return; }
  commit('Excluir cena', (p) => { deleteScene(p, sceneId); });
  const st = getState();
  select({ sceneId: st.project.scenes[0].id, clipId: null });
  seek(Math.min(st.time, totalDuration(st.project)));
}

export function requestDeleteAsset(assetId: string) {
  const s = getState();
  const a = s.project.assets.find((x) => x.id === assetId);
  if (!a) return;
  const uses = s.project.scenes.reduce((n, sc) => n + sc.clips.filter((c) => c.type === 'image' && c.assetId === assetId).length, 0);
  const doIt = () => {
    commit('Excluir asset', (p) => {
      p.assets = p.assets.filter((x) => x.id !== assetId);
      for (const sc of p.scenes) sc.clips = sc.clips.filter((c) => !(c.type === 'image' && c.assetId === assetId));
    });
    select({ assetId: null, clipId: null });
  };
  if (uses) setState({ modal: { kind: 'confirm', title: 'Excluir asset', message: `"${a.name}" está em ${uses} clipe(s) da timeline. Excluir o asset também remove esses clipes.`, confirmLabel: 'Excluir', onConfirm: doIt } });
  else doIt();
}

export function addSceneAfterSelected() {
  const s = getState();
  const idx = Math.max(0, s.project.scenes.findIndex((x) => x.id === s.selection.sceneId));
  let id = '';
  const dur = s.settings?.project?.defaultSceneDuration || 4;
  commit('Nova cena', (p) => { const sc = addScene(p, idx); sc.duration = dur; id = sc.id; });
  select({ sceneId: id, clipId: null });
  const p = getState().project;
  seek(sceneStarts(p)[p.scenes.findIndex((x) => x.id === id)]);
}

export function doUndo() { const l = undo(); if (l) toast('Desfeito: ' + l); }
export function doRedo() { const l = redo(); if (l) toast('Refeito: ' + l); }
