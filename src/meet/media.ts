// Câmera, microfone, tela e alto-falante — com mensagens de erro em português claro.
import { getAndroidScreen, hasAndroidScreen } from './androidScreen';
export type Quality = 'baixa' | 'media' | 'alta' | 'hd';
export const QUALITY: Record<Quality, { label: string; width: number; height: number; fps: number; kbps: number }> = {
  baixa: { label: 'Baixa (360p) — economiza dados', width: 640, height: 360, fps: 15, kbps: 300 },
  media: { label: 'Média (540p)', width: 960, height: 540, fps: 24, kbps: 700 },
  alta: { label: 'Alta (720p)', width: 1280, height: 720, fps: 30, kbps: 1500 },
  hd: { label: 'HD (1080p) — rede boa', width: 1920, height: 1080, fps: 30, kbps: 2500 },
};

export class MediaError extends Error {
  constructor(public kind: 'blocked' | 'notfound' | 'busy' | 'insecure' | 'unsupported' | 'other', message: string) { super(message); }
}

export function friendly(e: unknown, what: 'câmera' | 'microfone' | 'tela'): MediaError {
  const n = (e as { name?: string })?.name || '';
  const art = what === 'tela' ? 'a' : what === 'câmera' ? 'sua' : 'seu';
  if (!window.isSecureContext) return new MediaError('insecure', 'Abra a reunião por HTTPS (ou localhost) — o navegador só libera câmera e microfone em conexões seguras.');
  if (n === 'NotAllowedError' || n === 'SecurityError') {
    return what === 'tela' ? new MediaError('blocked', 'O compartilhamento de tela foi cancelado ou bloqueado.')
      : new MediaError('blocked', `${what === 'câmera' ? 'Sua câmera' : 'Seu microfone'} está bloqueado pelo navegador. Toque no cadeado da barra de endereço e permita o acesso.`);
  }
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return new MediaError('notfound', `Não encontrei ${art} ${what}. Verifique se está conectad${what === 'microfone' ? 'o' : 'a'}.`);
  if (n === 'NotReadableError' || n === 'AbortError') return new MediaError('busy', `Não foi possível acessar ${art} ${what}. Outro aplicativo pode estar usando.`);
  if (n === 'TypeError' && what === 'tela') return new MediaError('unsupported', 'Este navegador não permite compartilhar a tela. No celular (Android ou iPhone) nenhum navegador permite — use um computador.');
  return new MediaError('other', `Não foi possível acessar ${art} ${what}.`);
}

export async function listDevices() {
  const all = await navigator.mediaDevices.enumerateDevices();
  const name = (d: MediaDeviceInfo, i: number, kind: string) => d.label || `${kind} ${i + 1}`;
  return {
    cams: all.filter((d) => d.kind === 'videoinput').map((d, i) => ({ id: d.deviceId, label: name(d, i, 'Câmera') })),
    mics: all.filter((d) => d.kind === 'audioinput').map((d, i) => ({ id: d.deviceId, label: name(d, i, 'Microfone') })),
    outs: all.filter((d) => d.kind === 'audiooutput').map((d, i) => ({ id: d.deviceId, label: name(d, i, 'Saída') })),
  };
}

export const canPickOutput = () => typeof (HTMLMediaElement.prototype as unknown as { setSinkId?: unknown }).setSinkId === 'function';
/** Celular (Android ou iPhone/iPad)? Nos celulares os navegadores têm a função, mas sempre recusam a captura. */
export const isMobile = () => {
  const ua = navigator.userAgent;
  const uad = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  return !!uad?.mobile || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
};
export const canShareScreen = () => hasAndroidScreen() || (!!navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices && !isMobile());

export async function getCamera(deviceId: string | undefined, q: Quality, facing?: 'user' | 'environment'): Promise<MediaStreamTrack> {
  const Q = QUALITY[q];
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { ...(deviceId ? { deviceId: { exact: deviceId } } : facing ? { facingMode: facing } : {}), width: { ideal: Q.width }, height: { ideal: Q.height }, frameRate: { ideal: Q.fps } } });
    const t = s.getVideoTracks()[0];
    t.contentHint = 'motion';
    return t;
  } catch (e) { throw friendly(e, 'câmera'); }
}

export async function getMic(deviceId?: string): Promise<MediaStreamTrack> {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ audio: { ...(deviceId ? { deviceId: { exact: deviceId } } : {}), echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    return s.getAudioTracks()[0];
  } catch (e) { throw friendly(e, 'microfone'); }
}

export async function getScreen(): Promise<MediaStream> {
  if (hasAndroidScreen()) return getAndroidScreen(); // app Android do Meet Flare
  try {
    // o próprio navegador mostra a escolha: tela inteira, janela ou aba
    const s = await navigator.mediaDevices.getDisplayMedia({ video: { width: { max: 1920 }, height: { max: 1080 }, frameRate: { ideal: 15, max: 30 } }, audio: true, ...({ selfBrowserSurface: 'exclude', surfaceSwitching: 'include', systemAudio: 'include' } as object) });
    const v = s.getVideoTracks()[0];
    if (v) v.contentHint = 'detail';
    return s;
  } catch (e) { throw friendly(e, 'tela'); }
}

/** Nível de áudio (0–1) de uma faixa, para "quem está falando" e o medidor do microfone. */
let ctx: AudioContext | null = null;
export function audioCtx() { if (!ctx) ctx = new AudioContext(); if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return ctx; }
export function levelMeter(stream: MediaStream): { level: () => number; stop: () => void } {
  const c = audioCtx();
  const src = c.createMediaStreamSource(stream);
  const an = c.createAnalyser();
  an.fftSize = 512; an.smoothingTimeConstant = 0.4;
  src.connect(an);
  const buf = new Float32Array(an.fftSize);
  return {
    level: () => { an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; return Math.min(1, Math.sqrt(s / buf.length) * 4); },
    stop: () => { try { src.disconnect(); } catch { /* já desligado */ } },
  };
}
