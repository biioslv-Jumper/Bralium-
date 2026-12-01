// Legendas animadas: palavra por palavra, letra por letra, destaque da palavra atual, karaokê, etc.
// As palavras têm tempos próprios (manuais, distribuídos ou vindos de reconhecimento de fala).
import { backOut } from '../model/easing';
import type { CaptionWord, SubtitleClip, TextStyle } from '../model/types';
import { drawText, WordStyle } from '../text/text';
import type { Ctx } from './canvas';

export const CAPTION_ANIMS: { id: SubtitleClip['captionAnim']; label: string }[] = [
  { id: 'none', label: 'Estática' },
  { id: 'wordByWord', label: 'Palavra por palavra' },
  { id: 'letterByLetter', label: 'Letra por letra' },
  { id: 'highlight', label: 'Destaque da palavra' },
  { id: 'karaoke', label: 'Karaokê' },
  { id: 'bounce', label: 'Bounce' },
  { id: 'pop', label: 'Pop' },
  { id: 'zoom', label: 'Zoom na palavra' },
  { id: 'colorChange', label: 'Mudança de cor' },
];

export const CAPTION_STYLES: { id: string; label: string; style: Partial<TextStyle>; highlight: string; anim: SubtitleClip['captionAnim'] }[] = [
  { id: 'classico', label: 'Clássico', style: { font: 'Arial', size: 54, weight: 600, color: '#ffffff', strokeWidth: 0, shadow: true, shadowBlur: 8, boxColor: 'rgba(0,0,0,0.6)', italic: false }, highlight: '#ffffff', anim: 'none' },
  { id: 'moderno', label: 'Moderno', style: { font: 'Arial', size: 66, weight: 800, color: '#ffffff', strokeWidth: 0, shadow: true, shadowBlur: 24, boxColor: null }, highlight: '#2ee6d6', anim: 'highlight' },
  { id: 'shorts', label: 'Shorts', style: { font: 'Impact', size: 86, weight: 900, color: '#ffffff', strokeColor: '#000000', strokeWidth: 12, shadow: false, boxColor: null }, highlight: '#ffe14d', anim: 'highlight' },
  { id: 'tiktok', label: 'TikTok', style: { font: 'Arial', size: 76, weight: 900, color: '#ffffff', strokeColor: '#000000', strokeWidth: 8, shadow: true, shadowBlur: 10, boxColor: null }, highlight: '#fe2c55', anim: 'pop' },
  { id: 'cinema', label: 'Cinema', style: { font: 'Georgia', size: 48, weight: 400, color: '#f3efe2', strokeWidth: 0, shadow: true, shadowBlur: 6, boxColor: null, italic: true }, highlight: '#f3efe2', anim: 'none' },
  { id: 'destaque', label: 'Destaque de palavra', style: { font: 'Arial', size: 78, weight: 900, color: '#ffffff', strokeColor: '#000000', strokeWidth: 6, shadow: false, boxColor: null }, highlight: '#7c5cff', anim: 'karaoke' },
];

/** Distribui o tempo do clipe entre as palavras, proporcional ao tamanho de cada uma. */
export function distributeWords(text: string, duration: number): CaptionWord[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const weights = words.map((w) => 0.35 + w.length);
  const total = weights.reduce((a, b) => a + b, 0);
  let t = 0;
  return words.map((w, i) => {
    const d = (weights[i] / total) * duration;
    const out = { text: w, start: Math.round(t * 1000) / 1000, end: Math.round((t + d) * 1000) / 1000 };
    t += d;
    return out;
  });
}

export function currentWordIndex(words: CaptionWord[], lt: number) {
  for (let i = 0; i < words.length; i++) if (lt >= words[i].start && lt < words[i].end) return i;
  return lt >= (words[words.length - 1]?.end ?? 0) ? words.length - 1 : -1;
}

export function drawCaption(ctx: Ctx, clip: SubtitleClip, lt: number, W: number) {
  const words = clip.words.length ? clip.words : distributeWords(clip.text, clip.duration);
  const text = words.map((w) => w.text).join(' ');
  const cur = currentWordIndex(words, lt);
  const hl = clip.highlightColor;
  const anim = clip.captionAnim;
  let visibleWords: number | undefined;
  let chars: number | undefined;
  let wordStyle: ((i: number) => WordStyle | null) | undefined;
  const prog = (i: number) => { const w = words[i]; return w ? Math.min(1, Math.max(0, (lt - w.start) / Math.max(0.05, Math.min(0.25, w.end - w.start)))) : 0; };
  switch (anim) {
    case 'wordByWord': visibleWords = cur + 1; break;
    case 'letterByLetter': {
      // Proporção de letras pelo tempo das palavras.
      const total = words.reduce((n, w) => n + w.text.length, 0) || 1;
      let shown = 0;
      for (const w of words) {
        if (lt >= w.end) shown += w.text.length;
        else if (lt > w.start) shown += Math.floor(((lt - w.start) / (w.end - w.start)) * w.text.length);
      }
      chars = shown / total;
      break;
    }
    case 'highlight': wordStyle = (i) => (i === cur ? { color: hl, scale: 1.08 } : null); break;
    case 'karaoke': wordStyle = (i) => (i === cur ? { box: hl } : i < cur ? { color: hl } : null); break;
    case 'bounce': visibleWords = cur + 1; wordStyle = (i) => (i === cur ? { dy: -Math.sin(prog(i) * Math.PI) * clip.style.size * 0.25, color: hl } : null); break;
    case 'pop': visibleWords = cur + 1; wordStyle = (i) => (i === cur ? { scale: Math.max(0.01, backOut(prog(i))), color: hl } : null); break;
    case 'zoom': wordStyle = (i) => (i === cur ? { scale: 1 + 0.25 * Math.sin(prog(i) * Math.PI / 2), color: hl } : null); break;
    case 'colorChange': wordStyle = (i) => (i <= cur ? { color: hl } : null); break;
  }
  const lay = drawText(ctx, text, clip.style, W, { chars, visibleWords, wordStyle });
  return { w: lay.width, h: lay.height };
}
