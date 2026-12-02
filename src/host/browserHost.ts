// HOST "NAVEGADOR" (versão mobile / web hospedada): tudo roda no aparelho, sem servidor.
//  - arquivos e projetos no IndexedDB
//  - exportação com WebCodecs (H.264 + AAC) e muxer MP4 próprio
//  - análise de áudio com Web Audio
//  - IA: chamadas diretas às APIs configuradas (chaves guardadas só neste aparelho)
import * as idb from '../mobile/idb';
import { detectSpeechBrowser, energyBrowser } from '../mobile/analysis';
import { BrowserEncoder, parseWav, webCodecsSupport } from '../mobile/webcodecs';
import examplePlugin from '../../plugins/exemplo-rafa/plugin.json';
import type { ExportHistoryEntry, Host, PluginInfo, RecoveryData, SystemInfo } from './host';
import type { Project } from '../model/types';

const urls = new Map<string, string>(); // "dir/arquivo" → blob: URL
const key = (dir: string, file: string) => `${dir.replace(/\/+$/, '')}/${file}`;
const rid = () => Math.random().toString(36).slice(2, 10);

async function registerDir(dir: string) {
  for (const k of await idb.keys('files', dir + '/')) {
    if (urls.has(k)) continue;
    const b = await idb.get<Blob>('files', k);
    if (b) urls.set(k, URL.createObjectURL(b));
  }
}

const SETTINGS_DEFAULTS = {
  general: { language: 'pt-BR', autosaveSeconds: 3, confirmExternal: true },
  project: { defaultPreset: 'tiktok', defaultFps: 30, defaultSceneDuration: 4 },
  preview: { quality: 'auto', guides: true },
  performance: { mode: 'auto' },
  audio: { masterVolume: 100 },
  export: { quality: 'alta', openFolderWhenDone: false },
  appearance: { theme: 'dark', accent: '#7c5cff', uiScale: 100, reduceMotion: false },
  shortcuts: {},
  ai: {
    active: { text: 'local', image: null, stt: null, tts: null },
    providers: {
      openai: { model: 'gpt-4o-mini', imageModel: 'gpt-image-1', ttsModel: 'gpt-4o-mini-tts', ttsVoice: 'alloy', sttModel: 'whisper-1', baseUrl: 'https://api.openai.com/v1' },
      anthropic: { model: 'claude-sonnet-4-5', baseUrl: 'https://api.anthropic.com/v1' },
      google: { model: 'gemini-2.0-flash', baseUrl: 'https://generativelanguage.googleapis.com/v1beta' },
      ollama: { model: 'qwen2.5:7b', baseUrl: '' },
      custom: { model: '', baseUrl: '', imageModel: '' },
      stability: { model: 'core', baseUrl: 'https://api.stability.ai/v2beta' },
    } as Record<string, Record<string, unknown>>,
  },
};

function merge(a: any, b: any): any { // eslint-disable-line @typescript-eslint/no-explicit-any
  const o = Array.isArray(a) ? [...a] : { ...a };
  for (const [k, v] of Object.entries(b || {})) o[k] = v && typeof v === 'object' && !Array.isArray(v) && a && typeof a[k] === 'object' && a[k] ? merge(a[k], v) : v;
  return o;
}

async function rawSettings() { return merge(SETTINGS_DEFAULTS, (await idb.get('kv', 'settings')) || {}); }
async function maskedSettings() {
  const s = await rawSettings();
  for (const p of Object.values(s.ai.providers) as Record<string, unknown>[]) {
    const k = String(p.apiKey || '');
    p.hasKey = !!k; p.keyHint = k ? '…' + k.slice(-4) : '';
    delete p.apiKey;
  }
  s.secureStorage = false;
  s.browserStorage = true;
  return s;
}

function needKey(id: string, c: Record<string, unknown>) { if (!c.apiKey) throw new Error(`Configure a chave de API do provider "${id}" em Configurações → IA.`); }
async function prov(id: string) { return ((await rawSettings()).ai.providers[id] || {}) as Record<string, string>; }
async function http(url: string, init: RequestInit) {
  const r = await fetch(url, init);
  if (!r.ok) throw new Error(`HTTP ${r.status} em ${new URL(url).host}: ${(await r.text()).slice(0, 300)}`);
  return r;
}

const jobs = new Map<string, { enc: BrowserEncoder; name: string; fps: number }>();
let logs: { t: string; level: string; source: string; message: string }[] = [];

export function browserHost(): Host & { exportCanvasFrame: (jobId: string, canvas: HTMLCanvasElement, index: number) => Promise<void> } {
  idb.persist();
  return {
    kind: 'browser',
    nativeDialogs: false,
    async newWorkspace() { return { assetsDir: 'ws/' + rid() }; },
    async importAsset(assetsDir, name, bytes) {
      const file = rid() + '-' + name.replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '_').slice(-60);
      const blob = new Blob([bytes]);
      await idb.put('files', key(assetsDir, file), blob);
      urls.set(key(assetsDir, file), URL.createObjectURL(blob));
      return { file, size: bytes.byteLength };
    },
    assetUrl(assetsDir, file) { return urls.get(key(assetsDir, file)) || ''; },
    async saveProject(path, json, assetsDir) {
      const name = path.replace(/^.*[\\/]/, '').replace(/\.rafa$/i, '');
      const dir = 'p/' + name;
      if (assetsDir !== dir) {
        for (const a of json.assets || []) {
          const b = await idb.get<Blob>('files', key(assetsDir, a.file));
          if (b) { await idb.put('files', key(dir, a.file), b); urls.set(key(dir, a.file), urls.get(key(assetsDir, a.file)) || URL.createObjectURL(b)); }
        }
      }
      const savedAt = new Date().toISOString();
      const prev = await idb.get('projects', name);
      if (prev) await idb.put('kv', 'backup:' + name, prev);
      await idb.put('projects', name, { ...json, savedAt });
      return { path: name + '.rafa', assetsDir: dir, savedAt };
    },
    async openProject(path) {
      const name = path.replace(/^.*[\\/]/, '').replace(/\.rafa$/i, '');
      const project = await idb.get<Project>('projects', name);
      if (!project) throw new Error('Projeto não encontrado neste aparelho: ' + name);
      const dir = 'p/' + name;
      await registerDir(dir);
      const missing = project.assets.filter((a) => !urls.has(key(dir, a.file))).map((a) => a.name);
      return { project, path: name + '.rafa', assetsDir: dir, missing };
    },
    async listProjects() {
      const names = await idb.keys('projects');
      const out: { name: string; path: string; mtime: number }[] = [];
      for (const n of names) { const p = await idb.get<Project>('projects', n); out.push({ name: n, path: n + '.rafa', mtime: Date.parse(p?.savedAt || '') || 0 }); }
      return out.sort((a, b) => b.mtime - a.mtime);
    },
    async defaultPaths() { return { projects: 'Projetos (neste aparelho)', exports: 'Downloads', base: 'Navegador', plugins: '(plugins do app)' }; },
    async pickSavePath() { return null; },
    async pickOpenPath() { return null; },
    async pickExportPath() { return null; },
    async writeRecovery(d: RecoveryData) { await idb.put('kv', 'recovery', { ...d, writtenAt: Date.now() }); return { ok: true }; },
    async readRecovery() { const r = await idb.get<RecoveryData>('kv', 'recovery'); if (r?.assetsDir) await registerDir(r.assetsDir); return r || null; },
    async clearRecovery() { await idb.del('kv', 'recovery'); return { ok: true }; },
    async exportBegin(o) {
      if (o.presetId) throw new Error('Formatos de plugin (WebM/GIF) exigem o FFmpeg do app desktop.');
      const pixels = o.width * o.height;
      const bitrate = Math.round(pixels * o.fps * (o.quality === 'alta' ? 0.16 : o.quality === 'media' ? 0.11 : 0.07));
      const enc = new BrowserEncoder(o.width, o.height, o.fps, bitrate);
      const codec = await enc.init();
      const jobId = rid();
      jobs.set(jobId, { enc, name: o.name, fps: o.fps });
      return { jobId, outPath: `Downloads/${o.name}.mp4`, encoder: `WebCodecs ${codec}` };
    },
    async exportFrame() { throw new Error('No navegador os quadros vão direto do canvas (exportCanvasFrame).'); },
    async exportCanvasFrame(jobId, canvas, index) { await jobs.get(jobId)!.enc.addFrame(canvas, index); },
    async exportAudio(jobId, wav) { const { channels, sampleRate } = parseWav(wav); const ok = await jobs.get(jobId)!.enc.setAudio(channels, sampleRate); return { audio: ok }; },
    async exportEnd(jobId) {
      const j = jobs.get(jobId)!;
      const blob = await j.enc.finish();
      jobs.delete(jobId);
      const name = (j.name || 'video').replace(/[\\/:*?"<>|]+/g, '').trim() || 'video';
      const outPath = `Downloads/${name}.mp4`;
      await idb.put('files', 'exports/' + name + '.mp4', blob);
      urls.set(key('Downloads', name + '.mp4'), URL.createObjectURL(blob));
      return { outPath, size: blob.size, frames: 0, audio: true } as { outPath: string; size: number; frames: number };
    },
    async exportCancel(jobId) { jobs.get(jobId)?.enc.cancel(); jobs.delete(jobId); return { cancelled: true }; },
    async revealFile(p) {
      // No celular: compartilhar (salvar na galeria, enviar) ou baixar o arquivo.
      const name = p.replace(/^.*[\\/]/, '');
      const blob = await idb.get<Blob>('files', 'exports/' + name);
      if (!blob) return false;
      const file = new File([blob], name, { type: 'video/mp4' });
      const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
      if (nav.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: name }); return true; } catch { /* cancelado: baixa */ } }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
      return true;
    },
    async systemInfo(): Promise<SystemInfo> {
      const est = await idb.storageEstimate();
      const wc = await webCodecsSupport();
      const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { platform?: string } };
      let gpu: string | null = null;
      try { const c = document.createElement('canvas').getContext('webgl'); const e = c?.getExtension('WEBGL_debug_renderer_info'); gpu = c ? String(c.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : c.RENDERER)) : null; } catch { /* sem WebGL */ }
      return {
        platform: nav.userAgentData?.platform || navigator.platform || 'Navegador', cpu: `${navigator.hardwareConcurrency || '?'} threads`, cores: navigator.hardwareConcurrency || 4,
        ramTotalMB: (nav.deviceMemory || 4) * 1024, ramFreeMB: 0, gpu, vramMB: null, gpuSource: 'WebGL',
        ffmpeg: { found: wc.video, path: null, version: wc.video ? `WebCodecs (vídeo H.264${wc.audio ? ' + áudio ' + wc.audio : ', sem codificador de áudio neste navegador'})` : null, hasX264: wc.video, help: 'Este navegador não tem WebCodecs: use Chrome no Android ou Safari 16.4+ no iPhone.' },
        disk: est ? { freeMB: Math.round(((est.quota || 0) - (est.usage || 0)) / 1048576), totalMB: Math.round((est.quota || 0) / 1048576) } : null,
      };
    },
    setDirty() {},
    async exportHistory() { return ((await idb.get('kv', 'exportHistory')) as ExportHistoryEntry[]) || []; },
    async addExportHistory(e) { const l = [e, ...(((await idb.get('kv', 'exportHistory')) as ExportHistoryEntry[]) || [])].slice(0, 100); await idb.put('kv', 'exportHistory', l); return l; },
    async clearExportHistory() { await idb.put('kv', 'exportHistory', []); return []; },
    async convertAsset() { throw new Error('Este formato não abre no navegador. Converta para MP4/MP3 no computador (ou use o app desktop, que converte sozinho).'); },
    async detectSpeech(assetsDir, file, o) { return detectSpeechBrowser(urls.get(key(assetsDir, file))!, o?.noiseDb, o?.minSilence); },
    async audioEnergy(assetsDir, file, windowSec) { return energyBrowser(urls.get(key(assetsDir, file))!, windowSec); },
    async ttsVoices() { return { engine: null, voices: [], help: 'No celular a narração offline não está disponível (o navegador não grava a voz sintetizada). Configure a OpenAI em Configurações → IA → Voz, ou grave sua voz.' }; },
    async ttsSynthesize() { throw new Error('Narração offline indisponível no navegador.'); },
    async getSettings() { return maskedSettings(); },
    async updateSettings(patch: any) { // eslint-disable-line @typescript-eslint/no-explicit-any
      const s = await rawSettings();
      for (const [id, p] of Object.entries(patch?.ai?.providers || {}) as [string, Record<string, unknown>][]) {
        const cur = s.ai.providers[id] || (s.ai.providers[id] = {});
        if (p.clearKey) delete cur.apiKey; else if (typeof p.apiKey === 'string' && p.apiKey.trim()) cur.apiKey = p.apiKey.trim();
        delete p.apiKey; delete p.clearKey;
      }
      await idb.put('kv', 'settings', merge(s, patch));
      return maskedSettings();
    },
    async aiChat({ provider, system, messages, json }) {
      const c = await prov(provider);
      if (provider === 'openai' || provider === 'custom') {
        if (provider === 'openai') needKey(provider, c);
        const r = await http(String(c.baseUrl).replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', ...(c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {}) }, body: JSON.stringify({ model: c.model, messages: [{ role: 'system', content: system }, ...messages], ...(json ? { response_format: { type: 'json_object' } } : {}) }) });
        return (await r.json()).choices?.[0]?.message?.content || '';
      }
      if (provider === 'anthropic') {
        needKey(provider, c);
        const r = await http(String(c.baseUrl).replace(/\/$/, '') + '/messages', { method: 'POST', headers: { 'content-type': 'application/json', 'x-api-key': c.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }, body: JSON.stringify({ model: c.model, system, max_tokens: 4000, messages }) });
        return ((await r.json()).content || []).filter((x: { type: string }) => x.type === 'text').map((x: { text: string }) => x.text).join('');
      }
      if (provider === 'google') {
        needKey(provider, c);
        const r = await http(`${String(c.baseUrl).replace(/\/$/, '')}/models/${encodeURIComponent(c.model)}:generateContent?key=${encodeURIComponent(c.apiKey)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })), generationConfig: json ? { responseMimeType: 'application/json' } : {} }) });
        return (await r.json()).candidates?.[0]?.content?.parts?.map((p: { text: string }) => p.text).join('') || '';
      }
      if (provider === 'ollama') {
        // Ollama num PC da casa (via Tailscale/HTTPS). Usa a API compatível com OpenAI do próprio Ollama.
        const base = String(c.baseUrl || '').replace(/\/$/, '');
        if (!base) throw new Error('Configure a URL do Ollama em Configurações → IA.');
        if (location.protocol === 'https:' && base.startsWith('http:')) throw new Error('No celular o endereço do Ollama precisa ser HTTPS (ex.: https://seu-pc.tailnet.ts.net). Veja o guia "IA nos seus PCs".');
        const r = await http(base + '/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: c.model, messages: [{ role: 'system', content: system }, ...messages], ...(json ? { response_format: { type: 'json_object' } } : {}) }) });
        return (await r.json()).choices?.[0]?.message?.content || '';
      }
      throw new Error(`O provider "${provider}" não está disponível no celular (use OpenAI, Anthropic, Google, Ollama via HTTPS ou um servidor compatível).`);
    },
    async aiImage({ provider, prompt, aspect, assetsDir }) {
      const c = await prov(provider);
      let blob: Blob;
      if (provider === 'openai' || provider === 'custom') {
        if (provider === 'openai') needKey(provider, c);
        const size = aspect === '9:16' ? '1024x1536' : aspect === '16:9' ? '1536x1024' : '1024x1024';
        const j = await (await http(String(c.baseUrl).replace(/\/$/, '') + '/images/generations', { method: 'POST', headers: { 'content-type': 'application/json', ...(c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {}) }, body: JSON.stringify({ model: c.imageModel || 'gpt-image-1', prompt, size, n: 1 }) })).json();
        const d = j.data?.[0];
        blob = d?.b64_json ? new Blob([Uint8Array.from(atob(d.b64_json), (ch) => ch.charCodeAt(0))], { type: 'image/png' }) : await (await http(d.url, {})).blob();
      } else if (provider === 'stability') {
        needKey(provider, c);
        const f = new FormData(); f.append('prompt', prompt); f.append('output_format', 'png'); f.append('aspect_ratio', aspect || '1:1');
        blob = await (await http(`${String(c.baseUrl).replace(/\/$/, '')}/stable-image/generate/${c.model || 'core'}`, { method: 'POST', headers: { authorization: `Bearer ${c.apiKey}`, accept: 'image/*' }, body: f })).blob();
      } else throw new Error('Provider de imagem não suportado: ' + provider);
      return this.importAsset(assetsDir, 'ia.png', await blob.arrayBuffer());
    },
    async aiTts({ provider, text, voice, assetsDir }) {
      const c = await prov(provider);
      if (provider === 'openai') needKey(provider, c);
      const r = await http(String(c.baseUrl).replace(/\/$/, '') + '/audio/speech', { method: 'POST', headers: { 'content-type': 'application/json', ...(c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {}) }, body: JSON.stringify({ model: c.ttsModel || 'tts-1', voice: voice || c.ttsVoice || 'alloy', input: text, response_format: 'mp3' }) });
      const res = await this.importAsset(assetsDir, 'narracao.mp3', await r.arrayBuffer());
      return { ...res, engine: provider };
    },
    async aiTranscribe({ provider, assetsDir, file, language }) {
      const c = await prov(provider);
      if (provider === 'openai') needKey(provider, c);
      const blob = await idb.get<Blob>('files', key(assetsDir, file));
      const f = new FormData();
      f.append('file', blob!, file); f.append('model', c.sttModel || 'whisper-1'); f.append('response_format', 'verbose_json'); f.append('timestamp_granularities[]', 'word'); f.append('language', language || 'pt');
      const j = await (await http(String(c.baseUrl).replace(/\/$/, '') + '/audio/transcriptions', { method: 'POST', headers: { ...(c.apiKey ? { authorization: `Bearer ${c.apiKey}` } : {}) }, body: f })).json();
      return { text: j.text || '', words: (j.words || []).map((w: { word: string; start: number; end: number }) => ({ text: w.word, start: w.start, end: w.end })) };
    },
    async libraryList(kind) {
      const out: { id: string; name: string; description: string; savedAt: string; fields: [] }[] = [];
      for (const k of await idb.keys('kv', `lib:${kind}:`)) { const j = await idb.get<{ id: string; name: string; description?: string; savedAt: string; fields?: [] }>('kv', k); if (j) out.push({ id: j.id, name: j.name, description: j.description || '', savedAt: j.savedAt, fields: j.fields || [] }); }
      return out;
    },
    async librarySave({ kind, item, assets, assetsDir }) {
      const it = item as { id: string };
      for (const a of assets as { file: string }[]) { const b = await idb.get<Blob>('files', key(assetsDir, a.file)); if (b) await idb.put('files', key(`lib/${kind}/${it.id}`, a.file), b); }
      await idb.put('kv', `lib:${kind}:${it.id}`, { ...it, assets, savedAt: new Date().toISOString() });
      return { id: it.id };
    },
    async libraryLoad({ kind, id, assetsDir }) {
      const j = await idb.get<{ assets: { file: string }[] }>('kv', `lib:${kind}:${id}`);
      if (!j) throw new Error('Item da biblioteca não encontrado');
      for (const a of j.assets || []) { const b = await idb.get<Blob>('files', key(`lib/${kind}/${id}`, a.file)); if (b) { await idb.put('files', key(assetsDir, a.file), b); urls.set(key(assetsDir, a.file), URL.createObjectURL(b)); } }
      return j;
    },
    async libraryRemove({ kind, id }) { await idb.del('kv', `lib:${kind}:${id}`); return { ok: true }; },
    async pluginsList(): Promise<PluginInfo[]> {
      const disabled = ((await idb.get('kv', 'pluginsDisabled')) as string[]) || [];
      const p = examplePlugin as unknown as { id: string; name: string; version: string; description: string; contributes: PluginInfo['contributes'] };
      const effects = (p.contributes.effects || []).map((e: any) => ({ ...e, type: 'plugin:' + e.id, tint: e.tint ? { colorParam: e.tint.colorParam || null, color: e.tint.color || '#ffffff', amountParam: e.tint.amountParam || null, blend: e.tint.blend || 'overlay' } : null })); // eslint-disable-line @typescript-eslint/no-explicit-any
      return [{ id: p.id, name: p.name, version: p.version, description: p.description, source: 'app', enabled: !disabled.includes(p.id), error: null,
        contributes: { ...p.contributes, effects, exportPresets: [], templates: (p.contributes.templates || []).map((t: any) => ({ fields: [], ...t })) } }]; // eslint-disable-line @typescript-eslint/no-explicit-any
    },
    async pluginsSetEnabled({ id, enabled }) {
      const d = ((await idb.get('kv', 'pluginsDisabled')) as string[]) || [];
      await idb.put('kv', 'pluginsDisabled', enabled ? d.filter((x) => x !== id) : [...new Set([...d, id])]);
      return this.pluginsList();
    },
    async log(o) { logs = [{ t: new Date().toISOString(), level: o.level, source: o.source || 'ui', message: o.message }, ...logs].slice(0, 300); return { ok: true }; },
    async logsTail(o) { return logs.slice(0, o?.limit || 200); },
    async diagnostics() { const est = await idb.storageEstimate(); return { paths: { base: 'IndexedDB', logs: '(memória)', plugins: '(app)' }, node: '—', platform: navigator.userAgent, arch: '', uptime: Math.round(performance.now() / 1000), memoryMB: Math.round((est?.usage || 0) / 1048576) }; },
  };
}
