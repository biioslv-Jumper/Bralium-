// Geradores 3D procedurais: personagens animados, objetos e cenários a partir de um pedido em português.
'use strict';
const G = require('./gltf');
const V2 = require('./v2'); // versão 2 (mais detalhada): dragão, peixe e todos os cenários

const COLORS = {
  vermelho: [0.85, 0.12, 0.08], azul: [0.12, 0.35, 0.9], verde: [0.15, 0.65, 0.25], amarelo: [0.98, 0.8, 0.1], roxo: [0.5, 0.2, 0.8],
  laranja: [0.98, 0.5, 0.1], preto: [0.06, 0.06, 0.07], branco: [0.92, 0.92, 0.94], rosa: [0.95, 0.45, 0.7], dourado: [0.95, 0.72, 0.2],
  cinza: [0.5, 0.52, 0.56], marrom: [0.45, 0.28, 0.14], prata: [0.78, 0.8, 0.84], ciano: [0.1, 0.8, 0.85],
};
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const KINDS = {
  personagem: [['dragao', /dragao|dragon/], ['robo', /robo|robot|androide/], ['gato', /gato|gatinho|cat/], ['cachorro', /cachorro|cao|dog|lobo/], ['passaro', /passaro|ave|aguia|pombo|bird|coruja/], ['peixe', /peixe|tubarao|fish|baleia/], ['humano', /pessoa|humano|boneco|homem|mulher|menino|menina|personagem/]],
  modelo: [['casa', /casa|cabana|chale/], ['arvore', /arvore|pinheiro/], ['carro', /carro|carrinho|veiculo/], ['foguete', /foguete|nave|rocket/], ['espada', /espada|sabre/], ['mesa', /mesa/], ['cadeira', /cadeira|banco/], ['castelo', /castelo|torre/], ['trofeu', /trofeu|taca/]],
  cenario: [['cidade', /cidade|predios|metropole/], ['floresta', /floresta|mata|bosque/], ['montanhas', /montanha|serra/], ['deserto', /deserto|dunas/], ['praia', /praia|mar|oceano|ilha/], ['espaco', /espaco|planeta|galaxia|estrelas/], ['sala', /sala|quarto|escritorio/]],
};
const ANIMS = [['voar', /voa|voando|voar|batendo as asas/], ['andar', /anda|andando|andar|caminh/], ['pular', /pula|pulando|pular/], ['nadar', /nada|nadando|nadar/], ['acenar', /acena|acenando|tchau/], ['girar', /gira|girando|girar|rodando/], ['parado', /parado|idle|respir/]];

/** Pedido em português → especificação. */
function specFromText(text, hint) {
  const t = norm(text);
  let category = hint && hint.startsWith('3d.') ? { '3d.modelo': 'modelo', '3d.personagem': 'personagem', '3d.cenario': 'cenario' }[hint] : null;
  let kind = null;
  for (const cat of category ? [category] : ['personagem', 'cenario', 'modelo']) {
    for (const [k, re] of KINDS[cat]) if (new RegExp('\\b(?:' + re.source + ')').test(t)) { category = cat; kind = k; break; }
    if (kind) break;
  }
  if (!kind) { category = category || 'modelo'; kind = category === 'personagem' ? 'humano' : category === 'cenario' ? 'cidade' : 'casa'; }
  const color = Object.keys(COLORS).find((c) => new RegExp(`\\b${c}`).test(t)) || null;
  const anim = (ANIMS.find(([, re]) => new RegExp('\\b(?:' + re.source + ')').test(t)) || [])[0] || (category === 'personagem' ? ({ dragao: 'voar', passaro: 'voar', peixe: 'nadar', gato: 'andar', cachorro: 'andar', robo: 'andar', humano: 'acenar' }[kind]) : category === 'modelo' ? 'girar' : null);
  const night = /noite|noturn|escur/.test(t);
  return { category, kind, color, anim, night, text: String(text).slice(0, 300) };
}

// ---------- utilidades de cena ----------
function builder(name) {
  const materials = {};
  const tracks = [];
  const mat = (n, color, o = {}) => { materials[n] = { color, rough: 0.55, ...o }; return n; };
  const node = (name, geo, matName, t, r, s, children) => ({ name, ...(geo ? { mesh: { geo, mat: matName } } : {}), ...(t ? { t } : {}), ...(r ? { r } : {}), ...(s ? { s } : {}), ...(children ? { children } : {}) });
  /** Animação em laço: função do tempo normalizado (0..1) → valor. */
  const loop = (nodeName, path, fn, duration = 2, steps = 24) => {
    const times = [], values = [];
    for (let i = 0; i <= steps; i++) { const u = i / steps; times.push(+(u * duration).toFixed(4)); values.push(fn(u)); }
    tracks.push({ node: nodeName, path, times, values });
  };
  const finish = (nodes, animName = 'animacao', duration = 2, extras) => ({ name, nodes, materials, extras, animations: tracks.length ? [{ name: animName, duration, tracks }] : [] });
  return { mat, node, loop, finish };
}
const S = Math.sin, TAU = Math.PI * 2;
const shade = (c, k) => c.map((v) => Math.max(0, Math.min(1, v * k)));

// ---------- personagens ----------
function dragon(spec) {
  const B = builder('Dragão');
  const c = COLORS[spec.color] || COLORS.vermelho;
  B.mat('pele', c); B.mat('barriga', [0.98, 0.8, 0.35]); B.mat('asa', shade(c, 0.75).concat(1), { doubleSided: true }); B.mat('membrana', [0.98, 0.75, 0.45], { doubleSided: true });
  B.mat('olho', [1, 1, 1]); B.mat('pupila', [0.03, 0.03, 0.03]); B.mat('chifre', [0.95, 0.9, 0.8]);
  const wingPts = [[0, 0], [0.4, 0.35], [1.6, 0.9], [1.9, 0.5], [1.5, 0.1], [1.2, -0.25], [0.7, -0.15]].map(([x, y]) => [x * 0.7, y * 0.7]);
  const wing = (side) => B.node('asa_' + side, null, null, [side * 0.25, 0.35, 0.05], null, null, [
    B.node('asa_' + side + '_m', G.flat(wingPts.map(([x, y]) => [x * side, y])), 'membrana', null, G.euler(90, 0, 0)),
  ]);
  const tail = [];
  let parent = null;
  for (let i = 4; i >= 0; i--) {
    const seg = B.node('cauda' + i, null, null, [0, 0.02, i === 0 ? -0.1 : -0.36], null, null, [B.node('cauda' + i + '_m', G.cone(0.17 - i * 0.025, 0.46), 'pele', [0, 0, -0.18], G.euler(-90, 0, 0)), ...(parent ? [parent] : [])]);
    parent = seg;
  }
  const body = B.node('corpo', null, null, [0, 1.1, 0], null, null, [
    B.node('tronco', G.sphere(0.45, 22, 14, 1, 0.85, 1.35), 'pele'),
    B.node('barriga', G.sphere(0.36, 18, 12, 0.85, 0.7, 1.2), 'barriga', [0, -0.12, 0.08]),
    B.node('pescoco', G.cylinder(0.16, 0.22, 0.55), 'pele', [0, 0.4, 0.45], G.euler(35, 0, 0)),
    B.node('cabeca', null, null, [0, 0.72, 0.68], null, null, [
      B.node('cranio', G.sphere(0.27, 18, 12, 1, 0.9, 1.1), 'pele'),
      B.node('focinho', G.box(0.3, 0.2, 0.32), 'pele', [0, -0.06, 0.28]),
      B.node('olho_e', G.sphere(0.075), 'olho', [-0.13, 0.08, 0.17], null, null, [B.node('pupila_e', G.sphere(0.04), 'pupila', [0, 0, 0.05])]),
      B.node('olho_d', G.sphere(0.075), 'olho', [0.13, 0.08, 0.17], null, null, [B.node('pupila_d', G.sphere(0.04), 'pupila', [0, 0, 0.05])]),
      B.node('chifre_e', G.cone(0.05, 0.22), 'chifre', [-0.12, 0.28, -0.05], G.euler(-25, 0, 15)),
      B.node('chifre_d', G.cone(0.05, 0.22), 'chifre', [0.12, 0.28, -0.05], G.euler(-25, 0, -15)),
    ]),
    wing(1), wing(-1),
    B.node('cauda_base', null, null, [0, -0.05, -0.45], null, null, [parent]),
    ...[[-0.22, 0.25], [0.22, 0.25], [-0.22, -0.3], [0.22, -0.3]].map(([x, z], i) => B.node('perna' + i, G.cylinder(0.07, 0.09, 0.45), 'pele', [x, -0.45, z])),
  ]);
  const fly = spec.anim !== 'parado';
  const D = fly ? 1.2 : 3;
  B.loop('asa_1', 'rotation', (u) => G.euler(0, 0, 22 + (fly ? 35 : 8) * S(u * TAU)), D);
  B.loop('asa_-1', 'rotation', (u) => G.euler(0, 0, -22 - (fly ? 35 : 8) * S(u * TAU)), D);
  B.loop('corpo', 'translation', (u) => [0, 1.1 + (fly ? 0.12 : 0.03) * S(u * TAU + 1.6), 0], D);
  B.loop('cabeca', 'rotation', (u) => G.euler(6 * S(u * TAU), 8 * S(u * TAU / 1), 0), D);
  for (let i = 0; i < 5; i++) B.loop('cauda' + i, 'rotation', (u) => G.euler(-4, 12 * S(u * TAU - i * 0.6), 0), D);
  return B.finish([body], fly ? 'voar' : 'parado', D);
}

function quadruped(spec, kind) {
  const B = builder(kind === 'gato' ? 'Gato' : 'Cachorro');
  const c = COLORS[spec.color] || (kind === 'gato' ? COLORS.laranja : COLORS.marrom);
  B.mat('pelo', c); B.mat('claro', shade(c, 1.35)); B.mat('olho', [1, 1, 1]); B.mat('pupila', [0.03, 0.03, 0.03]); B.mat('nariz', [0.1, 0.05, 0.05]);
  const legs = [[-0.2, 0.35], [0.2, 0.35], [-0.2, -0.35], [0.2, -0.35]].map(([x, z], i) => B.node('perna' + i, null, null, [x, -0.18, z], null, null, [B.node('perna' + i + '_m', G.cylinder(0.07, 0.07, 0.5), 'pelo', [0, -0.25, 0])]));
  const ears = kind === 'gato'
    ? [B.node('orelha_e', G.cone(0.09, 0.18), 'pelo', [-0.13, 0.22, 0]), B.node('orelha_d', G.cone(0.09, 0.18), 'pelo', [0.13, 0.22, 0])]
    : [B.node('orelha_e', G.sphere(0.1, 12, 8, 0.6, 1.3, 0.4), 'claro', [-0.2, 0.05, -0.02]), B.node('orelha_d', G.sphere(0.1, 12, 8, 0.6, 1.3, 0.4), 'claro', [0.2, 0.05, -0.02])];
  const root = B.node('corpo', null, null, [0, 0.75, 0], null, null, [
    B.node('tronco', G.sphere(0.3, 20, 12, 1, 0.9, 1.7), 'pelo'),
    B.node('cabeca', null, null, [0, 0.25, 0.55], null, null, [
      B.node('cranio', G.sphere(0.22), 'pelo'), B.node('focinho', G.sphere(0.11, 14, 10, 1.2, 0.8, 1), 'claro', [0, -0.05, 0.18]),
      B.node('nariz', G.sphere(0.04), 'nariz', [0, -0.01, 0.29]),
      B.node('olho_e', G.sphere(0.05), 'olho', [-0.09, 0.06, 0.17], null, null, [B.node('p_e', G.sphere(0.028), 'pupila', [0, 0, 0.035])]),
      B.node('olho_d', G.sphere(0.05), 'olho', [0.09, 0.06, 0.17], null, null, [B.node('p_d', G.sphere(0.028), 'pupila', [0, 0, 0.035])]),
      ...ears,
    ]),
    B.node('cauda', null, null, [0, 0.1, -0.48], null, null, [B.node('cauda_m', G.cylinder(0.035, 0.05, 0.5), 'pelo', [0, 0.22, -0.05], G.euler(-30, 0, 0))]),
    ...legs,
  ]);
  const D = 1;
  [0, 3, 1, 2].forEach((leg, k) => B.loop('perna' + leg, 'rotation', (u) => G.euler(28 * S(u * TAU + (k < 2 ? 0 : Math.PI)), 0, 0), D));
  B.loop('cauda', 'rotation', (u) => G.euler(0, 0, 25 * S(u * TAU * 2)), D);
  B.loop('corpo', 'translation', (u) => [0, 0.75 + 0.03 * Math.abs(S(u * TAU)), 0], D);
  return B.finish([root], 'andar', D);
}

function robot(spec) {
  const B = builder('Robô');
  const c = COLORS[spec.color] || COLORS.prata;
  B.mat('metal', c, { metal: 0.7, rough: 0.35 }); B.mat('escuro', [0.15, 0.16, 0.2], { metal: 0.5 }); B.mat('luz', [0.2, 0.9, 1], { emissive: [0.1, 0.8, 1] });
  const limb = (n, x, y, len) => B.node(n, null, null, [x, y, 0], null, null, [B.node(n + '_m', G.box(0.16, len, 0.16), 'metal', [0, -len / 2, 0]), B.node(n + '_j', G.sphere(0.1), 'escuro')]);
  const root = B.node('corpo', null, null, [0, 1.05, 0], null, null, [
    B.node('tronco', G.box(0.6, 0.7, 0.4), 'metal'),
    B.node('painel', G.box(0.3, 0.2, 0.05), 'luz', [0, 0.05, 0.21]),
    B.node('cabeca', null, null, [0, 0.55, 0], null, null, [
      B.node('cabeca_m', G.box(0.42, 0.34, 0.36), 'metal'),
      B.node('visor', G.box(0.32, 0.09, 0.04), 'luz', [0, 0.03, 0.19]),
      B.node('antena', G.cylinder(0.015, 0.015, 0.25), 'escuro', [0.12, 0.29, 0], null, null, [B.node('ponta', G.sphere(0.04), 'luz', [0, 0.14, 0])]),
    ]),
    limb('braco_e', -0.42, 0.25, 0.6), limb('braco_d', 0.42, 0.25, 0.6),
    limb('perna_e', -0.17, -0.36, 0.68), limb('perna_d', 0.17, -0.36, 0.68),
  ]);
  const D = 1.2;
  const wave = spec.anim === 'acenar';
  B.loop('braco_e', 'rotation', (u) => G.euler(30 * S(u * TAU), 0, 0), D);
  B.loop('braco_d', 'rotation', (u) => (wave ? G.euler(0, 0, 150 + 20 * S(u * TAU * 2)) : G.euler(-30 * S(u * TAU), 0, 0)), D);
  B.loop('perna_e', 'rotation', (u) => G.euler(-25 * S(u * TAU), 0, 0), D);
  B.loop('perna_d', 'rotation', (u) => G.euler(25 * S(u * TAU), 0, 0), D);
  B.loop('cabeca', 'rotation', (u) => G.euler(0, 15 * S(u * TAU / 1), 0), D);
  return B.finish([root], wave ? 'acenar' : 'andar', D);
}

function bird(spec) {
  const B = builder('Pássaro');
  const c = COLORS[spec.color] || COLORS.azul;
  B.mat('pena', c); B.mat('peito', shade(c, 1.5)); B.mat('bico', [0.98, 0.65, 0.1]); B.mat('olho', [0.03, 0.03, 0.03]); B.mat('asa', shade(c, 0.8), { doubleSided: true });
  const wing = (side) => B.node('asa_' + side, null, null, [side * 0.18, 0.08, 0], null, null, [B.node('asa_' + side + '_m', G.flat([[0, 0.12], [0.9 * side, 0.05], [0.75 * side, -0.12], [0, -0.15]].map(([x, y]) => [x, y])), 'asa', null, G.euler(90, 0, 0))]);
  const root = B.node('corpo', null, null, [0, 1.2, 0], null, null, [
    B.node('tronco', G.sphere(0.25, 18, 12, 0.9, 0.85, 1.4), 'pena'), B.node('peito', G.sphere(0.18, 14, 10, 0.9, 0.9, 1), 'peito', [0, -0.05, 0.12]),
    B.node('cabeca', G.sphere(0.16), 'pena', [0, 0.2, 0.3], null, null, [
      B.node('bico', G.cone(0.05, 0.16), 'bico', [0, -0.02, 0.18], G.euler(90, 0, 0)),
      B.node('olho_e', G.sphere(0.03), 'olho', [-0.08, 0.04, 0.12]), B.node('olho_d', G.sphere(0.03), 'olho', [0.08, 0.04, 0.12]),
    ]),
    B.node('cauda', G.flat([[-0.1, 0], [0.1, 0], [0.16, -0.35], [-0.16, -0.35]]), 'asa', [0, 0, -0.32], G.euler(-70, 0, 0)),
    wing(1), wing(-1),
  ]);
  const D = 0.6;
  B.loop('asa_1', 'rotation', (u) => G.euler(0, 0, 45 * S(u * TAU)), D);
  B.loop('asa_-1', 'rotation', (u) => G.euler(0, 0, -45 * S(u * TAU)), D);
  B.loop('corpo', 'translation', (u) => [0, 1.2 + 0.06 * S(u * TAU + 1.6), 0], D);
  return B.finish([root], 'voar', D);
}

function fish(spec) {
  const B = builder('Peixe');
  const c = COLORS[spec.color] || COLORS.laranja;
  B.mat('escama', c, { rough: 0.3 }); B.mat('barbatana', shade(c, 1.3), { doubleSided: true }); B.mat('olho', [1, 1, 1]); B.mat('pupila', [0.03, 0.03, 0.03]);
  const root = B.node('corpo', null, null, [0, 1, 0], null, null, [
    B.node('tronco', G.sphere(0.35, 22, 14, 0.5, 0.8, 1.3), 'escama'),
    B.node('olho_e', G.sphere(0.06), 'olho', [-0.14, 0.08, 0.3], null, null, [B.node('p1', G.sphere(0.035), 'pupila', [-0.03, 0, 0.02])]),
    B.node('olho_d', G.sphere(0.06), 'olho', [0.14, 0.08, 0.3], null, null, [B.node('p2', G.sphere(0.035), 'pupila', [0.03, 0, 0.02])]),
    B.node('dorsal', G.flat([[0, 0], [0.25, 0], [0.05, 0.25]]), 'barbatana', [0, 0.26, 0], G.euler(0, 90, 0)),
    B.node('cauda', null, null, [0, 0, -0.45], null, null, [B.node('cauda_m', G.flat([[0, 0], [-0.35, 0.3], [-0.3, 0], [-0.35, -0.3]]), 'barbatana', null, G.euler(0, 90, 0))]),
  ]);
  const D = 1;
  B.loop('cauda', 'rotation', (u) => G.euler(0, 30 * S(u * TAU), 0), D);
  B.loop('corpo', 'rotation', (u) => G.euler(0, -8 * S(u * TAU), 0), D);
  return B.finish([root], 'nadar', D);
}

function human(spec) {
  const B = builder('Personagem');
  const c = COLORS[spec.color] || COLORS.azul;
  B.mat('pele', [0.95, 0.76, 0.6]); B.mat('roupa', c); B.mat('calca', [0.15, 0.18, 0.28]); B.mat('cabelo', [0.18, 0.1, 0.05]); B.mat('olho', [0.05, 0.05, 0.05]);
  const limb = (n, x, y, len, m) => B.node(n, null, null, [x, y, 0], null, null, [B.node(n + '_m', G.cylinder(0.08, 0.07, len), m, [0, -len / 2, 0])]);
  const root = B.node('corpo', null, null, [0, 1.0, 0], null, null, [
    B.node('tronco', G.cylinder(0.22, 0.2, 0.62), 'roupa', [0, 0.1, 0]),
    B.node('cabeca', null, null, [0, 0.62, 0], null, null, [
      B.node('rosto', G.sphere(0.2), 'pele'), B.node('cabelo', G.sphere(0.21, 18, 10, 1, 0.7, 1), 'cabelo', [0, 0.07, -0.02]),
      B.node('olho_e', G.sphere(0.025), 'olho', [-0.07, 0.03, 0.18]), B.node('olho_d', G.sphere(0.025), 'olho', [0.07, 0.03, 0.18]),
    ]),
    limb('braco_e', -0.3, 0.36, 0.55, 'roupa'), limb('braco_d', 0.3, 0.36, 0.55, 'roupa'),
    limb('perna_e', -0.11, -0.2, 0.75, 'calca'), limb('perna_d', 0.11, -0.2, 0.75, 'calca'),
  ]);
  const D = 1.2;
  const walk = spec.anim === 'andar', jump = spec.anim === 'pular';
  B.loop('braco_d', 'rotation', (u) => (walk ? G.euler(-30 * S(u * TAU), 0, 0) : G.euler(0, 0, 150 + 25 * S(u * TAU * 2))), D);
  B.loop('braco_e', 'rotation', (u) => G.euler(30 * S(u * TAU) * (walk ? 1 : 0.2), 0, -5), D);
  B.loop('perna_e', 'rotation', (u) => G.euler(walk ? -28 * S(u * TAU) : 0, 0, 0), D);
  B.loop('perna_d', 'rotation', (u) => G.euler(walk ? 28 * S(u * TAU) : 0, 0, 0), D);
  B.loop('corpo', 'translation', (u) => [0, 1.0 + (jump ? 0.5 * Math.max(0, S(u * TAU)) : 0.02 * S(u * TAU * 2)), 0], D);
  return B.finish([root], walk ? 'andar' : jump ? 'pular' : 'acenar', D);
}

// ---------- objetos ----------
function model(spec) {
  const B = builder(spec.kind);
  const c = COLORS[spec.color];
  const k = spec.kind;
  let nodes;
  if (k === 'casa') {
    B.mat('parede', c || [0.95, 0.88, 0.75]); B.mat('telhado', [0.7, 0.2, 0.12]); B.mat('porta', [0.4, 0.24, 0.12]); B.mat('janela', [0.6, 0.85, 1], { emissive: [0.15, 0.2, 0.25] });
    nodes = [B.node('casa', null, null, [0, 0, 0], null, null, [
      B.node('paredes', G.box(2, 1.4, 1.6), 'parede', [0, 0.7, 0]), B.node('telhado', G.prism(2.3, 0.9, 1.9), 'telhado', [0, 1.4, 0]),
      B.node('porta', G.box(0.42, 0.8, 0.05), 'porta', [0, 0.4, 0.81]), B.node('janela_e', G.box(0.4, 0.35, 0.05), 'janela', [-0.6, 0.85, 0.81]), B.node('janela_d', G.box(0.4, 0.35, 0.05), 'janela', [0.6, 0.85, 0.81]),
      B.node('chamine', G.box(0.25, 0.6, 0.25), 'telhado', [0.55, 1.8, -0.3]),
    ])];
  } else if (k === 'arvore') {
    B.mat('tronco', [0.42, 0.26, 0.13]); B.mat('folha', c || [0.18, 0.6, 0.22]);
    nodes = [B.node('arvore', null, null, null, null, null, [B.node('tronco', G.cylinder(0.12, 0.18, 1.2), 'tronco', [0, 0.6, 0]), B.node('copa1', G.cone(0.8, 1.1), 'folha', [0, 1.5, 0]), B.node('copa2', G.cone(0.6, 0.9), 'folha', [0, 2.0, 0]), B.node('copa3', G.cone(0.4, 0.7), 'folha', [0, 2.45, 0])])];
  } else if (k === 'carro') {
    B.mat('lataria', c || COLORS.vermelho, { metal: 0.6, rough: 0.3 }); B.mat('vidro', [0.55, 0.75, 0.9, 0.8], { rough: 0.1 }); B.mat('pneu', [0.08, 0.08, 0.08]); B.mat('farol', [1, 1, 0.8], { emissive: [1, 0.95, 0.7] });
    const wheel = (x, z) => B.node(`roda_${x}_${z}`, G.cylinder(0.28, 0.28, 0.22), 'pneu', [x, 0.28, z], G.euler(0, 0, 90));
    nodes = [B.node('carro', null, null, null, null, null, [B.node('base', G.box(1.7, 0.45, 3.4), 'lataria', [0, 0.55, 0]), B.node('cabine', G.box(1.4, 0.45, 1.7), 'vidro', [0, 1.0, -0.2]), B.node('farol_e', G.box(0.3, 0.12, 0.05), 'farol', [-0.55, 0.62, 1.71]), B.node('farol_d', G.box(0.3, 0.12, 0.05), 'farol', [0.55, 0.62, 1.71]), wheel(-0.85, 1.1), wheel(0.85, 1.1), wheel(-0.85, -1.1), wheel(0.85, -1.1)])];
  } else if (k === 'foguete') {
    B.mat('casco', c || COLORS.branco, { metal: 0.4 }); B.mat('ponta', COLORS.vermelho); B.mat('janela', [0.4, 0.8, 1], { emissive: [0.2, 0.5, 0.8] }); B.mat('fogo', [1, 0.6, 0.1], { emissive: [1, 0.45, 0.05] });
    nodes = [B.node('foguete', null, null, null, null, null, [B.node('corpo', G.cylinder(0.4, 0.4, 2), 'casco', [0, 1.4, 0]), B.node('ponta', G.cone(0.4, 0.8), 'ponta', [0, 2.8, 0]), B.node('janela', G.sphere(0.16), 'janela', [0, 1.9, 0.36]),
      ...[0, 120, 240].map((a) => B.node('aleta' + a, G.flat([[0, 0], [0.55, -0.1], [0.5, -0.6], [0, -0.5]]), 'ponta', [0, 0.75, 0], G.euler(0, a, 0))), B.node('fogo', G.cone(0.3, 0.7), 'fogo', [0, 0.05, 0], G.euler(180, 0, 0))])];
  } else if (k === 'espada') {
    B.mat('lamina', COLORS.prata, { metal: 0.9, rough: 0.15 }); B.mat('guarda', c || COLORS.dourado, { metal: 0.8, rough: 0.3 }); B.mat('cabo', [0.3, 0.15, 0.08]);
    nodes = [B.node('espada', null, null, [0, 0.4, 0], null, null, [B.node('lamina', G.box(0.16, 2, 0.04), 'lamina', [0, 1.3, 0]), B.node('ponta', G.flat([[-0.08, 0], [0.08, 0], [0, 0.25]]), 'lamina', [0, 2.3, 0]), B.node('guarda', G.box(0.7, 0.1, 0.12), 'guarda', [0, 0.28, 0]), B.node('cabo', G.cylinder(0.05, 0.05, 0.45), 'cabo', [0, 0, 0]), B.node('pomo', G.sphere(0.08), 'guarda', [0, -0.26, 0])])];
  } else if (k === 'mesa' || k === 'cadeira') {
    B.mat('madeira', c || [0.55, 0.35, 0.18]);
    const mesa = k === 'mesa';
    const w = mesa ? 1.6 : 0.6, d = mesa ? 0.9 : 0.6, h = mesa ? 0.8 : 0.5;
    const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => B.node('pe' + i, G.box(0.08, h, 0.08), 'madeira', [a * (w / 2 - 0.08), h / 2, b * (d / 2 - 0.08)]));
    nodes = [B.node(k, null, null, null, null, null, [B.node('tampo', G.box(w, 0.07, d), 'madeira', [0, h, 0]), ...legs, ...(mesa ? [] : [B.node('encosto', G.box(w, 0.6, 0.06), 'madeira', [0, h + 0.33, -d / 2 + 0.03])])])];
  } else if (k === 'castelo') {
    B.mat('pedra', c || [0.7, 0.68, 0.62]); B.mat('telhado', [0.35, 0.2, 0.55]); B.mat('porta', [0.3, 0.18, 0.1]);
    const tower = (x, z) => B.node(`torre_${x}_${z}`, null, null, [x, 0, z], null, null, [B.node('t', G.cylinder(0.45, 0.5, 2.6), 'pedra', [0, 1.3, 0]), B.node('c', G.cone(0.6, 1), 'telhado', [0, 3.1, 0])]);
    nodes = [B.node('castelo', null, null, null, null, null, [B.node('muralha', G.box(3, 1.6, 3), 'pedra', [0, 0.8, 0]), B.node('torre_central', G.box(1.2, 2.8, 1.2), 'pedra', [0, 1.4, 0]), B.node('topo', G.prism(1.4, 0.9, 1.4), 'telhado', [0, 2.8, 0]), B.node('porta', G.box(0.6, 0.9, 0.05), 'porta', [0, 0.45, 1.51]), tower(-1.5, -1.5), tower(1.5, -1.5), tower(-1.5, 1.5), tower(1.5, 1.5)])];
  } else {
    B.mat('ouro', c || COLORS.dourado, { metal: 0.9, rough: 0.25 }); B.mat('base', [0.15, 0.12, 0.1]);
    nodes = [B.node('trofeu', null, null, null, null, null, [B.node('base', G.box(0.8, 0.3, 0.8), 'base', [0, 0.15, 0]), B.node('haste', G.cylinder(0.08, 0.15, 0.6), 'ouro', [0, 0.6, 0]), B.node('taca', G.cylinder(0.5, 0.18, 0.7), 'ouro', [0, 1.25, 0]), B.node('alca_e', G.sphere(0.15, 12, 8, 0.4, 1, 0.4), 'ouro', [-0.55, 1.3, 0]), B.node('alca_d', G.sphere(0.15, 12, 8, 0.4, 1, 0.4), 'ouro', [0.55, 1.3, 0])])];
  }
  const root = B.node('modelo', null, null, null, null, null, nodes);
  if (spec.anim === 'girar') B.loop('modelo', 'rotation', (u) => G.euler(0, u * 360, 0), 6, 36);
  return B.finish([root], 'girar', 6);
}

// ---------- cenários ----------
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; }; }
function scenery(spec) {
  const B = builder('Cenário: ' + spec.kind);
  const r = rng(7), k = spec.kind, night = spec.night;
  const nodes = [];
  const sky = night ? [0.9, 0.9, 0.8] : [1, 0.95, 0.7];
  B.mat('astro', sky, { emissive: sky });
  nodes.push(B.node('astro', G.sphere(1.2), 'astro', [12, 14, -30]));
  if (k === 'cidade') {
    B.mat('chao', [0.2, 0.21, 0.24]); B.mat('rua', [0.12, 0.12, 0.14]);
    nodes.push(B.node('chao', G.box(40, 0.1, 40), 'chao', [0, -0.05, 0]));
    const cols = [[0.55, 0.58, 0.65], [0.35, 0.4, 0.5], [0.7, 0.68, 0.62], [0.25, 0.28, 0.35]];
    cols.forEach((c, i) => B.mat('predio' + i, c, { rough: 0.4, metal: 0.2 }));
    B.mat('janelas', [1, 0.85, 0.5], { emissive: night ? [1, 0.8, 0.4] : [0.1, 0.1, 0.08] });
    let n = 0;
    for (let x = -12; x <= 12; x += 3) for (let z = -12; z <= 12; z += 3) {
      if (Math.abs(x) < 2 && Math.abs(z) < 4) continue;
      const h = 1.5 + r() * (Math.hypot(x, z) < 8 ? 9 : 5), w = 1.6 + r() * 0.8;
      nodes.push(B.node('predio' + n, G.box(w, h, w), 'predio' + (n % 4), [x + r() - 0.5, h / 2, z + r() - 0.5], null, null, [B.node('jan' + n, G.box(w * 1.01, h * 0.8, w * 0.3), 'janelas', [0, 0, 0])]));
      n++;
    }
  } else if (k === 'floresta' || k === 'montanhas') {
    B.mat('grama', [0.2, 0.5, 0.2]); B.mat('tronco', [0.4, 0.25, 0.12]); B.mat('folha', [0.1, 0.42, 0.18]); B.mat('rocha', [0.5, 0.5, 0.55]); B.mat('neve', [0.95, 0.96, 1]);
    nodes.push(B.node('terreno', G.terrain(40, 40, (x, z) => (k === 'montanhas' ? 0.6 : 0.25) * Math.sin(x * 0.4) * Math.cos(z * 0.35)), 'grama'));
    if (k === 'montanhas') for (let i = 0; i < 7; i++) { const h = 6 + r() * 6; nodes.push(B.node('monte' + i, G.cone(4 + r() * 3, h, 10), 'rocha', [-15 + i * 5, h / 2 - 0.5, -14 - r() * 6], null, null, [B.node('neve' + i, G.cone(1.6, h * 0.3, 10), 'neve', [0, h * 0.36, 0])])); }
    const trees = k === 'floresta' ? 70 : 25;
    for (let i = 0; i < trees; i++) { const x = (r() - 0.5) * 34, z = (r() - 0.5) * 34; if (Math.hypot(x, z) < 3) continue; const s = 0.7 + r() * 0.8; nodes.push(B.node('arvore' + i, null, null, [x, 0, z], null, [s, s, s], [B.node('t', G.cylinder(0.1, 0.15, 1), 'tronco', [0, 0.5, 0]), B.node('f', G.cone(0.7, 1.8, 10), 'folha', [0, 1.7, 0])])); }
  } else if (k === 'deserto' || k === 'praia') {
    B.mat('areia', [0.93, 0.78, 0.5]); B.mat('agua', [0.1, 0.45, 0.75, 0.9], { rough: 0.1 }); B.mat('cacto', [0.25, 0.55, 0.25]); B.mat('tronco', [0.5, 0.35, 0.2]); B.mat('folha', [0.2, 0.6, 0.25], { doubleSided: true });
    nodes.push(B.node('dunas', G.terrain(40, 40, (x, z) => (k === 'deserto' ? 0.9 : 0.15) * Math.sin(x * 0.3 + Math.cos(z * 0.2)) * Math.cos(z * 0.25)), 'areia'));
    if (k === 'praia') nodes.push(B.node('mar', G.box(40, 0.1, 20), 'agua', [0, 0.05, -18]));
    for (let i = 0; i < 10; i++) {
      const x = (r() - 0.5) * 26, z = k === 'praia' ? r() * 10 : (r() - 0.5) * 26;
      nodes.push(k === 'deserto' ? B.node('cacto' + i, G.cylinder(0.25, 0.3, 2), 'cacto', [x, 1, z], null, null, [B.node('b', G.cylinder(0.15, 0.15, 0.8), 'cacto', [0.35, 0.2, 0], G.euler(0, 0, -50))])
        : B.node('coqueiro' + i, G.cylinder(0.12, 0.18, 3), 'tronco', [x, 1.5, z], G.euler(0, 0, 8), null, [0, 72, 144, 216, 288].map((a) => B.node('fo' + a, G.flat([[0, 0], [1.4, 0.15], [1.4, -0.15]]), 'folha', [0, 1.5, 0], G.qmul(G.euler(0, a, 0), G.euler(0, 0, -25))))));
    }
  } else if (k === 'espaco') {
    B.mat('estrela', [1, 1, 1], { emissive: [1, 1, 1] }); B.mat('planeta1', [0.85, 0.5, 0.3]); B.mat('planeta2', [0.3, 0.5, 0.9]); B.mat('anel', [0.85, 0.8, 0.65], { doubleSided: true });
    for (let i = 0; i < 160; i++) { const a = r() * TAU, b = (r() - 0.5) * Math.PI, d = 30 + r() * 10; nodes.push(B.node('estrela' + i, G.sphere(0.08 + r() * 0.1, 6, 4), 'estrela', [Math.cos(a) * Math.cos(b) * d, Math.sin(b) * d, Math.sin(a) * Math.cos(b) * d])); }
    nodes.push(B.node('planeta', G.sphere(3, 32, 20), 'planeta1', [0, 0, 0], null, null, [B.node('anel', G.cylinder(5.2, 5.2, 0.02, 48, false), 'anel', [0, 0, 0], G.euler(18, 0, 10), [1, 1, 1])]));
    nodes.push(B.node('lua', G.sphere(1, 20, 14), 'planeta2', [8, 2, -4]));
  } else {
    B.mat('piso', [0.55, 0.4, 0.25]); B.mat('parede', c(spec) || [0.88, 0.86, 0.82]); B.mat('sofa', [0.25, 0.35, 0.6]); B.mat('luz', [1, 0.95, 0.8], { emissive: [1, 0.9, 0.7] });
    nodes.push(B.node('piso', G.box(8, 0.1, 8), 'piso', [0, -0.05, 0]), B.node('parede_f', G.box(8, 4, 0.1), 'parede', [0, 2, -4]), B.node('parede_e', G.box(0.1, 4, 8), 'parede', [-4, 2, 0]),
      B.node('sofa', G.box(2.4, 0.5, 0.9), 'sofa', [0, 0.25, -3], null, null, [B.node('encosto', G.box(2.4, 0.6, 0.2), 'sofa', [0, 0.5, -0.35])]), B.node('lampada', G.sphere(0.3), 'luz', [0, 3.6, 0]));
  }
  if (k === 'espaco') B.loop('planeta', 'rotation', (u) => G.euler(0, u * 360, 0), 12, 36);
  const frame = { cidade: { c: [0, 2, -1], r: 16 }, espaco: { c: [2, 0, 0], r: 8 }, sala: { c: [0, 1.5, 0], r: 5 } }[k] || { c: [0, k === 'montanhas' ? 3 : 1.5, -2], r: 13 };
  return B.finish(nodes, 'cena', 12, { scenic: true, night: night || k === 'espaco', frame });
}
function c(spec) { return COLORS[spec.color]; }

function build(spec) {
  if (spec.category === 'personagem') {
    return ({ dragao: (x) => V2.dragon(x, COLORS), robo: robot, gato: (x) => quadruped(x, 'gato'), cachorro: (x) => quadruped(x, 'cachorro'), passaro: bird, peixe: (x) => V2.fish(x, COLORS), humano: human }[spec.kind] || human)(spec);
  }
  if (spec.category === 'modelo' && spec.kind === 'arvore') return V2.treeDetailed({ colorRgb: COLORS[spec.color] || undefined, seed: 7 });
  if (spec.category === 'cenario') return V2.scenery({ ...spec, colorRgb: COLORS[spec.color] });
  return model(spec);
}

module.exports = { specFromText, build, COLORS };
