// Importação e exportação de legendas no formato SRT.
import { sceneStarts } from '../model/project';
import type { Project } from '../model/types';

/** Interpreta SRT (00:00:01,000 --> 00:00:03,500). */
export function parseSrt(text: string): { start: number; end: number; text: string }[] {
  const toS = (t: string) => { const m = /(\d+):(\d+):(\d+)[,.](\d+)/.exec(t); return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0').slice(0, 3)) / 1000 : 0; };
  return text.replace(/\r/g, '').split(/\n\n+/).map((b) => {
    const lines = b.trim().split('\n');
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) return null;
    const [a, z] = lines[i].split('-->');
    return { start: toS(a), end: toS(z), text: lines.slice(i + 1).join('\n').replace(/<[^>]+>/g, '').trim() };
  }).filter((x): x is { start: number; end: number; text: string } => !!x && !!x.text && x.end > x.start);
}

/** Gera o SRT das legendas do projeto (para enviar junto do vídeo). */
export function exportSrt(p: Project): string {
  const starts = sceneStarts(p);
  const fmt = (t: number) => { const ms = Math.round(t * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
  const items: { s: number; e: number; t: string }[] = [];
  p.scenes.forEach((sc, i) => sc.clips.forEach((c) => { if (c.type === 'subtitle') items.push({ s: starts[i] + c.start, e: starts[i] + c.start + c.duration, t: c.text }); }));
  items.sort((a, b) => a.s - b.s);
  return items.map((it, i) => `${i + 1}\n${fmt(it.s)} --> ${fmt(it.e)}\n${it.t}\n`).join('\n');
}

