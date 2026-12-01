'use strict';
// Serviço local compartilhado pelo Electron (IPC) e pelo modo navegador (HTTP).
// Formato de projeto: "Nome.rafa" (JSON) + pasta "Nome_assets" ao lado, com os arquivos importados.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { dirs } = require('./paths');
const exporter = require('./exporter');
const { systemInfo } = require('./system');
const media = require('./media');
const tts = require('./tts');
const ai = require('./ai');
const settings = require('./settings');
const library = require('./library');
const plugins = require('./plugins');
const logs = require('./logs');

const PROJECT_EXT = '.rafa';
const allowedRoots = new Set();

function D() {
  const d = dirs();
  allowedRoots.add(path.resolve(d.workspace));
  allowedRoots.add(path.resolve(d.exports)); // permite pré-visualizar o MP4 exportado
  return d;
}

function allow(dir) { allowedRoots.add(path.resolve(dir)); }

function isAllowed(p) {
  const r = path.resolve(p);
  for (const root of allowedRoots) {
    if (r === root || r.startsWith(root + path.sep)) return true;
  }
  return false;
}

function assetsDirFor(projectPath) {
  const dir = path.dirname(projectPath);
  const base = path.basename(projectPath, path.extname(projectPath));
  return path.join(dir, base + '_assets');
}

function safeName(name) {
  const ext = path.extname(name).toLowerCase().replace(/[^.a-z0-9]/g, '');
  const stem = path.basename(name, path.extname(name)).normalize('NFKD').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'asset';
  return stem + ext;
}

function writeAtomic(file, data) {
  const tmp = file + '.tmp-' + process.pid;
  fs.writeFileSync(tmp, data);
  fs.renameSync(tmp, file);
}

// ---------- Workspace e assets ----------

function newWorkspace() {
  const d = D();
  const dir = path.join(d.workspace, Date.now().toString(36) + '-' + crypto.randomBytes(3).toString('hex'));
  fs.mkdirSync(dir, { recursive: true });
  allow(dir);
  return { assetsDir: dir };
}

function importAsset({ assetsDir, name, bytes }) {
  D();
  if (!isAllowed(assetsDir)) throw new Error('Pasta de assets não autorizada.');
  fs.mkdirSync(assetsDir, { recursive: true });
  const file = crypto.randomBytes(4).toString('hex') + '-' + safeName(name);
  const buf = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes);
  fs.writeFileSync(path.join(assetsDir, file), buf);
  return { file, size: buf.length };
}

function resolveAsset(assetsDir, file) {
  const p = path.join(assetsDir, path.basename(file));
  if (!isAllowed(p)) throw new Error('Acesso negado ao asset.');
  return p;
}

// ---------- Projetos ----------

function saveProject({ path: projectPath, json, assetsDir }) {
  D();
  if (!projectPath.toLowerCase().endsWith(PROJECT_EXT)) projectPath += PROJECT_EXT;
  projectPath = path.resolve(projectPath);
  const project = typeof json === 'string' ? JSON.parse(json) : json;
  const target = assetsDirFor(projectPath);
  fs.mkdirSync(path.dirname(projectPath), { recursive: true });
  fs.mkdirSync(target, { recursive: true });
  allow(target);
  if (assetsDir && path.resolve(assetsDir) !== target) {
    if (!isAllowed(assetsDir)) throw new Error('Pasta de assets de origem não autorizada.');
    for (const a of project.assets || []) {
      const src = path.join(assetsDir, path.basename(a.file));
      const dst = path.join(target, path.basename(a.file));
      if (fs.existsSync(src) && !fs.existsSync(dst)) fs.copyFileSync(src, dst);
    }
  }
  project.savedAt = new Date().toISOString();
  // Backup da versão anterior (protege contra arquivo corrompido ou salvamento indesejado).
  if (fs.existsSync(projectPath)) { try { fs.copyFileSync(projectPath, projectPath + '.bak'); } catch (_) {} }
  writeAtomic(projectPath, JSON.stringify(project, null, 2));
  return { path: projectPath, assetsDir: target, savedAt: project.savedAt };
}

function openProject({ path: projectPath }) {
  D();
  projectPath = path.resolve(projectPath);
  const raw = fs.readFileSync(projectPath, 'utf8');
  const project = JSON.parse(raw);
  if (project.format !== 'rafa-studio-project') throw new Error('Arquivo não é um projeto do Rafa Studio AI.');
  const assetsDir = assetsDirFor(projectPath);
  fs.mkdirSync(assetsDir, { recursive: true });
  allow(assetsDir);
  const missing = (project.assets || []).filter((a) => !fs.existsSync(path.join(assetsDir, path.basename(a.file)))).map((a) => a.name);
  return { project, path: projectPath, assetsDir, missing };
}

function listProjects() {
  const d = D();
  const out = [];
  const walk = (dir, depth) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory() && depth < 1 && !e.name.endsWith('_assets')) walk(p, depth + 1);
      else if (e.isFile() && e.name.endsWith(PROJECT_EXT)) {
        const st = fs.statSync(p);
        out.push({ name: path.basename(e.name, PROJECT_EXT), path: p, mtime: st.mtimeMs });
      }
    }
  };
  walk(d.projects, 0);
  return out.sort((a, b) => b.mtime - a.mtime);
}

function defaultPaths() {
  const d = D();
  return { projects: d.projects, exports: d.exports, base: d.base, plugins: d.plugins };
}

// ---------- Recuperação automática ----------

function recoveryFile() { return path.join(D().recovery, 'recovery.json'); }

function writeRecovery(data) {
  writeAtomic(recoveryFile(), JSON.stringify({ ...data, writtenAt: Date.now() }));
  return { ok: true };
}

function readRecovery() {
  const f = recoveryFile();
  if (!fs.existsSync(f)) return null;
  try {
    const r = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (r.assetsDir) allow(r.assetsDir);
    return r;
  } catch (_) { return null; }
}

function clearRecovery() {
  try { fs.unlinkSync(recoveryFile()); } catch (_) {}
  return { ok: true };
}

// ---------- Exportação ----------

function exportBegin(opts) {
  const d = D();
  const name = safeName((opts.name || 'video') + '.mp4');
  const outPath = opts.outPath || path.join(d.exports, name);
  let target = null;
  if (opts.presetId) {
    target = plugins.exportPreset(opts.presetId);
    if (!target) throw new Error('Formato de exportação não encontrado ou plugin desativado: ' + opts.presetId);
  }
  const r = exporter.begin({ ...opts, outPath, target });
  allow(r.outPath); // só o arquivo exportado, não a pasta inteira
  return r;
}

// ---------- Mídia (Fase 3) ----------

async function convertAsset({ assetsDir, file, kind }) {
  const src = resolveAsset(assetsDir, file);
  const out = await media.convert(src, kind);
  return { file: path.basename(out), size: fs.statSync(out).size };
}

function detectSpeech({ assetsDir, file, noiseDb, minSilence }) {
  return media.detectSpeech(resolveAsset(assetsDir, file), { noiseDb, minSilence });
}

function audioEnergy({ assetsDir, file, windowSec }) {
  return media.energy(resolveAsset(assetsDir, file), windowSec);
}

function ttsVoices() { return tts.voices(); }

async function ttsSynthesize({ assetsDir, text, voice, rate, pitch, volume }) {
  D();
  if (!isAllowed(assetsDir)) throw new Error('Pasta de assets não autorizada.');
  const file = crypto.randomBytes(4).toString('hex') + '-narracao.wav';
  const r = await tts.synthesize({ text, voice, rate, pitch, volume, outPath: path.join(assetsDir, file) });
  return { file, size: r.size, engine: r.engine };
}

// ---------- Histórico de exportações ----------

function historyFile() { const d = path.join(D().base, '.history'); fs.mkdirSync(d, { recursive: true }); return path.join(d, 'exports.json'); }

function exportHistory() {
  try { return JSON.parse(fs.readFileSync(historyFile(), 'utf8')); } catch (_) { return []; }
}

function addExportHistory(entry) {
  const list = [entry, ...exportHistory()].slice(0, 200);
  writeAtomic(historyFile(), JSON.stringify(list, null, 2));
  if (entry.outPath && fs.existsSync(entry.outPath)) allow(entry.outPath);
  return list;
}

function clearExportHistory() { writeAtomic(historyFile(), '[]'); return []; }

// ---------- Configurações e IA (Fases 6 e 10) ----------

function getSettings() { D(); return settings.getSettings(); }
function updateSettings(patch) { D(); return settings.updateSettings(patch); }
function aiChat(o) { return ai.chat(o); }
function aiImage(o) { D(); return ai.image({ ...o, isAllowed }); }
function aiTts(o) { D(); return ai.tts({ ...o, isAllowed }); }
function aiTranscribe({ provider, assetsDir, file, language }) { return ai.transcribe({ provider, filePath: resolveAsset(assetsDir, file), language }); }

// ---------- Plugins, logs e diagnóstico (Fase 10) ----------

function pluginsList() { D(); return plugins.list().map((p) => ({ ...p, dir: undefined })); }
function pluginsSetEnabled(o) { D(); return plugins.setEnabled(o).map((p) => ({ ...p, dir: undefined })); }
function log({ level, source, message, extra }) { return logs.write(level || 'info', source || 'ui', message, extra); }
function logsTail({ limit } = {}) { return logs.tail(limit || 200); }
function diagnostics() {
  const d = D();
  return { paths: { base: d.base, logs: logs.logDir(), plugins: d.plugins }, node: process.version, platform: process.platform, arch: process.arch, uptime: Math.round(process.uptime()), memoryMB: Math.round(process.memoryUsage().rss / 1048576) };
}

// ---------- Biblioteca (Fases 7 e 9) ----------

function libraryList({ kind }) { D(); return library.list(kind); }
function librarySave({ kind, item, assets, assetsDir }) { D(); return library.save(kind, { item, assets, assetsDir, isAllowed }); }
function libraryLoad({ kind, id, assetsDir }) { D(); return library.load(kind, { id, assetsDir, isAllowed }); }
function libraryRemove({ kind, id }) { D(); return library.remove(kind, id); }

/** Caminho de um arquivo qualquer já autorizado (ex.: MP4 exportado) para pré-visualização. */
function revealTarget(p) {
  if (!isAllowed(p)) throw new Error('Caminho não autorizado.');
  return path.resolve(p);
}

module.exports = {
  newWorkspace, importAsset, resolveAsset, isAllowed, allow,
  saveProject, openProject, listProjects, defaultPaths, assetsDirFor,
  writeRecovery, readRecovery, clearRecovery,
  exportBegin, exportFrame: exporter.frame, exportAudio: exporter.audio, exportEnd: exporter.end, exportCancel: exporter.cancel,
  convertAsset, detectSpeech, audioEnergy, ttsVoices, ttsSynthesize, exportHistory, addExportHistory, clearExportHistory,
  libraryList, librarySave, libraryLoad, libraryRemove, pluginsList, pluginsSetEnabled, log, logsTail, diagnostics,
  systemInfo, revealTarget, getSettings, updateSettings, aiChat, aiImage, aiTts, aiTranscribe, setSecretCodec: settings.setSecretCodec,
};
