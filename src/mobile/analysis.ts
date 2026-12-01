// Análise de áudio no navegador (sem FFmpeg): energia por janela e detecção de fala/silêncio,
// com o mesmo formato de resultado do serviço local.
async function decode(url: string): Promise<AudioBuffer> {
  const data = await (await fetch(url)).arrayBuffer();
  const Ctx = (window.OfflineAudioContext || (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext);
  const ctx = new Ctx(1, 1, 44100);
  return ctx.decodeAudioData(data);
}

function rmsWindows(buf: AudioBuffer, windowSec: number): number[] {
  const n = Math.max(1, Math.floor(buf.sampleRate * windowSec));
  const chans = Array.from({ length: buf.numberOfChannels }, (_, i) => buf.getChannelData(i));
  const out: number[] = [];
  for (let i = 0; i + n <= buf.length; i += n) {
    let sum = 0;
    for (let j = i; j < i + n; j++) { let v = 0; for (const c of chans) v += c[j]; v /= chans.length; sum += v * v; }
    out.push(Math.sqrt(sum / n));
  }
  return out;
}

export async function energyBrowser(url: string, windowSec = 0.05) {
  const buf = await decode(url);
  return { windowSec, values: rmsWindows(buf, windowSec) };
}

export async function detectSpeechBrowser(url: string, noiseDb = -35, minSilence = 0.3) {
  const buf = await decode(url);
  const win = 0.01;
  const rms = rmsWindows(buf, win);
  const thr = Math.pow(10, noiseDb / 20);
  const silences: { start: number; end: number }[] = [];
  let s0: number | null = null;
  rms.forEach((v, i) => {
    const t = i * win;
    if (v < thr) { if (s0 == null) s0 = t; }
    else if (s0 != null) { if (t - s0 >= minSilence) silences.push({ start: s0, end: t }); s0 = null; }
  });
  const duration = buf.duration;
  if (s0 != null && duration - s0 >= minSilence) silences.push({ start: s0, end: duration });
  const speech: { start: number; end: number }[] = [];
  let t = 0;
  for (const s of silences) { if (s.start - t > 0.05) speech.push({ start: t, end: s.start }); t = s.end; }
  if (duration - t > 0.05) speech.push({ start: t, end: duration });
  const r = (x: number) => Math.round(x * 1000) / 1000;
  return { duration: r(duration), silences: silences.map((x) => ({ start: r(x.start), end: r(x.end) })), speech: speech.map((x) => ({ start: r(x.start), end: r(x.end) })) };
}
