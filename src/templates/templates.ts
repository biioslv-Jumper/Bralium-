// TEMPLATES (Fase 9): estruturas editáveis com campos ({{titulo}}, {{hook}}…). Os templates internos geram
// operações do mesmo executor da IA; templates do usuário são projetos salvos com marcadores {{campo}}.
import type { Op } from '../ai/types';
import type { ParticlePreset, Project, TransitionType } from '../model/types';
import type { CameraPresetId } from '../camera/camera';

export interface TemplateField { key: string; label: string; default: string; multiline?: boolean }

export interface StyleKit {
  bg: string[]; textPreset: string; particles: ParticlePreset | null; transition: TransitionType; cameras: CameraPresetId[];
  effects: { effect: 'vignette' | 'noise' | 'glow' | 'saturation' | 'contrast' | 'brightness' | 'glitch'; params?: Record<string, number> }[];
  captionStyle: string;
}

export const STYLE_KITS: Record<string, StyleKit> = {
  viral: { bg: ['#ff2e63', '#1b1b2f', '#08d9d6'], textPreset: 'destaque', particles: 'sparks', transition: 'flash', cameras: ['zoomIn', 'shake', 'zoomOut'], effects: [{ effect: 'saturation', params: { amount: 135 } }], captionStyle: 'tiktok' },
  gaming: { bg: ['#120a2e', '#0b2a12', '#1c0b33'], textPreset: 'neon', particles: 'sparks', transition: 'flash', cameras: ['shake', 'zoomIn', 'pan'], effects: [{ effect: 'glitch', params: { intensity: 25 } }], captionStyle: 'shorts' },
  terror: { bg: ['#0a0505', '#100808', '#050505'], textPreset: 'sutil', particles: 'smoke', transition: 'fade', cameras: ['zoomIn', 'shake', 'dolly'], effects: [{ effect: 'vignette', params: { intensity: 75 } }, { effect: 'noise', params: { amount: 25 } }, { effect: 'brightness', params: { amount: 75 } }], captionStyle: 'cinema' },
  meme: { bg: ['#ffffff', '#ffe14d', '#000000'], textPreset: 'shorts', particles: null, transition: 'none', cameras: ['zoomIn', 'shake', 'zoomIn'], effects: [], captionStyle: 'shorts' },
  curiosidade: { bg: ['#0b1d3a', '#06324a', '#14213d'], textPreset: 'titulo', particles: 'magic', transition: 'dissolve', cameras: ['zoomIn', 'pan', 'zoomOut'], effects: [{ effect: 'vignette', params: { intensity: 40 } }], captionStyle: 'destaque' },
  financas: { bg: ['#0b2418', '#0f2f22', '#111827'], textPreset: 'caixa', particles: 'dust', transition: 'slideLeft', cameras: ['pan', 'zoomIn', 'dolly'], effects: [], captionStyle: 'moderno' },
  motivacional: { bg: ['#1a1a2e', '#2a1a40', '#3a2010'], textPreset: 'titulo', particles: 'dust', transition: 'dissolve', cameras: ['cinematic', 'dolly', 'zoomOut'], effects: [{ effect: 'vignette', params: { intensity: 50 } }, { effect: 'glow', params: { radius: 18, intensity: 40 } }], captionStyle: 'moderno' },
  cinematografico: { bg: ['#05070d', '#0a0f2a', '#100808'], textPreset: 'sutil', particles: 'dust', transition: 'fade', cameras: ['cinematic', 'dolly', 'reveal'], effects: [{ effect: 'vignette', params: { intensity: 60 } }, { effect: 'contrast', params: { amount: 115 } }], captionStyle: 'cinema' },
  noticias: { bg: ['#101820', '#1b2735', '#0f1419'], textPreset: 'caixa', particles: null, transition: 'wipe', cameras: ['zoomIn', 'pan', 'zoomIn'], effects: [], captionStyle: 'classico' },
  musica: { bg: ['#1c0b33', '#33081e', '#08263a'], textPreset: 'neon', particles: 'stars', transition: 'zoom', cameras: ['rotate', 'zoomIn', 'pan'], effects: [{ effect: 'glow', params: { radius: 24, intensity: 70 } }], captionStyle: 'destaque' },
};

export interface BuiltinTemplate { id: string; label: string; emoji: string; style: keyof typeof STYLE_KITS; description: string; fields: TemplateField[]; duration: number }

const SHORTS_FIELDS: TemplateField[] = [
  { key: 'titulo', label: 'Título', default: 'TÍTULO DO VÍDEO' },
  { key: 'hook', label: 'Gancho (primeiros segundos)', default: 'Você não vai acreditar nisso…' },
  { key: 'principal', label: 'Cena principal', default: 'O ponto principal do vídeo', multiline: true },
  { key: 'info', label: 'Informação', default: 'Um detalhe que surpreende', multiline: true },
  { key: 'cta', label: 'Chamada final (CTA)', default: 'Siga para mais!' },
  { key: 'imagens', label: 'Imagens (nomes dos assets, separados por vírgula)', default: '' },
];

export const BUILTIN_TEMPLATES: BuiltinTemplate[] = [
  { id: 'viral', label: 'Vídeo viral', emoji: '🔥', style: 'viral', description: 'Cortes rápidos, flash e texto grande', fields: SHORTS_FIELDS, duration: 15 },
  { id: 'gaming', label: 'Gaming', emoji: '🎮', style: 'gaming', description: 'Neon, glitch e tremor', fields: SHORTS_FIELDS, duration: 20 },
  { id: 'terror', label: 'Terror', emoji: '👻', style: 'terror', description: 'Escuro, fumaça, vinheta e grão', fields: SHORTS_FIELDS, duration: 20 },
  { id: 'meme', label: 'Meme', emoji: '😂', style: 'meme', description: 'Texto de meme, zoom e tremor', fields: SHORTS_FIELDS, duration: 10 },
  { id: 'curiosidade', label: 'Curiosidade', emoji: '📚', style: 'curiosidade', description: 'Fatos com destaque e brilhos', fields: SHORTS_FIELDS, duration: 30 },
  { id: 'financas', label: 'Finanças', emoji: '💰', style: 'financas', description: 'Caixas de texto limpas e slide', fields: SHORTS_FIELDS, duration: 30 },
  { id: 'motivacional', label: 'Motivacional', emoji: '🚀', style: 'motivacional', description: 'Câmera lenta e brilho suave', fields: SHORTS_FIELDS, duration: 20 },
  { id: 'cinematografico', label: 'Cinematográfico', emoji: '🎬', style: 'cinematografico', description: 'Revelação, vinheta e contraste', fields: SHORTS_FIELDS, duration: 20 },
  { id: 'noticias', label: 'Notícias', emoji: '📰', style: 'noticias', description: 'Manchetes em caixa e wipe', fields: SHORTS_FIELDS, duration: 30 },
  { id: 'musica', label: 'Música', emoji: '🎵', style: 'musica', description: 'Estrelas, glow e rotação', fields: SHORTS_FIELDS, duration: 15 },
];

/** Monta as operações da estrutura Título → Gancho → Principal → Informação → CTA. */
export function templateOps(t: BuiltinTemplate, values: Record<string, string>, opts: { format?: string; duration?: number; H?: number } = {}): Op[] {
  const kit = STYLE_KITS[t.style];
  const v = (k: string) => (values[k] ?? t.fields.find((f) => f.key === k)?.default ?? '').trim();
  const D = opts.duration || t.duration;
  const H = opts.H || 1920;
  const blocks = [
    { name: 'Título', text: v('titulo'), share: 0.16, preset: 'titulo' },
    { name: 'Gancho', text: v('hook'), share: 0.18, preset: kit.textPreset },
    { name: 'Cena principal', text: v('principal'), share: 0.28, preset: kit.textPreset },
    { name: 'Informação', text: v('info'), share: 0.22, preset: kit.textPreset },
    { name: 'CTA', text: v('cta'), share: 0.16, preset: 'destaque' },
  ].filter((b) => b.text);
  const total = blocks.reduce((a, b) => a + b.share, 0);
  const images = v('imagens').split(',').map((s) => s.trim()).filter(Boolean);
  const ops: Op[] = [{ op: 'clearProject' }, { op: 'setFormat', preset: opts.format || 'tiktok' }, { op: 'setProjectName', name: v('titulo').slice(0, 60) || t.label }];
  blocks.forEach((b, i) => {
    const ref = `$${i + 1}`;
    ops.push({ op: 'addScene', name: b.name, duration: Math.max(1, Math.round((D * b.share / total) * 10) / 10), background: kit.bg[i % kit.bg.length] });
    if (images.length) ops.push({ op: 'addImage', scene: ref, asset: images[i % images.length], fit: 'cover', label: 'img' + i });
    ops.push({ op: 'addText', scene: ref, text: b.text, preset: b.preset, animIn: i === 0 ? 'zoom' : t.style === 'terror' ? 'fade' : t.style === 'noticias' ? 'slideLeft' : 'pop', y: i === 0 ? Math.round(-H * 0.05) : 0, label: 'txt' + i });
    ops.push({ op: 'camera', scene: ref, preset: kit.cameras[i % kit.cameras.length], intensity: 0.8 });
    if (kit.particles) ops.push({ op: 'addParticles', scene: ref, preset: kit.particles });
    for (const fx of kit.effects) ops.push({ op: 'addEffect', scene: ref, effect: fx.effect, params: fx.params });
    if (i > 0 && kit.transition !== 'none') ops.push({ op: 'transition', scene: ref, type: kit.transition, duration: kit.transition === 'flash' ? 0.25 : 0.5 });
  });
  ops.push({ op: 'deleteScene', scene: 1 });
  return ops;
}

// ---------- Templates do usuário (projetos com {{campos}}) ----------

const RX = /\{\{\s*([\p{L}\w-]+)\s*\}\}/gu;

/** Encontra os campos {{…}} em textos, legendas, nomes e notas de cena. */
export function extractPlaceholders(p: Project): string[] {
  const set = new Set<string>();
  const scan = (s?: string) => { if (s) for (const m of s.matchAll(RX)) set.add(m[1]); };
  scan(p.name);
  for (const s of p.scenes) {
    scan(s.name); scan(s.notes);
    for (const c of s.clips) { scan(c.name); if (c.type === 'text' || c.type === 'subtitle') scan(c.text); }
  }
  return [...set];
}

/** Preenche os campos de uma cópia do projeto. Campos "imagem…" trocam a imagem do clipe que tem esse nome. */
export function fillTemplate(p: Project, values: Record<string, string>): Project {
  const out: Project = JSON.parse(JSON.stringify(p));
  const rep = (s: string) => s.replace(RX, (_, k) => values[k] ?? '');
  out.name = rep(out.name);
  for (const s of out.scenes) {
    s.name = rep(s.name);
    if (s.notes) s.notes = rep(s.notes);
    for (const c of s.clips) {
      const placeholder = [...c.name.matchAll(RX)].map((m) => m[1])[0];
      if (c.type === 'image' && placeholder && values[placeholder]) {
        const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
        const a = out.assets.find((x) => x.kind === 'image' && (x.id === values[placeholder] || norm(x.name).includes(norm(values[placeholder]))));
        if (a) c.assetId = a.id;
      }
      c.name = rep(c.name);
      if (c.type === 'text' || c.type === 'subtitle') { c.text = rep(c.text); if (c.type === 'subtitle') c.words = []; }
    }
  }
  return out;
}

/** CSV/TSV com cabeçalho → linhas { campo: valor }. Aceita vírgula, ponto e vírgula ou tab; aspas para campos com separador. */
export function parseBatch(text: string): Record<string, string>[] {
  const lines = text.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (lines.length < 2) return [];
  const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const parse = (line: string) => {
    const out: string[] = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (ch === sep && !q) { out.push(cur); cur = ''; }
      else cur += ch;
    }
    out.push(cur);
    return out.map((s) => s.trim());
  };
  const head = parse(lines[0]).map((h) => h.toLowerCase());
  return lines.slice(1).map((l) => { const c = parse(l); return Object.fromEntries(head.map((h, i) => [h, c[i] ?? ''])); });
}
