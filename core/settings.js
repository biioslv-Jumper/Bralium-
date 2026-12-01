'use strict';
// Configurações do aplicativo (~/RafaStudio/settings.json). Chaves de API ficam só aqui (nunca na interface)
// e, no Electron, são criptografadas com o cofre do sistema (safeStorage).
const fs = require('fs');
const path = require('path');
const { dirs } = require('./paths');

let codec = {
  encrypt: (s) => 'plain:' + Buffer.from(s, 'utf8').toString('base64'),
  decrypt: (s) => (s.startsWith('plain:') ? Buffer.from(s.slice(6), 'base64').toString('utf8') : s),
  secure: false,
};

/** O Electron registra aqui um codificador baseado em safeStorage. */
function setSecretCodec(c) { codec = { ...c, secure: true }; }

const DEFAULTS = {
  general: { language: 'pt-BR', autosaveSeconds: 2, confirmExternal: true },
  project: { defaultPreset: 'tiktok', defaultFps: 30, defaultSceneDuration: 4 },
  preview: { quality: 'auto', guides: true },
  performance: { mode: 'balanced' },
  audio: { masterVolume: 100 },
  export: { quality: 'alta', openFolderWhenDone: false },
  appearance: { theme: 'dark', accent: '#7c5cff', uiScale: 100, reduceMotion: false },
  shortcuts: {},
  ai: {
    active: { text: 'local', image: null, stt: null, tts: 'system' },
    providers: {
      openai: { model: 'gpt-4o-mini', imageModel: 'gpt-image-1', ttsModel: 'gpt-4o-mini-tts', ttsVoice: 'alloy', sttModel: 'whisper-1', baseUrl: 'https://api.openai.com/v1' },
      anthropic: { model: 'claude-sonnet-4-5', baseUrl: 'https://api.anthropic.com/v1' },
      google: { model: 'gemini-2.0-flash', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
      ollama: { model: 'llama3.1', baseUrl: 'http://127.0.0.1:11434' },
      custom: { model: '', baseUrl: '', imageModel: '' },
      stability: { model: 'core', baseUrl: 'https://api.stability.ai/v2beta' },
      whisperLocal: { binPath: '', modelPath: '' },
    },
  },
};

function file() { return path.join(dirs().base, 'settings.json'); }

function deepMerge(a, b) {
  const out = Array.isArray(a) ? [...a] : { ...a };
  for (const [k, v] of Object.entries(b || {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && a && typeof a[k] === 'object' && a[k] !== null) out[k] = deepMerge(a[k], v);
    else out[k] = v;
  }
  return out;
}

function readRaw() {
  try { return deepMerge(DEFAULTS, JSON.parse(fs.readFileSync(file(), 'utf8'))); } catch (_) { return JSON.parse(JSON.stringify(DEFAULTS)); }
}

function writeRaw(s) {
  const tmp = file() + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(s, null, 2));
  fs.renameSync(tmp, file());
}

/** Configurações para a interface: chaves substituídas por { hasKey, hint }. */
function getSettings() {
  const s = readRaw();
  for (const p of Object.values(s.ai.providers)) {
    if (p.apiKeyEnc) {
      let k = '';
      try { k = codec.decrypt(p.apiKeyEnc); } catch (_) {}
      p.hasKey = !!k;
      p.keyHint = k ? '…' + k.slice(-4) : '';
    } else { p.hasKey = false; p.keyHint = ''; }
    delete p.apiKeyEnc;
  }
  s.secureStorage = codec.secure;
  return s;
}

/** Aplica mudanças. `apiKey: ''` mantém a chave atual; `clearKey: true` remove. */
function updateSettings(patch) {
  const s = readRaw();
  const provs = patch?.ai?.providers || {};
  for (const [id, p] of Object.entries(provs)) {
    const cur = s.ai.providers[id] || (s.ai.providers[id] = {});
    if (p.clearKey) delete cur.apiKeyEnc;
    else if (typeof p.apiKey === 'string' && p.apiKey.trim()) cur.apiKeyEnc = codec.encrypt(p.apiKey.trim());
    delete p.apiKey; delete p.clearKey; delete p.hasKey; delete p.keyHint;
  }
  writeRaw(deepMerge(s, patch || {}));
  return getSettings();
}

function providerConfig(id) {
  const s = readRaw();
  const p = { ...(s.ai.providers[id] || {}) };
  if (p.apiKeyEnc) { try { p.apiKey = codec.decrypt(p.apiKeyEnc); } catch (_) { p.apiKey = ''; } }
  delete p.apiKeyEnc;
  return p;
}

module.exports = { getSettings, updateSettings, providerConfig, setSecretCodec, DEFAULTS };
