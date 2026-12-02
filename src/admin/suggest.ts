// Sugestões automáticas a partir do que foi registrado (avaliações, correções, treinos, PCs e tarefas).
import { FEEDBACK_TAGS } from '../learning/learning';

export interface Ev { at: string; prompt: string; rating: number | null; tags: string[]; corrections: { key: string; value: number }[]; mode: string }
export interface Run { started_at: string; finished_at: string | null; status: string; duration_s: number | null; dataset_size: number | null; model: string }
export interface Dev { id: string; name: string; last_seen: string | null; status: string }
export interface Job { kind: string; status: string; created_at: string }
export interface Suggestion { fingerprint: string; title: string; details: string; priority: number; source: 'auto' }

const DAY = 86400000;
const STOP = new Set('de da do das dos um uma uns umas o a os as e em no na nos nas com para por que se sobre ao à seu sua video vídeo crie cria faça faz mostre segundos segundo cena cenas'.split(' '));

function words(s: string) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w));
}

export function suggest(evs: Ev[], runs: Run[], devs: Dev[], jobs: Job[], now = Date.now()): Suggestion[] {
  const out: Suggestion[] = [];
  const recent = evs.filter((e) => now - Date.parse(e.at) < 30 * DAY);
  const rated = recent.filter((e) => e.rating);
  const down = rated.filter((e) => e.rating === -1);
  const up = rated.filter((e) => e.rating === 1);

  // 1) motivos que se repetem
  const tagCount = new Map<string, number>();
  for (const e of down) for (const t of e.tags || []) tagCount.set(t, (tagCount.get(t) || 0) + 1);
  for (const [t, n] of tagCount) {
    if (n < 3) continue;
    const label = FEEDBACK_TAGS.find((x) => x.id === t)?.label || t;
    out.push({ fingerprint: `tag:${t}:${Math.floor(n / 3)}`, priority: 60 + n, source: 'auto', title: `"${label}" apareceu ${n}× nos 👎 dos últimos 30 dias`, details: 'O app já ajusta isso pelo perfil, mas vale mudar o padrão do Director (ou incluir no próximo treino) para resolver de vez.' });
  }

  // 2) taxa de aprovação
  if (rated.length >= 10) {
    const rate = up.length / rated.length;
    if (rate < 0.5) out.push({ fingerprint: `aprov:${Math.round(rate * 10)}`, priority: 80, source: 'auto', title: `Aprovação baixa: ${Math.round(rate * 100)}% (${up.length}/${rated.length})`, details: 'Experimente um modelo de texto maior no PC (ex.: 14B quantizado) ou treine com os exemplos aprovados. Veja abaixo quais tipos de pedido mais falham.' });
  }

  // 3) palavras que mais aparecem em pedidos reprovados (e pouco nos aprovados)
  const wd = new Map<string, number>(), wu = new Map<string, number>();
  for (const e of down) for (const w of new Set(words(e.prompt))) wd.set(w, (wd.get(w) || 0) + 1);
  for (const e of up) for (const w of new Set(words(e.prompt))) wu.set(w, (wu.get(w) || 0) + 1);
  const bad = [...wd].filter(([w, n]) => n >= 3 && n > 2 * (wu.get(w) || 0)).sort((a, b) => b[1] - a[1]).slice(0, 3);
  for (const [w, n] of bad) out.push({ fingerprint: `palavra:${w}`, priority: 50 + n, source: 'auto', title: `Pedidos com "${w}" costumam ser reprovados (${n}×)`, details: `A IA ainda não entende bem esse tipo de pedido. Dê 👍 quando acertar e corrija o resultado: isso vira exemplo de treino.` });

  // 4) pronto para treinar
  const lastRun = runs.filter((r) => r.status === 'concluido').sort((a, b) => Date.parse(b.started_at) - Date.parse(a.started_at))[0];
  const since = lastRun ? Date.parse(lastRun.started_at) : 0;
  const newGood = evs.filter((e) => Date.parse(e.at) > since && (e.rating === 1 || (e.corrections?.length ?? 0) > 0)).length;
  if (newGood >= 50) out.push({ fingerprint: `treino:${Math.floor(newGood / 50)}`, priority: 70, source: 'auto', title: `Pronto para treinar: ${newGood} exemplos novos`, details: lastRun ? `Desde o último treino (${new Date(since).toLocaleDateString()}) chegaram ${newGood} exemplos aprovados ou corrigidos.` : 'Ainda não houve treino. Com 50+ exemplos já dá para um primeiro ajuste (LoRA) no PC.' });
  else if (evs.length >= 1 && newGood < 50) out.push({ fingerprint: `coleta:${Math.floor(newGood / 10)}`, priority: 10, source: 'auto', title: `Juntando dados para o treino: ${newGood}/50 exemplos`, details: 'Avalie os resultados (👍/👎) e corrija o que não gostar — cada um vira exemplo.' });

  // 5) treinos com erro
  const errRuns = runs.filter((r) => r.status === 'erro' && now - Date.parse(r.started_at) < 7 * DAY);
  if (errRuns.length) out.push({ fingerprint: `treinoerro:${errRuns.length}`, priority: 85, source: 'auto', title: `${errRuns.length} treino(s) com erro nos últimos 7 dias`, details: 'Confira o log do PC de treino (memória de vídeo/RAM insuficiente é a causa mais comum: reduza o lote ou o tamanho do modelo).' });

  // 6) PCs fora do ar
  for (const d of devs) {
    if (!d.last_seen) continue;
    const h = (now - Date.parse(d.last_seen)) / 3600000;
    if (h > 24 && h < 24 * 30) out.push({ fingerprint: `offline:${d.id}:${Math.floor(h / 24)}`, priority: 40, source: 'auto', title: `${d.name} sem sinal há ${Math.floor(h / 24)} dia(s)`, details: 'Se ele faz parte da IA (cérebro, render ou treino), verifique se está ligado e com o Tailscale ativo.' });
  }

  // 7) tarefas falhando
  const failed = jobs.filter((j) => j.status === 'erro' && now - Date.parse(j.created_at) < 7 * DAY);
  const byKind = new Map<string, number>();
  for (const j of failed) byKind.set(j.kind, (byKind.get(j.kind) || 0) + 1);
  for (const [k, n] of byKind) if (n >= 2) out.push({ fingerprint: `joberro:${k}:${n}`, priority: 65, source: 'auto', title: `Tarefas "${k}" falharam ${n}× nesta semana`, details: 'Veja o resultado das tarefas na aba PCs e tarefas.' });

  return out.sort((a, b) => b.priority - a.priority);
}

/** Totais para a visão geral. */
export function overview(evs: Ev[], runs: Run[], now = Date.now()) {
  const rated = evs.filter((e) => e.rating);
  const trainS = runs.reduce((s, r) => s + (r.duration_s ?? (r.status === 'executando' ? Math.max(0, (now - Date.parse(r.started_at)) / 1000) : 0)), 0);
  const days: { day: string; n: number; up: number; down: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now - i * DAY); const key = d.toISOString().slice(0, 10);
    const list = evs.filter((e) => e.at.slice(0, 10) === key);
    days.push({ day: key, n: list.length, up: list.filter((e) => e.rating === 1).length, down: list.filter((e) => e.rating === -1).length });
  }
  return {
    actions: evs.length,
    week: evs.filter((e) => now - Date.parse(e.at) < 7 * DAY).length,
    approval: rated.length ? Math.round((rated.filter((e) => e.rating === 1).length / rated.length) * 100) : null,
    rated: rated.length,
    corrections: evs.filter((e) => e.corrections?.length).length,
    trainHours: trainS / 3600,
    runs: runs.length,
    days,
  };
}

export function fmtDuration(s: number | null | undefined) {
  if (s == null) return '—';
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}min` : m ? `${m}min` : `${Math.round(s)}s`;
}
