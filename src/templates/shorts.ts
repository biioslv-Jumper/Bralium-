// GERADOR DE SHORTS (Fase 8): roteiro → cenas → texto → narração → legendas → imagens → efeitos → transições → música.
import type { Op } from '../ai/types';
import { host } from '../host/host';
import { STYLE_KITS } from './templates';

export interface ShortScript { title: string; hook: string; points: string[]; cta: string; source: 'llm' | 'usuario' | 'modelo' }

export const SHORT_STYLES: { id: keyof typeof STYLE_KITS; label: string }[] = [
  { id: 'curiosidade', label: 'Curiosidade' }, { id: 'cinematografico', label: 'Cinematográfico' }, { id: 'viral', label: 'Viral' },
  { id: 'terror', label: 'Terror' }, { id: 'gaming', label: 'Gaming' }, { id: 'motivacional', label: 'Motivacional' },
  { id: 'financas', label: 'Finanças' }, { id: 'noticias', label: 'Notícias' }, { id: 'meme', label: 'Meme' }, { id: 'musica', label: 'Música' },
];

export function pointsFor(duration: number) { return Math.max(2, Math.min(7, Math.round((duration - 6) / 5))); }

/**
 * Roteiro sem LLM: usa o roteiro que o usuário escreveu (uma frase por linha) ou cria a ESTRUTURA com
 * textos-modelo claramente marcados para edição (o interpretador local não inventa fatos).
 */
export function localScript(theme: string, duration: number, userScript?: string): ShortScript {
  const lines = (userScript || '').split('\n').map((l) => l.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean);
  if (lines.length >= 2) {
    return { title: theme || lines[0], hook: lines[0], points: lines.slice(1, -1).length ? lines.slice(1, -1) : [lines[1]], cta: lines.length > 2 ? lines[lines.length - 1] : 'Siga para mais!', source: 'usuario' };
  }
  const n = pointsFor(duration);
  const t = theme.trim() || 'o tema';
  return {
    title: theme.trim().toUpperCase() || 'SEU TEMA',
    hook: `Você sabia disso sobre ${t}?`,
    points: Array.from({ length: n }, (_, i) => `[Fato ${i + 1} sobre ${t} — edite este texto]`),
    cta: `Siga para mais sobre ${t}!`,
    source: 'modelo',
  };
}

export async function llmScript(provider: string, theme: string, style: string, duration: number): Promise<ShortScript> {
  const n = pointsFor(duration);
  const text = await host.aiChat({
    provider, json: true,
    system: 'Você escreve roteiros curtos e precisos para vídeos verticais (TikTok/Shorts/Reels) em português do Brasil. Responda só com JSON.',
    messages: [{ role: 'user', content: `Tema: ${theme}\nEstilo: ${style}\nDuração: ${duration} segundos\nResponda {"title":"…","hook":"frase de gancho curta","points":["${n} frases curtas, uma por cena, com fatos verdadeiros"],"cta":"chamada final curta"}` }],
  });
  const m = /\{[\s\S]*\}/.exec(text);
  if (!m) throw new Error('Roteiro inválido');
  const j = JSON.parse(m[0]);
  if (!Array.isArray(j.points) || !j.points.length) throw new Error('Roteiro sem pontos');
  return { title: String(j.title || theme), hook: String(j.hook || ''), points: j.points.map(String).slice(0, 8), cta: String(j.cta || 'Siga para mais!'), source: 'llm' };
}

export function narrationText(s: ShortScript) {
  return [s.hook, ...s.points, s.cta].filter((x) => x && !/edite este texto/.test(x)).join(' ');
}

/** Estrutura do Short: gancho (com título) → um ponto por cena → CTA. */
export function shortOps(s: ShortScript, styleId: string, duration: number, platform: string, images: string[], withCaptions: boolean): Op[] {
  const kit = STYLE_KITS[styleId] || STYLE_KITS.curiosidade;
  const blocks = [{ name: 'Gancho', text: s.hook, weight: 1.1 }, ...s.points.map((p, i) => ({ name: `Ponto ${i + 1}`, text: p, weight: 1 + p.length / 120 })), { name: 'CTA', text: s.cta, weight: 0.8 }];
  const total = blocks.reduce((a, b) => a + b.weight, 0);
  const ops: Op[] = [{ op: 'clearProject' }, { op: 'setFormat', preset: platform }, { op: 'setProjectName', name: s.title.slice(0, 60) }];
  blocks.forEach((b, i) => {
    const ref = `$${i + 1}`;
    ops.push({ op: 'addScene', name: b.name, duration: Math.max(1.2, Math.round(((duration * b.weight) / total) * 10) / 10), background: kit.bg[i % kit.bg.length], notes: b.text });
    if (images.length) ops.push({ op: 'addImage', scene: ref, asset: images[i % images.length], fit: 'cover', label: 'img' + i });
    if (i === 0) ops.push({ op: 'addText', scene: ref, text: s.title, preset: 'titulo', y: -560, animIn: 'zoom', label: 'title' });
    // Com legendas sincronizadas, o texto da cena vira a legenda; sem elas, o texto aparece em destaque.
    if (!withCaptions || i === 0) ops.push({ op: 'addText', scene: ref, text: b.text, preset: i === blocks.length - 1 ? 'destaque' : kit.textPreset, animIn: 'pop', y: i === 0 ? 120 : 0, label: 'txt' + i });
    ops.push({ op: 'camera', scene: ref, preset: kit.cameras[i % kit.cameras.length], intensity: 0.7 });
    if (kit.particles) ops.push({ op: 'addParticles', scene: ref, preset: kit.particles });
    for (const fx of kit.effects) ops.push({ op: 'addEffect', scene: ref, effect: fx.effect, params: fx.params });
    if (i > 0 && kit.transition !== 'none') ops.push({ op: 'transition', scene: ref, type: kit.transition, duration: kit.transition === 'flash' ? 0.2 : 0.4 });
  });
  ops.push({ op: 'deleteScene', scene: 1 });
  return ops;
}
