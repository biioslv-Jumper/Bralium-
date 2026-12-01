'use strict';
// AI PROVIDERS (lado do serviço local): chamadas a modelos externos ou locais.
// A interface só envia o pedido; chaves e URLs ficam nas configurações locais.
// Nenhuma função aqui executa comandos do sistema operacional a pedido da IA.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');
const { providerConfig } = require('./settings');
const { findFfmpeg } = require('./ffmpeg');

const TEXT_PROVIDERS = ['openai', 'anthropic', 'google', 'ollama', 'custom'];

async function http(url, opts, timeoutMs = 120000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...opts, signal: ctl.signal });
    if (!r.ok) {
      let detail = '';
      try { detail = (await r.text()).slice(0, 400); } catch (_) {}
      throw new Error(`HTTP ${r.status} em ${new URL(url).host}: ${detail}`);
    }
    return r;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Tempo esgotado ao chamar o provider de IA.');
    throw e;
  } finally { clearTimeout(timer); }
}

function needKey(id, cfg) { if (!cfg.apiKey) throw new Error(`Configure a chave de API do provider "${id}" em Configurações → IA.`); }

/**
 * Conversa com um LLM e devolve o texto da resposta. `json`: pede saída em JSON.
 * messages: [{ role: 'user'|'assistant', content }]
 */
async function chat({ provider, system, messages, json = true, maxTokens = 4000 }) {
  if (!TEXT_PROVIDERS.includes(provider)) throw new Error('Provider de texto desconhecido: ' + provider);
  const cfg = providerConfig(provider);
  if (provider === 'openai' || provider === 'custom') {
    if (provider === 'openai') needKey(provider, cfg);
    if (!cfg.baseUrl) throw new Error('Informe a URL base do provider personalizado (compatível com a API da OpenAI).');
    const r = await http(cfg.baseUrl.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}) },
      body: JSON.stringify({ model: cfg.model, messages: [{ role: 'system', content: system }, ...messages], ...(json ? { response_format: { type: 'json_object' } } : {}), max_tokens: maxTokens }),
    });
    const j = await r.json();
    return j.choices?.[0]?.message?.content || '';
  }
  if (provider === 'anthropic') {
    needKey(provider, cfg);
    const r = await http(cfg.baseUrl.replace(/\/$/, '') + '/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: cfg.model, system, max_tokens: maxTokens, messages }),
    });
    const j = await r.json();
    return (j.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  }
  if (provider === 'google') {
    needKey(provider, cfg);
    const url = `${cfg.baseUrl.replace(/\/$/, '')}/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.apiKey)}`;
    const r = await http(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: json ? { responseMimeType: 'application/json' } : {},
      }),
    });
    const j = await r.json();
    return j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') || '';
  }
  // ollama (modelo local)
  const r = await http((cfg.baseUrl || 'http://127.0.0.1:11434').replace(/\/$/, '') + '/api/chat', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model: cfg.model, stream: false, ...(json ? { format: 'json' } : {}), messages: [{ role: 'system', content: system }, ...messages] }),
  }, 300000);
  const j = await r.json();
  return j.message?.content || '';
}

/** Gera uma imagem e grava em assetsDir. */
async function image({ provider, prompt, aspect = '1:1', assetsDir, isAllowed }) {
  if (!isAllowed(assetsDir)) throw new Error('Pasta de assets não autorizada.');
  const cfg = providerConfig(provider);
  let bytes;
  if (provider === 'openai' || provider === 'custom') {
    if (provider === 'openai') needKey(provider, cfg);
    const size = aspect === '9:16' ? '1024x1536' : aspect === '16:9' ? '1536x1024' : '1024x1024';
    const r = await http(cfg.baseUrl.replace(/\/$/, '') + '/images/generations', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}) },
      body: JSON.stringify({ model: cfg.imageModel || 'gpt-image-1', prompt, size, n: 1 }),
    }, 240000);
    const j = await r.json();
    const d = j.data?.[0];
    if (d?.b64_json) bytes = Buffer.from(d.b64_json, 'base64');
    else if (d?.url) bytes = Buffer.from(await (await http(d.url, {})).arrayBuffer());
    else throw new Error('O provider não retornou imagem.');
  } else if (provider === 'stability') {
    needKey(provider, cfg);
    const form = new FormData();
    form.append('prompt', prompt);
    form.append('output_format', 'png');
    form.append('aspect_ratio', aspect);
    const r = await http(`${cfg.baseUrl.replace(/\/$/, '')}/stable-image/generate/${cfg.model || 'core'}`, {
      method: 'POST', headers: { authorization: `Bearer ${cfg.apiKey}`, accept: 'image/*' }, body: form,
    }, 240000);
    bytes = Buffer.from(await r.arrayBuffer());
  } else throw new Error('Provider de imagem não suportado: ' + provider);
  const file = crypto.randomBytes(4).toString('hex') + '-ia.png';
  fs.writeFileSync(path.join(assetsDir, file), bytes);
  return { file, size: bytes.length };
}

/** Voz via API (OpenAI TTS). */
async function tts({ provider, text, voice, assetsDir, isAllowed }) {
  if (!isAllowed(assetsDir)) throw new Error('Pasta de assets não autorizada.');
  if (provider !== 'openai' && provider !== 'custom') throw new Error('Provider de voz não suportado: ' + provider);
  const cfg = providerConfig(provider);
  if (provider === 'openai') needKey(provider, cfg);
  const r = await http(cfg.baseUrl.replace(/\/$/, '') + '/audio/speech', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}) },
    body: JSON.stringify({ model: cfg.ttsModel || 'tts-1', voice: voice || cfg.ttsVoice || 'alloy', input: text, response_format: 'mp3' }),
  });
  const bytes = Buffer.from(await r.arrayBuffer());
  const file = crypto.randomBytes(4).toString('hex') + '-narracao.mp3';
  fs.writeFileSync(path.join(assetsDir, file), bytes);
  return { file, size: bytes.length, engine: provider };
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', reject);
    p.on('close', (c) => (c === 0 ? resolve() : reject(new Error(err.trim().slice(-500) || `${cmd} falhou`))));
  });
}

/**
 * Transcrição com tempos por palavra.
 *  - openai: Whisper API (verbose_json, timestamps por palavra)
 *  - whisperLocal: whisper.cpp instalado no computador (binário + modelo configurados)
 */
async function transcribe({ provider, filePath, language = 'pt' }) {
  if (provider === 'openai' || provider === 'custom') {
    const cfg = providerConfig(provider);
    if (provider === 'openai') needKey(provider, cfg);
    const form = new FormData();
    form.append('file', new Blob([fs.readFileSync(filePath)]), path.basename(filePath));
    form.append('model', cfg.sttModel || 'whisper-1');
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');
    form.append('language', language);
    const r = await http(cfg.baseUrl.replace(/\/$/, '') + '/audio/transcriptions', { method: 'POST', headers: { ...(cfg.apiKey ? { authorization: `Bearer ${cfg.apiKey}` } : {}) }, body: form }, 600000);
    const j = await r.json();
    return { text: j.text || '', words: (j.words || []).map((w) => ({ text: w.word, start: w.start, end: w.end })) };
  }
  if (provider === 'whisperLocal') {
    const cfg = providerConfig('whisperLocal');
    if (!cfg.binPath || !fs.existsSync(cfg.binPath)) throw new Error('Configure o caminho do whisper.cpp (whisper-cli) em Configurações → IA.');
    if (!cfg.modelPath || !fs.existsSync(cfg.modelPath)) throw new Error('Configure o arquivo do modelo Whisper (ggml-*.bin) em Configurações → IA.');
    const wav = filePath + '.16k.wav';
    await run(findFfmpeg().path, ['-y', '-loglevel', 'error', '-i', filePath, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav]);
    const outBase = wav + '.out';
    // -ml 1 + -sow: um segmento por palavra, com tempos.
    await run(cfg.binPath, ['-m', cfg.modelPath, '-f', wav, '-l', language, '-ml', '1', '-sow', '-oj', '-of', outBase]);
    const j = JSON.parse(fs.readFileSync(outBase + '.json', 'utf8'));
    try { fs.unlinkSync(wav); fs.unlinkSync(outBase + '.json'); } catch (_) {}
    const words = (j.transcription || []).map((s) => ({ text: s.text.trim(), start: s.offsets.from / 1000, end: s.offsets.to / 1000 })).filter((w) => w.text);
    return { text: words.map((w) => w.text).join(' '), words };
  }
  throw new Error('Provider de transcrição não suportado: ' + provider);
}

module.exports = { chat, image, tts, transcribe, TEXT_PROVIDERS };
