// Tempos das legendas: distribuição de palavras em trechos de fala e agrupamento em legendas.
import { round3 } from '../model/project';
import type { CaptionWord } from '../model/types';

export function weights(words: string[]) { return words.map((w) => 0.35 + w.length); }

/** Distribui palavras pelos trechos de fala (tempos globais), proporcional ao tamanho de cada palavra. */
export function timeWords(words: string[], segments: { start: number; end: number }[]): CaptionWord[] {
  const total = segments.reduce((a, s) => a + (s.end - s.start), 0);
  if (!words.length || total <= 0) return [];
  // Converte "tempo de fala" (0..total) em tempo global, pulando os silêncios.
  const toGlobal = (x: number) => {
    let acc = 0;
    for (const sg of segments) {
      const len = sg.end - sg.start;
      if (x <= acc + len + 1e-9) return { t: sg.start + (x - acc), segEnd: sg.end };
      acc += len;
    }
    const last = segments[segments.length - 1];
    return { t: last.end, segEnd: last.end };
  };
  const ws = weights(words);
  const sum = ws.reduce((a, b) => a + b, 0);
  let pos = 0;
  return words.map((w, i) => {
    const a = pos, b = pos + (ws[i] / sum) * total;
    pos = b;
    const s0 = toGlobal(a + 1e-6);
    const e0 = toGlobal(b);
    return { text: w, start: round3(s0.t), end: round3(Math.min(e0.t, s0.segEnd)) };
  });
}

/** Agrupa palavras em legendas de até N palavras (quebra também em pontuação). */
export function chunkWords(words: CaptionWord[], maxWords: number): CaptionWord[][] {
  const out: CaptionWord[][] = [];
  let cur: CaptionWord[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= maxWords || /[.!?;:]$/.test(w.text)) { out.push(cur); cur = []; }
  }
  if (cur.length) out.push(cur);
  return out;
}

