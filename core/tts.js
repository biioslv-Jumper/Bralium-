'use strict';
// Narração (Text-to-Speech) com os mecanismos de voz já instalados no computador:
//  - Windows: System.Speech (vozes do Windows) via PowerShell
//  - macOS: comando `say`
//  - Linux: espeak-ng / espeak
// Outros mecanismos (Piper, Coqui, APIs) entram como providers na Fase 6.
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function which(cmd) {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { encoding: 'utf8' });
  return r.status === 0 ? r.stdout.split(/\r?\n/)[0].trim() : null;
}

function engine() {
  if (process.env.RAFA_TTS_TEST === '1') return 'test';
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'darwin' && which('say')) return 'mac';
  if (which('espeak-ng')) return 'espeak-ng';
  if (which('espeak')) return 'espeak';
  return null;
}

function runPs(script) {
  return spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', timeout: 120000 });
}

function voices() {
  const e = engine();
  if (!e) return { engine: null, voices: [], help: helpText() };
  if (e === 'test') return { engine: 'test', voices: [{ id: 'teste', name: 'Tom de teste (somente testes automáticos)', lang: 'pt-BR' }] };
  if (e === 'windows') {
    const r = runPs('Add-Type -AssemblyName System.Speech; (New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | % { $_.VoiceInfo } | Select-Object Name,Culture | ConvertTo-Json');
    try {
      let list = JSON.parse(r.stdout || '[]');
      if (!Array.isArray(list)) list = [list];
      return { engine: e, voices: list.map((v) => ({ id: v.Name, name: v.Name, lang: String(v.Culture?.Name || v.Culture || '') })) };
    } catch (_) { return { engine: e, voices: [], help: 'Nenhuma voz do Windows encontrada.' }; }
  }
  if (e === 'mac') {
    const r = spawnSync('say', ['-v', '?'], { encoding: 'utf8' });
    return { engine: e, voices: r.stdout.split('\n').filter(Boolean).map((l) => { const m = /^(.+?)\s{2,}(\S+)/.exec(l); return m ? { id: m[1].trim(), name: m[1].trim(), lang: m[2] } : null; }).filter(Boolean) };
  }
  const r = spawnSync(e, ['--voices'], { encoding: 'utf8' });
  const list = r.stdout.split('\n').slice(1).filter(Boolean).map((l) => { const c = l.trim().split(/\s+/); return { id: c[4] || c[1], name: `${c[3]} (${c[1]})`, lang: c[1] }; });
  return { engine: e, voices: list };
}

function helpText() {
  if (process.platform === 'linux') return 'Instale o espeak-ng (ex.: sudo apt install espeak-ng) para gerar narração offline.';
  return 'Nenhum mecanismo de voz encontrado.';
}

function xmlEscape(s) { return s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c])); }

/**
 * Gera um WAV. rate: 0.5–2 (1 = normal), pitch: -50..50 (%), volume: 0–100.
 */
async function synthesize({ text, voice, rate = 1, pitch = 0, volume = 100, outPath }) {
  const e = engine();
  if (!e) throw new Error(helpText());
  if (!text || !text.trim()) throw new Error('Escreva o texto da narração.');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const exec = (cmd, args, opts = {}) => new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'], ...opts });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    p.on('error', reject);
    p.on('close', (code) => code === 0 ? resolve() : reject(new Error(err.trim() || `${cmd} falhou`)));
  });
  if (e === 'test') {
    // Duplo de teste: gera um tom com duração proporcional ao texto (para validar o fluxo sem mecanismo de voz).
    const { findFfmpeg } = require('./ffmpeg');
    const dur = Math.max(1, text.split(/\s+/).length * 0.38 / rate);
    await exec(findFfmpeg().path, ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', `sine=f=${220 + pitch * 2}:d=${dur}`, '-af', `volume=${volume / 100}`, outPath]);
  } else if (e === 'windows') {
    const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-BR"><prosody rate="${Math.round((rate - 1) * 100)}%" pitch="${pitch >= 0 ? '+' : ''}${pitch}%" volume="${volume}">${xmlEscape(text)}</prosody></speak>`;
    const ssmlFile = outPath + '.ssml';
    fs.writeFileSync(ssmlFile, ssml, 'utf8');
    const script = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; ${voice ? `$s.SelectVoice('${voice.replace(/'/g, "''")}');` : ''} $s.SetOutputToWaveFile('${outPath.replace(/'/g, "''")}'); $s.SpeakSsml([IO.File]::ReadAllText('${ssmlFile.replace(/'/g, "''")}')); $s.Dispose()`;
    const r = runPs(script);
    try { fs.unlinkSync(ssmlFile); } catch (_) {}
    if (r.status !== 0) throw new Error('Falha no TTS do Windows: ' + (r.stderr || '').trim());
  } else if (e === 'mac') {
    const aiff = outPath.replace(/\.wav$/i, '.aiff');
    await exec('say', [...(voice ? ['-v', voice] : []), '-r', String(Math.round(180 * rate)), '-o', aiff, text]);
    const { findFfmpeg } = require('./ffmpeg');
    await exec(findFfmpeg().path, ['-y', '-loglevel', 'error', '-i', aiff, '-af', `volume=${volume / 100}`, outPath]);
    try { fs.unlinkSync(aiff); } catch (_) {}
  } else {
    await exec(e, [...(voice ? ['-v', voice] : []), '-s', String(Math.round(165 * rate)), '-p', String(Math.max(0, Math.min(99, 50 + pitch))), '-a', String(Math.round(volume * 2)), '-w', outPath, text]);
  }
  if (!fs.existsSync(outPath)) throw new Error('O mecanismo de voz não gerou o arquivo.');
  return { path: outPath, size: fs.statSync(outPath).size, engine: e };
}

module.exports = { engine, voices, synthesize };
