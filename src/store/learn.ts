// Ligação do aprendizado com o app: guarda nas configurações, observa correções e aplica o perfil.
import { adaptCreated, diffCorrections, EMPTY, FEEDBACK_TAGS, LearningState, observe, promptContext, snapshot, Snapshot, toJsonl, activeRules } from '../learning/learning';
import type { Project } from '../model/types';
import { saveSettings } from './ai';
import { getState, toast } from './store';

let pending: Snapshot | null = null;
let lastEventAt: string | null = null;

export function learning(): LearningState {
  const s = getState().settings?.learning as Partial<LearningState> | undefined;
  return { ...EMPTY, ...(s || {}), rules: { ...(s?.rules || {}) }, events: s?.events || [], examples: s?.examples || [] };
}

async function persist(L: LearningState) {
  await saveSettings({ learning: { enabled: L.enabled, rules: L.rules, events: L.events.slice(-300), examples: L.examples.slice(-30) } });
  import('./cloudSync').then((m) => m.scheduleSync()).catch(() => {});
}

export function learningPrompt() { return promptContext(learning()); }

/** Chamado dentro do commit do Director: ajusta o que acabou de ser criado conforme o perfil. */
export function adaptDirectorResult(p: Project, clipIds: string[], sceneIds: string[]): string[] {
  const L = learning();
  if (!L.enabled) return [];
  return adaptCreated(p, clipIds, sceneIds, L);
}

/** Fecha a observação anterior: o que a pessoa mudou depois da IA vira correção. */
export async function finalizePending(): Promise<string[]> {
  const L0 = learning();
  if (!pending || !L0.enabled) { pending = null; return []; }
  const snap = pending; pending = null;
  const corr = diffCorrections(snap, getState().project);
  if (!corr.length) return [];
  let L = L0;
  for (const c of corr) L = observe(L, c.key, c.value);
  // "manteve o efeito" ajuda a média das regras, mas não é uma correção de verdade
  const real = corr.filter((c) => !(c.key.endsWith('.removed') && c.value === 0));
  const ev = L.events.find((e) => e.at === lastEventAt);
  if (ev) { if (real.length) ev.corrections = real; } else if (real.length) L.events.push({ at: new Date().toISOString(), mode: snap.mode, prompt: snap.prompt, summary: snap.summary, corrections: real });
  await persist(L);
  const before = new Set(activeRules(L0).map((r) => r.key));
  return activeRules(L).filter((r) => !before.has(r.key)).map((r) => r.label);
}

/** Depois de aplicar um plano: começa a observar o que foi criado. */
export async function startObserving(mode: 'director' | 'chat', prompt: string, summary: string, clipIds: string[], sceneIds: string[]) {
  const newly = await finalizePending();
  if (newly.length) toast('Aprendi com suas correções: ' + newly.join(', '), 'info', 7000);
  const L = learning();
  if (!L.enabled) return;
  if (mode === 'director' || clipIds.length) pending = snapshot(getState().project, clipIds, sceneIds, mode, prompt, summary);
  lastEventAt = new Date().toISOString();
  L.events.push({ at: lastEventAt, mode, prompt, summary });
  await persist(L);
}

/** Nota 👍/👎 com motivos. Motivos do 👎 viram ajuste na hora. */
export async function rateLast(rating: 1 | -1, tags: string[] = [], note = ''): Promise<string[]> {
  const fromCorr = await finalizePending();
  let L = learning();
  const ev = [...L.events].reverse().find((e) => e.at === lastEventAt) || L.events[L.events.length - 1];
  if (ev) { ev.rating = rating; ev.tags = tags; if (note) ev.note = note; }
  for (const id of tags) for (const [key, v] of FEEDBACK_TAGS.find((t) => t.id === id)?.effects || []) {
    if (key.includes('*')) for (const pk of ['smoke', 'fire', 'sparks', 'snow', 'rain', 'stars', 'dust']) L = observe(L, key.replace('*', pk), v, true);
    else L = observe(L, key, v, true);
  }
  if (rating === 1 && ev) L.examples.push({ prompt: ev.prompt, summary: ev.summary, at: ev.at });
  await persist(L);
  const learned = tags.map((id) => FEEDBACK_TAGS.find((t) => t.id === id)?.label).filter(Boolean) as string[];
  return [...fromCorr, ...learned];
}

export async function setLearningEnabled(enabled: boolean) { const L = learning(); L.enabled = enabled; await persist(L); }
export async function forgetRule(key: string) { await saveSettings({ learning: { rules: { [key]: null } } }); import('./cloudSync').then((m) => m.scheduleSync()).catch(() => {}); }
export async function resetLearning() {
  const L = learning();
  const rules: Record<string, null> = {};
  for (const k of Object.keys(L.rules)) rules[k] = null;
  await saveSettings({ learning: { enabled: L.enabled, rules, events: [], examples: [] } });
  pending = null;
}

export function exportDataset() {
  const blob = new Blob([toJsonl(learning())], { type: 'application/jsonl' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = `rafa-aprendizado-${new Date().toISOString().slice(0, 10)}.jsonl`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
