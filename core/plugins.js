'use strict';
// SISTEMA DE PLUGINS. Um plugin é uma pasta com plugin.json (declarativo — sem código executável):
//   effects:        filtros com parâmetros (funções CSS de filtro + camada de cor), animáveis por keyframes
//   templates:      estruturas de vídeo em operações (validadas pelo executor da IA)
//   textPresets:    estilos de texto · captionStyles: estilos de legenda
//   exportPresets:  formatos de exportação do FFmpeg (argumentos validados por lista branca)
// Tudo é validado ao carregar; um plugin inválido fica desativado com a mensagem de erro e não afeta o app.
const fs = require('fs');
const path = require('path');
const { dirs } = require('./paths');

const BUILTIN_DIR = path.join(__dirname, '..', 'plugins');
const FILTER_FNS = ['blur', 'brightness', 'contrast', 'grayscale', 'hue-rotate', 'invert', 'opacity', 'saturate', 'sepia'];
const FF_OPTS = new Set(['-c:v', '-c:a', '-b:v', '-b:a', '-crf', '-preset', '-pix_fmt', '-profile:v', '-tune', '-g', '-deadline', '-cpu-used', '-row-mt', '-quality', '-ar', '-ac', '-q:v', '-qscale:v', '-loop', '-movflags', '-an', '-tag:v']);
const CONTAINERS = ['mp4', 'webm', 'mov', 'mkv', 'gif'];

function stateFile() { return path.join(dirs().base, 'plugins-state.json'); }
function readState() { try { return JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch (_) { return { disabled: [] }; } }

function str(v, max = 80) { if (typeof v !== 'string' || !v.trim()) throw new Error('texto obrigatório ausente'); return v.slice(0, max); }

function validateEffect(e) {
  const type = 'plugin:' + str(e.id, 40).replace(/[^a-z0-9-]/gi, '');
  const params = (e.params || []).map((p) => {
    if (!/^[a-z][a-zA-Z0-9]{0,20}$/.test(p.key)) throw new Error(`parâmetro inválido "${p.key}"`);
    if (p.kind === 'color') return { key: p.key, label: str(p.label, 40), kind: 'color', default: /^#[0-9a-f]{6}$/i.test(p.default) ? p.default : '#ffffff' };
    return { key: p.key, label: str(p.label, 40), kind: 'number', default: Number(p.default) || 0, min: Number(p.min ?? 0), max: Number(p.max ?? 100), step: Number(p.step ?? 1), unit: String(p.unit || '').slice(0, 6) };
  });
  const filters = (e.filters || []).map((f) => {
    const fn = String(f.fn);
    if (!FILTER_FNS.includes(fn)) throw new Error(`função de filtro não permitida: ${fn}`);
    const value = String(f.value);
    // Valor: número ou {param} com unidade opcional.
    if (!/^(\{[a-z][a-zA-Z0-9]*\}|-?\d+(\.\d+)?)(%|deg|px)?$/.test(value)) throw new Error(`valor de filtro inválido: ${value}`);
    for (const m of value.matchAll(/\{([a-zA-Z0-9]+)\}/g)) if (!params.some((p) => p.key === m[1])) throw new Error(`parâmetro desconhecido {${m[1]}}`);
    return { fn, value };
  });
  let tint = null;
  if (e.tint) {
    const blend = ['multiply', 'screen', 'overlay', 'soft-light', 'color', 'lighter', 'source-over'].includes(e.tint.blend) ? e.tint.blend : 'overlay';
    tint = { colorParam: params.some((p) => p.key === e.tint.colorParam) ? e.tint.colorParam : null, color: /^#[0-9a-f]{6}$/i.test(e.tint.color || '') ? e.tint.color : '#ffffff', amountParam: params.some((p) => p.key === e.tint.amountParam) ? e.tint.amountParam : null, blend };
  }
  if (!filters.length && !tint) throw new Error('efeito sem filtros');
  return { type, label: str(e.label, 40), params, filters, tint };
}

function validateExport(x) {
  const ext = String(x.ext || '').toLowerCase();
  if (!CONTAINERS.includes(ext)) throw new Error(`formato de saída não permitido: ${ext}`);
  const args = (x.args || []).map(String);
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('-')) { if (!FF_OPTS.has(a)) throw new Error(`opção do FFmpeg não permitida: ${a}`); }
    else if (!/^[a-zA-Z0-9_.:+-]{1,32}$/.test(a)) throw new Error(`valor não permitido: ${a}`);
  }
  return { id: str(x.id, 40).replace(/[^a-z0-9-]/gi, ''), label: str(x.label, 50), ext, args, audio: x.audio !== false };
}

function loadDir(dir, source) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const pdir = path.join(dir, e.name);
    const manifest = path.join(pdir, 'plugin.json');
    if (!fs.existsSync(manifest)) continue;
    const item = { id: e.name, name: e.name, version: '', description: '', source, dir: pdir, error: null, contributes: { effects: [], templates: [], textPresets: [], captionStyles: [], exportPresets: [] } };
    try {
      const j = JSON.parse(fs.readFileSync(manifest, 'utf8'));
      item.id = str(j.id || e.name, 60).replace(/[^a-z0-9._-]/gi, '');
      item.name = str(j.name || item.id, 60);
      item.version = String(j.version || '').slice(0, 20);
      item.description = String(j.description || '').slice(0, 300);
      const c = j.contributes || {};
      item.contributes.effects = (c.effects || []).map(validateEffect);
      item.contributes.exportPresets = (c.exportPresets || []).map(validateExport);
      item.contributes.textPresets = (c.textPresets || []).map((t) => ({ id: str(t.id, 40), label: str(t.label, 40), style: typeof t.style === 'object' ? t.style : {} }));
      item.contributes.captionStyles = (c.captionStyles || []).map((t) => ({ id: str(t.id, 40), label: str(t.label, 40), style: typeof t.style === 'object' ? t.style : {}, highlight: /^#[0-9a-f]{6}$/i.test(t.highlight || '') ? t.highlight : '#ffe14d', anim: String(t.anim || 'highlight') }));
      item.contributes.templates = (c.templates || []).map((t) => ({ id: str(t.id, 40), label: str(t.label, 50), emoji: String(t.emoji || '🧩').slice(0, 4), description: String(t.description || '').slice(0, 200), duration: Number(t.duration) || 15, fields: Array.isArray(t.fields) ? t.fields.slice(0, 20) : [], ops: Array.isArray(t.ops) ? t.ops.slice(0, 500) : [] }));
    } catch (err) {
      item.error = err.message;
    }
    out.push(item);
  }
  return out;
}

function list() {
  const d = dirs();
  const st = readState();
  const all = [...loadDir(BUILTIN_DIR, 'app'), ...loadDir(d.plugins, 'usuário')];
  return all.map((p) => ({ ...p, enabled: !p.error && !st.disabled.includes(p.id) }));
}

function setEnabled({ id, enabled }) {
  const st = readState();
  st.disabled = st.disabled.filter((x) => x !== id);
  if (!enabled) st.disabled.push(id);
  fs.writeFileSync(stateFile(), JSON.stringify(st, null, 2));
  return list();
}

/** Preset de exportação de um plugin ativo (já validado). */
function exportPreset(id) {
  for (const p of list()) if (p.enabled) { const x = p.contributes.exportPresets.find((e) => `${p.id}/${e.id}` === id); if (x) return x; }
  return null;
}

module.exports = { list, setEnabled, exportPreset, validateEffect, validateExport };
