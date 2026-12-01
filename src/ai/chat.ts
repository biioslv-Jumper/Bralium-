// CHAT DE EDIÇÃO — interpretador LOCAL (regras em português, sem IA generativa).
// Entende pedidos como "deixa o texto maior", "faça a câmera dar zoom", "adicione uma transição entre a cena 2 e a 3",
// identifica o alvo no projeto (selecionado, por nome ou por tipo) e gera operações reais.
import type { EffectType, ParticlePreset, Project, TransitionType } from '../model/types';
import { sceneAt } from '../model/project';
import { findColor, findSeconds, has, norm, parseNumber, quoted } from './nlp';
import type { AiPlan, ClipRef, Op } from './types';

export interface ChatEnv { time: number; selectedClipId: string | null }

const PARTICLES: [RegExp, ParticlePreset][] = [
  [/fumaca|nevoa|neblina/, 'smoke'], [/fogo|chama/, 'fire'], [/chuva/, 'rain'], [/neve/, 'snow'], [/poeira|areia/, 'dust'],
  [/faisca/, 'sparks'], [/estrela/, 'stars'], [/magic|brilhinho|particulas? magicas?/, 'magic'],
];
const EFFECTS: [RegExp, EffectType, Record<string, number>?][] = [
  [/glitch/, 'glitch'], [/desfoqu|desfoca|blur|embac/, 'blur'], [/glow|bloom|brilho neon|neon/, 'glow'], [/vinheta/, 'vignette'],
  [/ruido|grao|granulad|vhs/, 'noise'], [/rgb|aberracao/, 'rgbSplit'], [/sombra/, 'shadow'], [/contraste/, 'contrast'],
  [/saturac|cores (mais )?vivas/, 'saturation'], [/mais claro|clarear|brilho/, 'brightness', { amount: 125 }], [/mais escur|escurec/, 'brightness', { amount: 70 }],
];
const TRANSITIONS: [RegExp, TransitionType][] = [
  [/dissolv|cruzad/, 'dissolve'], [/fade|escurec/, 'fade'], [/slide|desliz/, 'slideLeft'], [/zoom/, 'zoom'], [/wipe|cortina|limpa/, 'wipe'], [/flash|clarao/, 'flash'], [/corte seco|sem transic/, 'none'],
];
const FONTS: Record<string, string> = { impact: 'Impact', arial: 'Arial', georgia: 'Georgia', verdana: 'Verdana', courier: 'Courier New', times: 'Times New Roman', comic: 'Comic Sans MS', trebuchet: 'Trebuchet MS' };

export const CHAT_EXAMPLES = [
  'Deixa o texto maior', 'Coloca o personagem mais para a direita', 'Faça a câmera dar zoom', 'Faça a câmera se mover mais rápido',
  'Deixa a cena mais cinematográfica', 'Adicione uma música', 'Faça essa animação durar 5 segundos', 'Adicione uma transição entre a cena 2 e a 3',
  'Adiciona partículas de neve', 'Muda a cor do texto para amarelo', 'Cria uma abertura de 5 segundos', 'Faz uma versão para Shorts', 'Apague a cena 3', 'Desfaça',
];

function intensity(t: string) { return /\bmuito\b|bem mais|bastante|enorme|gigante/.test(t) ? 2 : /um pouco|levemente|pouquinho|leve/.test(t) ? 0.5 : 1; }

/** Encontra o elemento a que o pedido se refere. */
function resolveClip(t: string, p: Project, env: ChatEnv): { ref: ClipRef; name: string; type: string } | null {
  const all = p.scenes.flatMap((s) => s.clips);
  const cur = sceneAt(p, env.time).scene;
  const sel = all.find((c) => c.id === env.selectedClipId);
  const pick = (type: string) => {
    if (sel?.type === type) return sel;
    return cur.clips.find((c) => c.type === type) || all.find((c) => c.type === type);
  };
  // Nome de um clipe, asset ou personagem citado no texto.
  const named = all.find((c) => {
    const n = norm(c.name.replace(/\.[^.]+$/, ''));
    return n.length > 2 && n.split(' ').some((w) => w.length > 3 && new RegExp(`\\b${w}\\b`).test(t));
  });
  const charHit = p.characters.find((ch) => norm(ch.name).split(' ').some((w) => w.length > 3 && t.includes(w)));
  if (charHit) { const c = all.find((x) => x.characterId === charHit.id || (x.type === 'image' && x.assetId === charHit.assetId)); if (c) return { ref: c.id, name: c.name, type: c.type }; }
  let c = null as (typeof all)[number] | null | undefined;
  if (/\blegenda/.test(t)) c = pick('subtitle');
  else if (/\b(texto|titulo|frase|letra|escrit)/.test(t)) c = pick('text');
  else if (/\b(particula|fumaca|fogo|chuva|neve|poeira|faisca|estrela)/.test(t) && !/(adicion|coloc|poe|bota|insir|crie)/.test(t)) c = pick('particles');
  else if (/\b(musica|trilha|audio|som|narracao|voz)\b/.test(t)) c = pick('audio');
  else if (/\b(video|clipe de video)\b/.test(t) && all.some((x) => x.type === 'video')) c = pick('video');
  else if (named) c = named;
  else if (/\b(personagem|imagem|foto|objeto|logo|elemento)\b/.test(t)) c = sel && sel.type === 'image' ? sel : pick('image');
  else if (/\b(animac|isso|esse|essa|ele|ela)\b/.test(t) || sel) c = sel || null;
  return c ? { ref: c.id, name: c.name, type: c.type } : null;
}

function sceneNumbers(t: string): number[] {
  return [...t.matchAll(/cenas? (\d+|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)(?:\s*(?:e|a|ate|para)\s*(?:a\s*)?(?:cena\s*)?(\d+|um|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez))?/g)]
    .flatMap((m) => [m[1], m[2]].filter(Boolean).map((x) => parseNumber(x!)!)).filter((n) => n != null);
}

export function planChat(message: string, p: Project, env: ChatEnv): AiPlan {
  const t = norm(message);
  const ops: Op[] = [];
  const say: string[] = [];
  const W = p.settings.width, H = p.settings.height;
  const k = intensity(t);
  const nums = sceneNumbers(t);
  const sceneRef = nums.length ? nums[nums.length - 1] : 'current';
  const curIdx = sceneAt(p, env.time).index + 1;
  const wantsAdd = /\b(adicion|coloc|coloque|poe|ponha|bota|insir|inclua|quero|crie|cria|faca|faz)\w*/.test(t);
  const wantsRemove = /\b(remov|apag|delet|exclu|tir[ae]|retir|sem\b)\w*/.test(t);

  // ---- ações fora do projeto ----
  if (/^(desfaz|desfaca|desfazer|volta|voltar|ctrl ?z)\b/.test(t)) return { ops, reply: 'Desfeito.', actions: ['undo'], provider: 'local' };
  if (/^(refaz|refaca|refazer)\b/.test(t)) return { ops, reply: 'Refeito.', actions: ['redo'], provider: 'local' };

  // ---- formato / versão para Shorts ----
  if (/(versao|converta|converte|adapte|adapta|transform|formato|mude).*(shorts|tiktok|reels|vertical|9:16)|para (o |os )?(shorts|tiktok|reels)\b/.test(t)) {
    const preset = /reels/.test(t) ? 'reels' : /tiktok/.test(t) ? 'tiktok' : 'shorts';
    ops.push({ op: 'setFormat', preset });
    say.push(`Adaptei o projeto para ${preset === 'reels' ? 'Instagram Reels' : preset === 'tiktok' ? 'TikTok' : 'YouTube Shorts'} (1080×1920). Os elementos continuam centralizados; confira as posições na prévia.`);
  } else if (/(versao|converta|adapte|formato|mude).*(youtube|horizontal|16:9)/.test(t)) {
    ops.push({ op: 'setFormat', preset: 'youtube' }); say.push('Adaptei para YouTube (1920×1080).');
  } else if (/(versao|converta|adapte|formato|mude).*(quadrad|1:1)/.test(t)) {
    ops.push({ op: 'setFormat', preset: 'square' }); say.push('Adaptei para quadrado (1080×1080).');
  }

  if (/\b(export|renderiz)\w*/.test(t)) return { ops, reply: [...say, 'Exportando para MP4 (veja o progresso na fila de exportação).'].join(' '), actions: ['export'], provider: 'local' };
  if (/^(toca|toque|play|reproduz|mostra a previa)\b/.test(t)) return { ops, reply: 'Reproduzindo.', actions: ['play'], provider: 'local' };
  if (ops.length) return { ops, reply: say.join(' '), provider: 'local' };

  // ---- descrição de cena/vídeo novo → AI Director ----
  if (/^(cri[ae]|criar|faca|faz|gere|gera|monte|monta|quero)\b\s+(uma?|outra|mais uma)\s+(nova\s+)?(cena|cenas|video|short|animacao|sequencia)\s+(de|do|da|com|sobre|mostrando|onde|em|no|na)\b/.test(t)) {
    return { ops: [], reply: '', provider: 'local', route: 'director' };
  }

  // ---- abertura ----
  if (/(abertura|intro\b|introducao)/.test(t) && wantsAdd) {
    const dur = findSeconds(t) ?? 5;
    const title = quoted(message) || p.name || 'Bem-vindo';
    ops.push({ op: 'addScene', name: 'Abertura', duration: dur, background: '#0b0d12', at: 'start' });
    ops.push({ op: 'addText', scene: '$1', text: title, preset: 'titulo', animIn: 'zoom', animOut: 'fade' });
    ops.push({ op: 'addParticles', scene: '$1', preset: 'magic' });
    ops.push({ op: 'camera', scene: '$1', preset: 'zoomIn' });
    ops.push({ op: 'addEffect', scene: '$1', effect: 'vignette', params: { intensity: 50, size: 60 } });
    if (p.scenes.length) ops.push({ op: 'transition', scene: 2, type: 'dissolve', duration: 0.6 });
    return { ops, reply: `Criei uma abertura de ${dur}s no início com o título "${title}", partículas e zoom de câmera.`, provider: 'local' };
  }

  // ---- cena nova / apagar / duplicar cena ----
  if (/\bcena\b/.test(t) && wantsAdd && /(nova|outra|mais uma|adicion|cria|crie)/.test(t) && !/transic/.test(t)) {
    const dur = findSeconds(t) ?? 4;
    ops.push({ op: 'addScene', duration: dur, at: /(antes|inicio|comeco)/.test(t) ? 'start' : 'end' });
    return { ops, reply: `Adicionei uma cena de ${dur}s.`, provider: 'local' };
  }
  if (/\bcena\b/.test(t) && wantsRemove && !/(texto|particula|efeito|musica|legenda)/.test(t)) {
    ops.push({ op: 'deleteScene', scene: sceneRef });
    return { ops, reply: `Apaguei a cena ${sceneRef === 'current' ? curIdx : sceneRef}.`, provider: 'local' };
  }
  if (/\bcena\b/.test(t) && /duplic|copi/.test(t)) {
    ops.push({ op: 'duplicateScene', scene: sceneRef });
    return { ops, reply: `Dupliquei a cena ${sceneRef === 'current' ? curIdx : sceneRef}.`, provider: 'local' };
  }

  // ---- transição ----
  if (/transic/.test(t) || (/entre (a )?cenas?/.test(t) && TRANSITIONS.some(([re]) => re.test(t)))) {
    const type = (TRANSITIONS.find(([re]) => re.test(t))?.[1]) || 'dissolve';
    const target = nums.length >= 2 ? Math.max(nums[0], nums[1]) : nums.length === 1 ? nums[0] : curIdx > 1 ? curIdx : 2;
    ops.push({ op: 'transition', scene: target, type, duration: findSeconds(t) ?? 0.6 });
    return { ops, reply: `Coloquei uma transição ${type} entre a cena ${target - 1} e a ${target}.`, provider: 'local' };
  }

  // ---- trocar mídia: "troque a música por X", "troque o dragão pela imagem Y" ----
  const swap = /\b(troqu|troca|substitu|mud)\w*\b.*\b(por|pel[ao]|para)\s+(?:a |o |um |uma )?(?:imagem |musica |video |foto |audio )?["“]?([^"”]+?)["”]?\s*$/.exec(t);
  if (swap && !/\b(cor|fonte|texto|transic|formato|versao)\b/.test(t)) {
    const wanted = swap[3].trim();
    const isMusic = /\b(musica|trilha|audio|som)\b/.test(t.slice(0, swap.index + swap[0].indexOf(swap[2])));
    const asset = p.assets.find((a) => (!isMusic || a.kind === 'audio') && norm(a.name.replace(/\.[^.]+$/, '')).includes(wanted));
    if (!asset) return { ops, reply: `Não achei "${wanted}" nos assets. Importe o arquivo e tente de novo.`, provider: 'local' };
    const target = isMusic ? (() => { const c = p.scenes.flatMap((s) => s.clips).find((c) => c.type === 'audio' && p.tracks.find((tr) => tr.id === c.trackId)?.role === 'music'); return c ? { ref: c.id, name: c.name, type: c.type } : null; })() : resolveClip(t.slice(0, swap.index + 1 + swap[0].indexOf(swap[2])), p, env);
    if (!target) { if (isMusic) { ops.push({ op: 'addAudio', asset: asset.id, role: 'music', scene: 1, start: 0 }); return { ops, reply: `Coloquei "${asset.name}" como música.`, provider: 'local' }; } return { ops, reply: 'Diga qual elemento trocar (ou selecione-o).', provider: 'local' }; }
    ops.push({ op: 'replaceAsset', clip: target.ref, asset: asset.id });
    return { ops, reply: `Troquei "${target.name}" por "${asset.name}".`, provider: 'local' };
  }

  // ---- música ----
  if (/\b(musica|trilha)/.test(t) && wantsAdd) {
    const q = quoted(message);
    const has = p.assets.some((a) => a.kind === 'audio');
    if (!has) return { ops, reply: 'Não há nenhuma música nos assets. Importe um MP3/WAV/OGG (aba Assets ou arrastando para a janela) e peça de novo.', provider: 'local' };
    ops.push({ op: 'addAudio', asset: q || '*', role: 'music', scene: 1, start: 0 });
    return { ops, reply: 'Adicionei a música na faixa de música desde o início, com fade in e fade out.', provider: 'local' };
  }

  // ---- cinematográfico ----
  if (/cinematograf|cinematic|epic|filme|cinema/.test(t)) {
    ops.push({ op: 'camera', scene: sceneRef, preset: 'cinematic', intensity: k });
    ops.push({ op: 'addEffect', scene: sceneRef, effect: 'vignette', params: { intensity: 55, size: 58 } });
    ops.push({ op: 'addEffect', scene: sceneRef, effect: 'contrast', params: { amount: 118 } });
    ops.push({ op: 'addEffect', scene: sceneRef, effect: 'saturation', params: { amount: 90 } });
    return { ops, reply: 'Deixei a cena mais cinematográfica: câmera lenta com deriva e zoom, vinheta, mais contraste e cores um pouco mais sóbrias.', provider: 'local' };
  }

  // ---- partículas ----
  const parts = PARTICLES.filter(([re]) => re.test(t)).map(([, p2]) => p2);
  if ((parts.length || /particula/.test(t)) && wantsAdd && !wantsRemove) {
    const list = parts.length ? parts : ['magic' as ParticlePreset];
    for (const pp of list) ops.push({ op: 'addParticles', scene: sceneRef, preset: pp });
    return { ops, reply: `Adicionei partículas (${list.join(', ')}) na cena ${sceneRef === 'current' ? curIdx : sceneRef}.`, provider: 'local' };
  }

  // ---- câmera ----
  if (/camera|zoom|aproxim|afast|panoram|\bpan\b|tremer a tela|chacoalh/.test(t)) {
    if (/(mais )?(rapid|depressa|veloz)/.test(t) && !/zoom rapido/.test(t)) { ops.push({ op: 'cameraSpeed', scene: sceneRef, factor: 1.6 * (k > 1 ? 1.4 : 1) }); return { ops, reply: 'Deixei o movimento da câmera mais rápido (os keyframes ficaram mais próximos).', provider: 'local' }; }
    if (/(mais )?(devagar|lent|suave)/.test(t)) { ops.push({ op: 'cameraSpeed', scene: sceneRef, factor: 0.65 }); return { ops, reply: 'Deixei o movimento da câmera mais lento.', provider: 'local' }; }
    if (wantsRemove || /parad|fixa/.test(t)) { ops.push({ op: 'camera', scene: sceneRef, preset: 'pan', intensity: 0 }); return { ops, reply: 'Deixei a câmera parada.', provider: 'local' }; }
    const target = resolveClip(t, p, env);
    const preset = /afast|zoom out|para tras|recu/.test(t) ? 'zoomOut' : /revel/.test(t) ? 'reveal' : /panoram|\bpan\b|desliz/.test(t) ? 'pan' : /trem|chacoalh|shake|terremoto/.test(t) ? 'shake' : /gir|rotac/.test(t) ? 'rotate' : /dolly|avanc/.test(t) ? 'dolly' : 'zoomIn';
    ops.push({ op: 'camera', scene: sceneRef, preset, focus: target && /(no|na|em) /.test(t) ? target.ref : undefined, intensity: k });
    const label = { zoomIn: 'zoom de aproximação', zoomOut: 'zoom de afastamento', reveal: 'revelação', pan: 'panorâmica', shake: 'tremor', rotate: 'rotação', dolly: 'dolly' }[preset];
    return { ops, reply: `Apliquei ${label} na câmera da cena ${sceneRef === 'current' ? curIdx : sceneRef}.`, provider: 'local' };
  }

  // ---- efeitos ----
  const fx = EFFECTS.find(([re]) => re.test(t));
  if (fx && (wantsAdd || wantsRemove || /(deix|mais|aplica|bota|com )/.test(t)) && !/(texto|titulo).*(cor|maior|menor)/.test(t)) {
    const target = /\b(texto|titulo|imagem|personagem|legenda|video|elemento|nele|nela)\b/.test(t) ? resolveClip(t, p, env) : null;
    if (wantsRemove) {
      ops.push({ op: 'removeEffects', scene: target ? undefined : sceneRef, clip: target?.ref, effect: fx[1] });
      return { ops, reply: `Removi o efeito${target ? ` de "${target.name}"` : ' da cena'}.`, provider: 'local' };
    }
    ops.push({ op: 'addEffect', scene: target ? undefined : sceneRef, clip: target?.ref, effect: fx[1], params: fx[2] });
    return { ops, reply: `Apliquei o efeito ${fx[1]}${target ? ` em "${target.name}"` : ` na cena ${sceneRef === 'current' ? curIdx : sceneRef}`}. Ajuste a intensidade no Inspector.`, provider: 'local' };
  }

  // ---- texto novo ----
  const q = quoted(message);
  if (q && /(adicion|coloc|escrev|insir|poe|ponha|bota|cria)\w*.*(texto|titulo|frase|escrito|dizendo)|escrev/.test(t) && !/(mud|troc|alter)/.test(t)) {
    ops.push({ op: 'addText', scene: sceneRef, text: q, preset: /legenda|shorts/.test(t) ? 'shorts' : 'titulo', animIn: 'pop' });
    return { ops, reply: `Adicionei o texto "${q}".`, provider: 'local' };
  }

  // ---- duração ----
  const secs = findSeconds(t);
  if (secs != null && /(dur|tenha|com|fique|seja|ter)\w*/.test(t)) {
    if (/(video|projeto)\s*(inteiro|todo|total)?|o video (tenha|dure|com)/.test(t) && !/cena|animac|texto/.test(t)) { ops.push({ op: 'setTotalDuration', seconds: secs }); return { ops, reply: `Ajustei as cenas para o vídeo ter cerca de ${secs}s.`, provider: 'local' }; }
    if (/\bcena\b/.test(t)) { ops.push({ op: 'setScene', scene: sceneRef, duration: secs }); return { ops, reply: `A cena agora dura ${secs}s.`, provider: 'local' }; }
    const target = resolveClip(t, p, env);
    if (!target) return { ops, reply: 'Selecione o elemento (ou diga qual: "o texto", "a música", "a cena 2") para mudar a duração.', provider: 'local' };
    // "Animação durar N": muda a duração e reescala os keyframes para a animação acompanhar.
    ops.push({ op: 'retime', clip: target.ref, duration: secs });
    return { ops, reply: `"${target.name}" agora dura ${secs}s (keyframes reescalados).`, provider: 'local' };
  }

  // ---- apagar / duplicar elemento ----
  if (wantsRemove) {
    if (/legendas\b/.test(t)) {
      const ids = p.scenes.flatMap((s) => s.clips.filter((c) => c.type === 'subtitle').map((c) => c.id));
      ids.forEach((id) => ops.push({ op: 'deleteClip', clip: id }));
      return { ops, reply: ids.length ? `Removi ${ids.length} legenda(s).` : 'Não há legendas.', provider: 'local' };
    }
    if (/particula/.test(t)) {
      const s = p.scenes[(typeof sceneRef === 'number' ? sceneRef : curIdx) - 1];
      const ids = s?.clips.filter((c) => c.type === 'particles').map((c) => c.id) || [];
      ids.forEach((id) => ops.push({ op: 'deleteClip', clip: id }));
      return { ops, reply: ids.length ? 'Removi as partículas da cena.' : 'Não há partículas nesta cena.', provider: 'local' };
    }
    const target = resolveClip(t, p, env);
    if (!target) return { ops, reply: 'Não identifiquei o que apagar. Selecione o elemento ou diga, por exemplo, "apague o texto" ou "apague a cena 2".', provider: 'local' };
    ops.push({ op: 'deleteClip', clip: target.ref });
    return { ops, reply: `Apaguei "${target.name}".`, provider: 'local' };
  }
  if (/duplic|copi/.test(t)) {
    const target = resolveClip(t, p, env);
    if (!target) return { ops, reply: 'Selecione o elemento que quer duplicar.', provider: 'local' };
    ops.push({ op: 'duplicateClip', clip: target.ref });
    return { ops, reply: `Dupliquei "${target.name}".`, provider: 'local' };
  }

  // ---- alterações em um elemento ----
  const target = resolveClip(t, p, env);
  if (target) {
    const set: Extract<Op, { op: 'setClip' }> = { op: 'setClip', clip: target.ref };
    const parts2: string[] = [];
    const isText = target.type === 'text' || target.type === 'subtitle';
    const isAudio = target.type === 'audio';
    if (/(aument|maior|cresc|amplia)/.test(t)) {
      if (isAudio || /volume|alto/.test(t)) { set.volume = '*' + (1 + 0.3 * k); parts2.push('volume maior'); }
      else if (isText) { set.size = '*' + (1 + 0.25 * k); parts2.push('maior'); } else { set.scale = '*' + (1 + 0.25 * k); parts2.push('maior'); }
    }
    if (/(diminu|menor|reduz|encolh)/.test(t)) {
      if (isAudio || /volume|baixo/.test(t)) { set.volume = '*' + Math.max(0.1, 1 - 0.3 * k); parts2.push('volume menor'); }
      else if (isText) { set.size = '*' + Math.max(0.2, 1 - 0.2 * k); parts2.push('menor'); } else { set.scale = '*' + Math.max(0.2, 1 - 0.2 * k); parts2.push('menor'); }
    }
    const step = Math.round(W * 0.12 * k), vstep = Math.round(H * 0.08 * k);
    if (/direita/.test(t)) { set.x = '+' + step; parts2.push('mais para a direita'); }
    if (/esquerda/.test(t)) { set.x = '-' + step; parts2.push('mais para a esquerda'); }
    if (/(para|pra|mais) (cima|o alto)|\bacima|\bsob(e|ir)/.test(t)) { set.y = '-' + vstep; parts2.push('mais para cima'); }
    if (/(para|pra|mais) baixo|\babaixo|\bdesc(e|er)\b/.test(t)) { set.y = '+' + vstep; parts2.push('mais para baixo'); }
    if (/centraliz|no centro|no meio/.test(t)) { set.x = 0; set.y = 0; parts2.push('centralizado'); }
    const color = findColor(t);
    if (color && isText && /(cor|deix|mud|troc|pint|fic)/.test(t)) { set.color = color; parts2.push('nova cor'); }
    const fontM = Object.keys(FONTS).find((f) => t.includes(f));
    if (fontM && /fonte|letra/.test(t)) { set.font = FONTS[fontM]; parts2.push('fonte ' + FONTS[fontM]); }
    if (/negrito|mais grossa|bold/.test(t) && isText) { set.weight = 900; parts2.push('negrito'); }
    if (q && /(mud|troc|alter|escrev|substitu)/.test(t) && isText) { set.text = q; parts2.push(`texto "${q}"`); }
    if (/transparen|opacidade/.test(t)) { set.opacity = /(menos|opac|solid)/.test(t) && !/mais transparen/.test(t) ? 100 : 50; parts2.push('opacidade'); }
    const rot = /gir\w*\s+(-?\d+)/.exec(t);
    if (rot) { set.rotation = '+' + rot[1]; parts2.push(`girado ${rot[1]}°`); }
    // animações
    if (/(anim|faca|faz|deixa)\w*.*(entrar|aparecer|surgir)|entrada/.test(t)) {
      set.animIn = /desliz|slide|de baixo/.test(t) ? 'slideUp' : /devagar|suave|fade/.test(t) ? 'fade' : /glitch/.test(t) ? 'glitch' : /quic|pul/.test(t) ? 'bounce' : /maquina|digit/.test(t) ? 'typewriter' : 'pop';
      parts2.push(`entrada ${set.animIn}`);
    }
    if (/(pul(e|ar|ando)|quic)/.test(t) && !set.animIn) { set.animIn = 'bounce'; parts2.push('entrada com bounce'); }
    if (/trem(a|er|endo)/.test(t)) { ops.push({ op: 'addEffect', clip: target.ref, effect: 'shake' }); parts2.push('tremendo'); }
    if (/gir(e|ar|ando)/.test(t) && !rot) { ops.push({ op: 'animate', clip: target.ref, prop: 'rotation', to: '+360', easing: 'easeInOut' }); parts2.push('girando'); }
    if (/puls(e|ar|ando)/.test(t)) { ops.push({ op: 'animate', clip: target.ref, prop: 'scale', to: '*1.12', easing: 'elastic' }); parts2.push('pulsando'); }
    if (/(atravess|cruz).*(tela|quadro)|voa(r|ndo)? pela tela/.test(t)) { ops.push({ op: 'animate', clip: target.ref, prop: 'x', from: -W * 0.7, to: W * 0.7, easing: 'easeInOut' }); parts2.push('atravessando a tela'); }
    if (Object.keys(set).length > 2) ops.unshift(set);
    if (ops.length) return { ops, reply: `Pronto: "${target.name}" ${parts2.join(', ')}.`, provider: 'local' };
  }

  return {
    ops: [],
    reply: 'Não entendi o que alterar. Exemplos do que eu sei fazer:\n• ' + CHAT_EXAMPLES.slice(0, 8).join('\n• ') + (target ? '' : '\nDica: selecione um elemento antes, ou diga qual é ("o texto", "o dragão", "a cena 2").'),
    provider: 'local',
  };
}
