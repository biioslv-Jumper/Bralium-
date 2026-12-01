'use strict';
// Detecção de recursos do sistema (CPU, RAM, GPU, VRAM, FFmpeg).
const os = require('os');
const { spawnSync } = require('child_process');
const { findFfmpeg } = require('./ffmpeg');

function detectNvidia() {
  try {
    const r = spawnSync('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader,nounits'], { encoding: 'utf8', timeout: 4000 });
    if (r.status === 0 && r.stdout.trim()) {
      const [name, mem] = r.stdout.trim().split('\n')[0].split(',').map((s) => s.trim());
      return { name, vramMB: Number(mem) || null, source: 'nvidia-smi' };
    }
  } catch (_) {}
  return null;
}

function detectWindowsGpu() {
  if (process.platform !== 'win32') return null;
  try {
    const r = spawnSync('powershell', ['-NoProfile', '-Command',
      'Get-CimInstance Win32_VideoController | Select-Object -First 1 Name,AdapterRAM | ConvertTo-Json'], { encoding: 'utf8', timeout: 8000 });
    if (r.status === 0) {
      const j = JSON.parse(r.stdout);
      // AdapterRAM é limitado a 4 GB pelo WMI; serve como estimativa.
      return { name: j.Name, vramMB: j.AdapterRAM ? Math.round(j.AdapterRAM / 1048576) : null, source: 'WMI' };
    }
  } catch (_) {}
  return null;
}

function detectMacGpu() {
  if (process.platform !== 'darwin') return null;
  try {
    const r = spawnSync('system_profiler', ['SPDisplaysDataType', '-json'], { encoding: 'utf8', timeout: 8000 });
    const d = JSON.parse(r.stdout).SPDisplaysDataType?.[0];
    if (d) {
      const vram = d.spdisplays_vram || d['spdisplays_vram_shared'] || '';
      const n = parseInt(vram, 10);
      return { name: d.sppci_model || d._name, vramMB: /GB/i.test(vram) ? n * 1024 : (n || null), source: 'system_profiler' };
    }
  } catch (_) {}
  return null;
}

function ffmpegHelp() {
  if (process.platform === 'win32') return 'Rode "npm install" na pasta do Rafa Studio (instala o ffmpeg-static). Alternativa: winget install Gyan.FFmpeg e reinicie o app, ou defina RAFA_FFMPEG com o caminho do ffmpeg.exe.';
  if (process.platform === 'darwin') return 'Rode "npm install" (ffmpeg-static) ou instale com: brew install ffmpeg.';
  return 'Rode "npm install" (ffmpeg-static) ou instale com: sudo apt install ffmpeg.';
}

function diskInfo() {
  try {
    const { dirs } = require('./paths');
    const st = require('fs').statfsSync(dirs().base);
    return { freeMB: Math.round((st.bavail * st.bsize) / 1048576), totalMB: Math.round((st.blocks * st.bsize) / 1048576) };
  } catch (_) { return null; }
}

function systemInfo() {
  const cpus = os.cpus() || [];
  const gpu = detectNvidia() || detectWindowsGpu() || detectMacGpu();
  return {
    platform: `${os.type()} ${os.release()} (${process.arch})`,
    cpu: cpus[0] ? cpus[0].model.trim() : 'desconhecida',
    cores: cpus.length,
    ramTotalMB: Math.round(os.totalmem() / 1048576),
    ramFreeMB: Math.round(os.freemem() / 1048576),
    gpu: gpu ? gpu.name : null,
    vramMB: gpu ? gpu.vramMB : null,
    gpuSource: gpu ? gpu.source : null,
    ffmpeg: { ...findFfmpeg(), help: ffmpegHelp() },
    disk: diskInfo(),
  };
}

module.exports = { systemInfo };
