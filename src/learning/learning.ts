// APRENDIZADO DE PREFERÊNCIAS — o app aprende com o uso, sem treinar um modelo:
//  1) notas 👍/👎 com motivos ("fumaça demais", "personagem pequeno"…) → ajuste imediato;
//  2) correções que você faz depois da IA (aumentar o personagem, apagar a fumaça…) → viram padrão
//     quando se repetem (2 vezes);
//  3) o perfil aprendido ajusta o resultado do Director (local ou nuvem) e vai junto nos pedidos às IAs;
//  4) tudo pode ser exportado (JSONL) para treinar modelos nos seus PCs depois.
import type { Project, Scene } from '../model/types';

export type RuleKey =
  | 'subject.scale' | 'text.size' | 'title.y' | 'scene.duration' | 'camera.intensity'
  | `particles.${string}.opacity` | `particles.${string}.removed` | `particles.${string}.count`;

export interface Rule { sum: number; n: number; at: string; explicit?: boolean }
export interface LearnEvent {
  at: string; mode: 'director' | 'chat'; prompt: string; summary: string;
  rating?: 1 | -1; tags?: string[]; note?: string; corrections?: { key: string; value: number }[];
}
export interface LearningState {
  enabled: boolean;
  rules: Record<string, Rule | null>;
  events: LearnEvent[];
  examples: { prompt: string; summary: string; at: string }[];
}

export const EMPTY: LearningState = { enabled: true, rules: {}, events: [], examples: [] };

/** Motivos que a pessoa pode marcar no 👎 (e alguns no 👍). Cada um vira um ajuste concreto. */
export const FEEDBACK_TAGS: { id: string; label: string; effects: [RuleKey, number][] }[] = [
  { id: 'subject-small', label: 'Personagem pequeno', effects: [['subject.scale', 1.2]] },
  { id: 'subject-big', label: 'Personagem grande', effects: [['subject.scale', 0.85]] },
  { id: 'smoke-much', label: 'Fumaça demais', effects: [['particles.smoke.opacity', 0.55]] },
  { id: 'smoke-none', label: 'Sem fumaça', effects: [['particles.smoke.removed', 1]] },
  { id: 'fire-more', label: 'Quero mais fogo', effects: [['particles.fire.count', 1.5], ['particles.fire.opacity', 1.15]] },
  { id: 'particles-much', label: 'Efeitos demais', effects: [['particles.*.opacity', 0.7], ['particles.*.count', 0.7]] },
  { id: 'camera-fast', label: 'Câmera rápida/agitada', effects: [['camera.intensity', 0.7]] },
  { id: 'camera-still', label: 'Câmera parada', effects: [['camera.intensity', 1.35]] },
  { id: 'text-small', label: 'Texto pequeno', effects: [['text.size', 1.2]] },
  { id: 'text-big', label: 'Texto grande', effects: [['text.size', 0.85]] },
  { id: 'scenes-long', label: 'Cenas longas', effects: [['scene.duration', 0.8]] },
  { id: 'scenes-short', label: 'Cenas curtas', effects: [['scene.duration', 1.25]] },
];

const LABELS: Record<string, (v: number) => string> = {
  'subject.scale': (v) => `personagem ${v > 1 ? 'maior' : 'menor'} (${Math.round(v * 100)}%)`,
  'text.size': (v) => `texto ${v > 1 ? 'maior' : 'menor'} (${Math.round(v * 100)}%)`,
  'title.y': (v) => `título ${v < -0.2 ? 'no alto' : v > 0.2 ? 'embaixo' : 'no meio'} da tela`,
  'scene.duration': (v) => `cenas ${v > 1 ? 'mais longas' : 'mais curtas'} (${Math.round(v * 100)}%)`,
  'camera.intensity': (v) => `câmera ${v > 1 ? 'mais movimentada' : 'mais suave'} (${Math.round(v * 100)}%)`,
};
const PNAME: Record<string, string> = { smoke: 'fumaça', fire: 'fogo', '*': 'efeitos de partículas', snow: 'neve', rain: 'chuva', sparks: 'faíscas', stars: 'estrelas', confetti: 'confete', dust: 'poeira', bubbles: 'bolhas' };

/** Média da regra: multiplicadores usam média geométrica; posições, média simples. */
export function ruleValue(key: string, r: Rule): number {
  if (key === 'title.y' || key.endsWith('.removed')) return r.sum / r.n;
  return Math.exp(r.sum / r.n);
}

/** Regra ativa: marcada explicitamente (👎 + motivo) ou observada pelo menos 2 vezes. */
export function activeRules(L: LearningState): { key: string; value: number; n: number; explicit: boolean; label: string }[] {
  if (!L.enabled) return [];
  const out = [];
  for (const [key, r] of Object.entries(L.rules || {})) {
    if (!r || r.n < 1) continue;
    if (!r.explicit && r.n < 2) continue;
    const value = ruleValue(key, r);
    if (key.endsWith('.removed') && value < 0.5) continue;
    if (!key.endsWith('.removed') && key !== 'title.y' && Math.abs(value - 1) < 0.04) continue;
    out.push({ key, value, n: r.n, explicit: !!r.explicit, label: describe(key, value) });
  }
  return out;
}

export function describe(key: string, v: number): string {
  if (LABELS[key]) return LABELS[key](v);
  const m = key.match(/^particles\.([^.]+)\.(opacity|removed|count)$/);
  if (m) {
    const n = PNAME[m[1]] || m[1];
    if (m[2] === 'removed') return `não usar ${n}`;
    if (m[2] === 'opacity') return `${n} ${v > 1 ? 'mais forte' : 'mais leve'} (${Math.round(v * 100)}%)`;
    return `${v > 1 ? 'mais' : 'menos'} ${n} (${Math.round(v * 100)}%)`;
  }
  return key;
}

/** Acrescenta uma observação a uma regra. Multiplicadores entram em log, para a média ser simétrica. */
export function observe(L: LearningState, key: string, value: number, explicit = false): LearningState {
  const rules = { ...L.rules };
  const cur = rules[key] || { sum: 0, n: 0, at: '' };
  const v = key === 'title.y' || key.endsWith('.removed') ? value : Math.log(Math.max(0.2, Math.min(5, value)));
  // Novas observações valem mais que as antigas (no máximo 8 lembradas por regra).
  const n = Math.min(cur.n, 7);
  const sum = cur.n ? (cur.sum / cur.n) * n : 0;
  rules[key] = { sum: sum + v, n: n + 1, at: new Date().toISOString(), explicit: cur.explicit || explicit };
  return { ...L, rules };
}

// ---------------- correções depois da IA ----------------
export interface Snapshot { at: number; mode: 'director' | 'chat'; prompt: string; summary: string; clips: Record<string, SnapClip>; scenes: Record<string, number>; H: number }
interface SnapClip { type: string; scale: number; opacity: number; size?: number; y: number; preset?: string; background?: boolean; sceneId: string }

export function snapshot(p: Project, clipIds: string[], sceneIds: string[], mode: 'director' | 'chat', prompt: string, summary: string): Snapshot {
  const clips: Record<string, SnapClip> = {};
  for (const s of p.scenes) for (const c of s.clips) {
    if (!clipIds.includes(c.id)) continue;
    clips[c.id] = {
      type: c.type, scale: c.transform.scale, opacity: c.transform.opacity, y: c.transform.y, sceneId: s.id,
      size: c.type === 'text' ? (c as { style: { size: number } }).style.size : undefined,
      preset: c.type === 'particles' ? (c as { preset: string }).preset : undefined,
      background: c.type === 'image' && c.name.startsWith('Cenário'),
    };
  }
  const scenes: Record<string, number> = {};
  for (const s of p.scenes) if (sceneIds.includes(s.id)) scenes[s.id] = s.duration;
  return { at: Date.now(), mode, prompt, summary, clips, scenes, H: p.settings.height };
}

/** Compara o que a IA criou com o estado atual: cada mudança relevante vira uma correção. */
export function diffCorrections(snap: Snapshot, p: Project): { key: string; value: number }[] {
  const out: { key: string; value: number }[] = [];
  const now = new Map<string, Scene['clips'][number]>();
  const sceneOf = new Map<string, Scene>();
  for (const s of p.scenes) { sceneOf.set(s.id, s); for (const c of s.clips) now.set(c.id, c); }
  const scaleRatios: number[] = [], textRatios: number[] = [];
  for (const [id, a] of Object.entries(snap.clips)) {
    const c = now.get(id);
    if (!sceneOf.has(a.sceneId)) continue; // a cena inteira foi apagada: não diz nada sobre o clipe
    if (!c) { if (a.type === 'particles') out.push({ key: `particles.${a.preset}.removed`, value: 1 }); continue; }
    if (a.type === 'image' && !a.background && a.scale > 0 && Math.abs(c.transform.scale / a.scale - 1) > 0.08) scaleRatios.push(c.transform.scale / a.scale);
    if (a.type === 'particles' && a.opacity > 0 && Math.abs(c.transform.opacity / a.opacity - 1) > 0.1) out.push({ key: `particles.${a.preset}.opacity`, value: c.transform.opacity / a.opacity });
    if (a.type === 'particles') out.push({ key: `particles.${a.preset}.removed`, value: 0 });
    if (a.type === 'text' && a.size) {
      const sz = (c as { style: { size: number } }).style.size;
      if (Math.abs(sz / a.size - 1) > 0.08) textRatios.push(sz / a.size);
      if (Math.abs(c.transform.y - a.y) > snap.H * 0.08) out.push({ key: 'title.y', value: c.transform.y / snap.H });
    }
  }
  const avg = (xs: number[]) => Math.exp(xs.reduce((s, x) => s + Math.log(x), 0) / xs.length);
  if (scaleRatios.length) out.push({ key: 'subject.scale', value: avg(scaleRatios) });
  if (textRatios.length) out.push({ key: 'text.size', value: avg(textRatios) });
  const durs = Object.entries(snap.scenes).filter(([id]) => sceneOf.has(id)).map(([id, d]) => sceneOf.get(id)!.duration / d).filter((r) => Math.abs(r - 1) > 0.1);
  if (durs.length) out.push({ key: 'scene.duration', value: avg(durs) });
  return out;
}

// ---------------- aplicar o perfil no que a IA criou ----------------
function ruleFor(rules: ReturnType<typeof activeRules>, key: string) { return rules.find((r) => r.key === key)?.value; }

/** Ajusta os clipes/cenas recém-criados pelo Director conforme o perfil. Devolve o que mudou. */
export function adaptCreated(p: Project, clipIds: string[], sceneIds: string[], L: LearningState): string[] {
  const rules = activeRules(L);
  if (!rules.length) return [];
  const applied = new Set<string>();
  const H = p.settings.height;
  // duração das cenas (escala também clipes e keyframes da cena)
  const dm = ruleFor(rules, 'scene.duration');
  if (dm) {
    for (const s of p.scenes) {
      if (!sceneIds.includes(s.id)) continue;
      const k = Math.max(0.5, Math.min(2, dm));
      s.duration = Math.round(s.duration * k * 100) / 100;
      for (const c of s.clips) {
        c.start = Math.round(c.start * k * 1000) / 1000; c.duration = Math.round(c.duration * k * 1000) / 1000;
        for (const list of Object.values(c.keyframes || {})) for (const kf of list || []) kf.t *= k;
      }
      for (const list of Object.values(s.camera.keyframes || {})) for (const kf of list || []) kf.t *= k;
      applied.add('scene.duration');
    }
  }
  const ci = ruleFor(rules, 'camera.intensity');
  for (const s of p.scenes) {
    if (!sceneIds.includes(s.id)) continue;
    if (ci) {
      // aproxima ou afasta os valores da câmera do neutro
      const neutral: Record<string, number> = { zoom: 100, x: s.camera.transform.x, y: s.camera.transform.y, rotation: 0, shake: 0 };
      for (const [prop, list] of Object.entries(s.camera.keyframes || {})) {
        const n0 = neutral[prop]; if (n0 == null) continue;
        for (const kf of list || []) kf.value = n0 + (kf.value - n0) * ci;
      }
      applied.add('camera.intensity');
    }
    s.clips = s.clips.filter((c) => {
      if (!clipIds.includes(c.id) || c.type !== 'particles') return true;
      const preset = (c as { preset: string }).preset;
      const removed = ruleFor(rules, `particles.${preset}.removed`);
      if (removed != null && removed >= 0.5) { applied.add(`particles.${preset}.removed`); return false; }
      return true;
    });
    for (const c of s.clips) {
      if (!clipIds.includes(c.id)) continue;
      if (c.type === 'image' && !c.name.startsWith('Cenário')) {
        const m = ruleFor(rules, 'subject.scale');
        if (m) {
          c.transform.scale = Math.round(c.transform.scale * m);
          for (const kf of c.keyframes?.scale || []) kf.value *= m;
          applied.add('subject.scale');
        }
      }
      if (c.type === 'particles') {
        const preset = (c as { preset: string }).preset;
        const params = (c as unknown as { params: Record<string, number> }).params;
        for (const key of [`particles.${preset}.opacity`, 'particles.*.opacity']) {
          const m = ruleFor(rules, key);
          if (m) { c.transform.opacity = Math.max(5, Math.min(100, Math.round(c.transform.opacity * m))); applied.add(key); }
        }
        for (const key of [`particles.${preset}.count`, 'particles.*.count']) {
          const m = ruleFor(rules, key);
          if (m && params?.count) { params.count = Math.max(5, Math.round(params.count * m)); applied.add(key); }
        }
      }
      if (c.type === 'text') {
        const m = ruleFor(rules, 'text.size');
        const st = (c as { style: { size: number } }).style;
        if (m) { st.size = Math.round(st.size * m); applied.add('text.size'); }
        const ty = ruleFor(rules, 'title.y');
        if (ty != null && (c as { preset?: string }).preset !== 'legenda') { c.transform.y = Math.round(ty * H); applied.add('title.y'); }
      }
    }
  }
  return rules.filter((r) => applied.has(r.key)).map((r) => r.label);
}

/** Texto para mandar às IAs (nuvem ou PC): preferências + exemplos que a pessoa aprovou. */
export function promptContext(L: LearningState): string {
  if (!L.enabled) return '';
  const rules = activeRules(L);
  const ex = (L.examples || []).slice(-5);
  if (!rules.length && !ex.length) return '';
  let s = '\n\nPREFERÊNCIAS APRENDIDAS DESTE USUÁRIO (siga, a menos que o pedido diga o contrário):\n';
  s += rules.map((r) => '- ' + r.label).join('\n') || '- (nenhuma ainda)';
  if (ex.length) s += '\n\nPEDIDOS QUE ELE APROVOU (👍) E O QUE FOI FEITO:\n' + ex.map((e) => `- "${e.prompt.slice(0, 160)}" → ${e.summary.slice(0, 240)}`).join('\n');
  return s;
}

/** Linhas JSONL para treino futuro (pedido → resultado + nota + correções). */
export function toJsonl(L: LearningState): string {
  return (L.events || []).map((e) => JSON.stringify(e)).join('\n') + '\n';
}
