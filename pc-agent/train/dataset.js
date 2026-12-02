// Transforma as avaliações (👍/👎, motivos, correções) e as preferências aprendidas em dados de treino.
// Gera: exemplos bons (para few-shot e para LoRA), lista do que evitar, e o Modelfile do Ollama.
'use strict';

const MARK = '### Aprendido com as suas avaliações';
const clip = (s, n) => { s = String(s || '').replace(/\s+\n/g, '\n').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
const TAGS = { 'muito-longo': 'respostas longas demais', 'muito-curto': 'respostas curtas demais', errado: 'informação errada', lento: 'demora', feio: 'visual feio', 'texto-ruim': 'texto ruim', 'sem-acao': 'não fez o que foi pedido' };

/** events: linhas de learning_events; rules: learned_rules ativas. */
function buildDataset(events, rules, opts = {}) {
  const maxExamples = opts.maxExamples ?? 400;
  const seen = new Set();
  const good = [], bad = [];
  for (const e of events || []) {
    if (!e || !e.prompt) continue;
    const key = (e.app || '') + '|' + String(e.prompt).trim().toLowerCase() + '|' + String(e.summary || '').slice(0, 80);
    if (seen.has(key)) continue; seen.add(key);
    if (e.rating === 1 && e.summary) good.push(e);
    else if (e.rating === -1) bad.push(e);
  }
  const chatGood = good.filter((e) => e.app === 'rafa-chat');
  const studioGood = good.filter((e) => e.app !== 'rafa-chat');
  // exemplos SFT: conversas aprovadas + pedidos de vídeo aprovados (o que o Director fez)
  const sft = [
    ...chatGood.map((e) => ({ messages: [{ role: 'user', content: clip(e.prompt, 2000) }, { role: 'assistant', content: clip(e.summary, 4000) }] })),
    ...studioGood.map((e) => ({ messages: [{ role: 'user', content: clip(e.prompt, 1000) }, { role: 'assistant', content: `Vou criar o vídeo assim: ${clip(e.summary, 1500)}` }] })),
  ].slice(0, maxExamples);
  // o que evitar: motivos e etiquetas das respostas reprovadas
  const avoidCount = new Map();
  const bump = (k) => avoidCount.set(k, (avoidCount.get(k) || 0) + 1);
  for (const e of bad) {
    for (const t of e.tags || []) bump(TAGS[t] || t);
    if (e.note) bump(clip(e.note, 140).toLowerCase());
  }
  const avoid = [...avoidCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, n]) => (n > 1 ? `${k} (${n}x)` : k));
  const prefs = (rules || []).filter((r) => r.label).sort((a, b) => (b.n || 0) - (a.n || 0)).slice(0, 20).map((r) => String(r.label));
  const recent = (events || []).filter((e) => e.rating === 1 || e.rating === -1).slice(0, 50);
  const approval = recent.length ? recent.filter((e) => e.rating === 1).length / recent.length : null;
  return { sft, avoid, prefs, stats: { avaliacoes: good.length + bad.length, bons: good.length, ruins: bad.length, exemplos: sft.length, evitar: avoid.length, preferencias: prefs.length, ...(approval === null ? {} : { aprovacao: Math.round(approval * 1000) / 1000 }) } };
}

/** Texto que vai para o "system" do modelo treinado (e que o chat junta ao dele). */
function learnedText(ds) {
  const out = [MARK];
  if (ds.prefs.length) out.push('Preferências da pessoa:', ...ds.prefs.map((p) => `- ${p}`));
  if (ds.avoid.length) out.push('Evite (foi mal avaliado antes):', ...ds.avoid.map((p) => `- ${p}`));
  if (!ds.prefs.length && !ds.avoid.length) out.push('- Ainda sem preferências registradas.');
  return out.join('\n');
}

const q = (s) => '"""' + String(s).replace(/"""/g, '" " "') + '"""';
/** Modelfile do Ollama: modelo base + o que aprendeu + exemplos aprovados (few-shot) [+ adaptador LoRA]. */
function buildModelfile(base, ds, opts = {}) {
  const lines = [`# Gerado pelo agente do Rafa AI em ${new Date().toISOString()}`, `FROM ${base}`];
  if (opts.adapter) lines.push(`ADAPTER ${opts.adapter}`);
  lines.push(`SYSTEM ${q(`Você é o Rafa AI, assistente pessoal em português do Brasil.\n\n${learnedText(ds)}`)}`);
  // poucos exemplos curtos e variados (os mais recentes primeiro) — muitos deixam o modelo lento
  const shots = ds.sft.filter((x) => x.messages[1].content.length < 900).slice(0, opts.shots ?? 6);
  for (const ex of shots) for (const m of ex.messages) lines.push(`MESSAGE ${m.role} ${q(m.content)}`);
  lines.push('PARAMETER temperature 0.6');
  return lines.join('\n') + '\n';
}

/** Parte "aprendida" do system de um modelo (para o chat juntar ao próprio system). */
function extractLearned(system) {
  const i = String(system || '').indexOf(MARK);
  return i < 0 ? '' : String(system).slice(i).trim();
}

module.exports = { buildDataset, buildModelfile, learnedText, extractLearned, MARK };
