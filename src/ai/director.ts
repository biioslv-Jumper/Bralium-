// AI DIRECTOR — interpretador LOCAL (regras em português, sem IA generativa).
// Transforma uma descrição em cenas, câmera, partículas, efeitos, textos, transições e áudio.
// Quando um provider de LLM está configurado, ele substitui este interpretador produzindo as mesmas operações.
import type { CameraPresetId } from '../camera/camera';
import type { ParticlePreset, Project, TransitionType } from '../model/types';
import { findSeconds, has, norm, quoted } from './nlp';
import type { AiPlan, Op } from './types';

export interface DirectorOptions { replace: boolean }

const PARTICLES: [RegExp, ParticlePreset][] = [
  [/fumaca|nevoa|neblina|vapor/, 'smoke'], [/fogo|chama|queim|incendio|lava|inferno/, 'fire'], [/chuva|chovendo|tempestade/, 'rain'],
  [/neve|nevando|inverno|gelo/, 'snow'], [/poeira|areia|deserto/, 'dust'], [/faisca|eletric|solda|raio/, 'sparks'],
  [/estrela|espaco|galaxia|universo|ceu noturno/, 'stars'], [/magi|feitico|fada|brilhos?\b|encantad/, 'magic'],
];

const BACKGROUNDS: [RegExp, string][] = [
  [/cidade futurista|cyberpunk|neon/, '#120a2e'], [/espaco|galaxia|universo/, '#05030f'], [/oceano|mar\b|fundo do mar|subaquat/, '#06324a'],
  [/fogo|inferno|lava|vulcao/, '#2a0800'], [/floresta|selva|mata/, '#0b2a12'], [/deserto/, '#3a2a10'], [/terror|assustador|sombrio|medo/, '#0a0505'],
  [/noite|noturn/, '#0a0f2a'], [/ceu|dia ensolarado|praia/, '#2a6cb0'], [/neve|inverno/, '#c9d6e8'], [/minecraft|jogo|gaming|game/, '#1c3d1a'],
  [/financ|dinheiro|investi/, '#0b2418'], [/noticia|jornal/, '#101820'],
];

function cameraFor(t: string, hasFocus: boolean): CameraPresetId | null {
  if (has(t, /olho|close|detalhe|rosto|bem perto/) && hasFocus && !has(t, /afast|para tras|zoom out|recu/)) return 'reveal';
  if (has(t, /revel/)) return hasFocus ? 'reveal' : 'zoomOut';
  if (has(t, /zoom para tras|zoom out|afast|recu|se distanc|abr(e|ir) o plano/)) return 'zoomOut';
  if (has(t, /zoom|aproxim|chega perto|close/)) return 'zoomIn';
  if (has(t, /panoram|\bpan\b|desliz|percorr|atravess/)) return 'pan';
  if (has(t, /trem|terremoto|impacto|explo|rug(e|ido)|batida|estrondo/)) return 'shake';
  if (has(t, /gir(a|ando|e)|rotac|rodopi/)) return 'rotate';
  if (has(t, /voa|voando|voar|corr(e|endo)|avanc|persegu|mergulh/)) return 'dolly';
  if (has(t, /cinemat|epic|dramatic/)) return 'cinematic';
  return null;
}

function particlesIn(t: string): ParticlePreset[] {
  const out: ParticlePreset[] = [];
  for (const [re, p] of PARTICLES) if (re.test(t) && !out.includes(p)) out.push(p);
  return out;
}

function background(t: string): string | null {
  for (const [re, c] of BACKGROUNDS) if (re.test(t)) return c;
  return null;
}

function isMeta(t: string) { return /^(crie|cria|criar|quero|faca|faz|gere|gera|monte|preciso)\b.*\b(video|short|reels|tiktok|animacao|clipe)\b/.test(t); }
function isGlobalStyle(t: string) {
  const cam = cameraFor(t, false);
  return /^(coloque|coloca|adicione|adiciona|use|usa|inclua|com|tenha|deixe)\b/.test(t) && (!cam || cam === 'cinematic') && !/\b(texto|legenda|escrit)/.test(t);
}

function topicOf(t: string): string | null {
  const m = /\bsobre (?:um |uma |o |a |os |as )?(.+?)(?:$|[,.;]| com | e depois | mostrando )/i.exec(t);
  return m ? m[1].trim() : null;
}

/** Título curto a partir do tema (mantém acentos): "dragão vermelho voando sobre…" → "Dragão Vermelho". */
function shortTitle(topic: string) {
  const words = topic.split(/\s+/);
  const out: string[] = [];
  for (const w of words) {
    if (out.length && (/ndo$/i.test(w) || /^(sobre|em|na|no|nas|nos|de|da|do|com|que|para|pela|pelo)$/i.test(w))) break;
    out.push(w);
    if (out.length >= 4) break;
  }
  return titleCase(out.join(' '));
}

function titleCase(s: string) { return s.split(' ').map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : w)).join(' '); }

function subjectsMatching(p: Project, t: string) {
  const words = new Set(t.split(/[^a-z0-9]+/).filter((w) => w.length > 2));
  const assetHits = p.assets.filter((a) => a.kind === 'image').filter((a) => norm(a.name.replace(/\.[^.]+$/, '')).split(/[^a-z0-9]+/).some((w) => w.length > 2 && words.has(w)));
  const charHits = p.characters.filter((c) => norm(c.name).split(' ').some((w) => w.length > 2 && words.has(w)));
  return { assetHits, charHits };
}

/** Divide o texto em frases e trechos de ação, preservando o texto original (com acentos). */
export function splitBeats(prompt: string): string[] {
  return prompt
    .split(/(?<=[.!?;])\s+|\n+/)
    .flatMap((s) => s.split(/,\s*(?=(?:e\s+)?(?:depois|então|entao|em seguida|faça|faca|revele|mostre|termine|comece|aproxime|afaste)\b)|\s+(?:e\s+)?(?:depois|em seguida)\s+|,\s+(?=[a-zà-ú]+(?:e|a)\s)/i))
    .map((s) => s.replace(/^[,\s]+|[.,;!?\s]+$/g, '').trim())
    .filter((s) => s.length > 2);
}

export function planDirector(prompt: string, p: Project, opts: DirectorOptions): AiPlan & { missingVisuals: string[] } {
  const ops: Op[] = [];
  const all = norm(prompt);
  const beats = splitBeats(prompt);
  let topic = topicOf(all);
  let topicOriginal = topicOf(prompt.replace(/\s+/g, ' '));
  const actionBeats: string[] = [];
  const globalBeats: string[] = [];
  for (const b of beats) {
    const t = norm(b);
    if (isMeta(t)) { topic = topicOf(t) || topic; topicOriginal = topicOf(b) || topicOriginal; continue; }
    if (isGlobalStyle(t)) globalBeats.push(t); else actionBeats.push(b);
  }
  // Formato e duração
  if (/vertical|tiktok|shorts|reels|9:16|stories/.test(all)) ops.push({ op: 'setFormat', preset: /reels/.test(all) ? 'reels' : /shorts/.test(all) ? 'shorts' : 'tiktok' });
  else if (/horizontal|youtube|16:9|paisagem/.test(all)) ops.push({ op: 'setFormat', preset: 'youtube' });
  else if (/quadrado|1:1|feed/.test(all)) ops.push({ op: 'setFormat', preset: 'square' });
  const fmtOp = ops.find((o) => o.op === 'setFormat') as { preset: string } | undefined;
  const dims = fmtOp ? (fmtOp.preset === 'youtube' ? { W: 1920, H: 1080 } : fmtOp.preset === 'square' ? { W: 1080, H: 1080 } : { W: 1080, H: 1920 }) : { W: p.settings.width, H: p.settings.height };
  const total = Math.max(2, Math.min(600, findSeconds(all) ?? 15));
  if (opts.replace) ops.push({ op: 'clearProject' });
  if (topicOriginal && opts.replace) ops.push({ op: 'setProjectName', name: shortTitle(topicOriginal) });

  // Sem ações descritas: estrutura padrão (abertura, desenvolvimento, final).
  if (!actionBeats.length) {
    const subject = topicOriginal ? shortTitle(topicOriginal) : 'Seu vídeo';
    actionBeats.push(`Abertura: ${subject}`, `Desenvolvimento sobre ${topic || 'o tema'}`, 'Final com chamada para seguir');
  }
  const n = Math.min(12, actionBeats.length);
  const dur = Math.max(1, Math.round((total / n) * 10) / 10);
  const globalText = globalBeats.join(' ');
  const globalParticles = particlesIn(globalText);
  const cinematic = /cinemat|epic|dramatic|filme/.test(all);
  const dark = /terror|assustador|sombrio|suspense|medo/.test(all);
  const energetic = /viral|rapid|dinamic|energ|gaming|game|meme/.test(all);
  const transition: TransitionType = dark ? 'fade' : energetic ? 'flash' : 'dissolve';
  const missing = new Set<string>();
  const sceneNotes: string[] = [];
  let lastFocusClip: string | null = null;
  const topicHits = subjectsMatching(p, norm(topic || ''));

  actionBeats.slice(0, n).forEach((beat, i) => {
    const t = norm(beat);
    const ref = `$${i + 1}`;
    const bg = background(t) || background(norm(topic || '')) || background(all);
    const name = beat.length > 34 ? beat.slice(0, 32).trim() + '…' : beat;
    ops.push({ op: 'addScene', name: name.charAt(0).toUpperCase() + name.slice(1), duration: i === n - 1 ? Math.max(1, Math.round((total - dur * (n - 1)) * 10) / 10) : dur, background: bg || '#0b0d12', notes: beat });
    // Elemento principal: imagem dos assets ou personagem com nome citado (no trecho ou no tema).
    const hits = subjectsMatching(p, t);
    const asset = hits.assetHits[0] || hits.charHits[0] && p.assets.find((a) => a.id === hits.charHits[0].assetId) || topicHits.assetHits[0]
      || (topicHits.charHits[0] && p.assets.find((a) => a.id === topicHits.charHits[0].assetId));
    let focusRef: string | null = null;
    if (asset) {
      ops.push({ op: 'addImage', scene: ref, asset: asset.id, animIn: i === 0 ? 'fade' : 'none', label: 'el' + i });
      focusRef = '@el' + i;
      lastFocusClip = focusRef;
      const { W, H } = dims;
      if (/voa|voando|voar|atravess|passa por/.test(t)) ops.push({ op: 'animate', clip: focusRef, prop: 'x', from: -W * 0.75, to: W * 0.75, easing: 'easeInOut' });
      if (/abr\w* as asas|cresc|aument|fica maior|revel\w* o corpo|corpo inteiro/.test(t)) ops.push({ op: 'animate', clip: focusRef, prop: 'scale', from: 70, to: 115, easing: 'back' });
      if (/\bcai|despenc|desce/.test(t)) ops.push({ op: 'animate', clip: focusRef, prop: 'y', from: -H * 0.7, to: 0, easing: 'bounce' });
      if (/gira|girando|rodopi/.test(t)) ops.push({ op: 'animate', clip: focusRef, prop: 'rotation', from: 0, to: 360, easing: 'easeInOut' });
      if (/entra|aparece|surge/.test(t)) ops.push({ op: 'setClip', clip: focusRef, animIn: 'pop' });
      if (/pulsa|batend|respira/.test(t)) ops.push({ op: 'animate', clip: focusRef, prop: 'scale', from: 100, to: 108, easing: 'elastic' });
    } else {
      const subj = /\b(dragao|personagem|carro|casa|homem|mulher|crianca|cachorro|gato|robo|navio|aviao|monstro|heroi|castelo|planeta|predio|porta|arvore|tubarao|baleia|peixe|foguete|nave)\b/.exec(t)
        || /\b(dragao|personagem|carro|casa|homem|mulher|crianca|cachorro|gato|robo|navio|aviao|monstro|heroi|castelo|planeta|predio|tubarao|baleia|foguete|nave)\b/.exec(norm(topic || ''));
      if (subj) missing.add(subj[1]);
    }
    const cam = cameraFor(t, !!asset) || (cinematic ? 'cinematic' : i % 2 ? 'pan' : 'zoomIn');
    ops.push({ op: 'camera', scene: ref, preset: cam, focus: cam === 'reveal' || cam === 'zoomIn' ? (focusRef || lastFocusClip || undefined) : undefined, intensity: cam === 'reveal' ? 0.8 : 1 });
    for (const pp of particlesIn(t)) ops.push({ op: 'addParticles', scene: ref, preset: pp });
    for (const pp of globalParticles) if (!particlesIn(t).includes(pp)) ops.push({ op: 'addParticles', scene: ref, preset: pp });
    const q = quoted(beat);
    if (q) ops.push({ op: 'addText', scene: ref, text: q, preset: 'shorts', animIn: 'pop' });
    else if (i === 0 && topicOriginal) ops.push({ op: 'addText', scene: ref, text: shortTitle(topicOriginal), preset: 'titulo', animIn: 'slideUp', y: Math.round(dims.H * -0.28) });
    if (/glitch/.test(t)) ops.push({ op: 'addEffect', scene: ref, effect: 'glitch' });
    if (i > 0) ops.push({ op: 'transition', scene: ref, type: transition, duration: energetic ? 0.25 : 0.5 });
    sceneNotes.push(`${i + 1}. ${beat} → câmera ${cam}`);
  });

  // Estilo global
  for (let i = 1; i <= n; i++) {
    if (cinematic) {
      ops.push({ op: 'addEffect', scene: `$${i}`, effect: 'vignette', params: { intensity: 55, size: 60 } });
      ops.push({ op: 'addEffect', scene: `$${i}`, effect: 'contrast', params: { amount: 115 } });
    }
    if (dark) { ops.push({ op: 'addEffect', scene: `$${i}`, effect: 'brightness', params: { amount: 75 } }); ops.push({ op: 'addEffect', scene: `$${i}`, effect: 'noise', params: { amount: 18 } }); }
    if (/neon|futurist|cyberpunk/.test(all)) ops.push({ op: 'addEffect', scene: `$${i}`, effect: 'saturation', params: { amount: 140 } });
    if (/antig|retro|vhs/.test(all)) ops.push({ op: 'addEffect', scene: `$${i}`, effect: 'noise', params: { amount: 30 } });
  }
  if (/musica|trilha|som de fundo/.test(all)) ops.push({ op: 'addAudio', asset: '*', role: 'music', scene: '$1' });
  if (opts.replace) ops.push({ op: 'deleteScene', scene: 1 }); // remove a cena vazia criada por clearProject

  const missingVisuals = [...missing];
  let reply = `Criei ${n} cena(s) com ${total}s no total:\n` + sceneNotes.join('\n');
  if (globalParticles.length || cinematic) reply += `\nEstilo aplicado em todas as cenas: ${[...globalParticles.map((x) => ({ smoke: 'fumaça', fire: 'fogo', rain: 'chuva', snow: 'neve', dust: 'poeira', sparks: 'faíscas', stars: 'estrelas', magic: 'brilhos' }[x])), cinematic ? 'iluminação cinematográfica (vinheta + contraste)' : ''].filter(Boolean).join(', ')}.`;
  if (missingVisuals.length) reply += `\nNão encontrei imagem para: ${missingVisuals.join(', ')}. Importe uma imagem com esse nome (ou cadastre um personagem), ou configure um provider de imagem em Configurações → IA para gerar automaticamente.`;
  return { ops, reply, provider: 'local', missingVisuals };
}
