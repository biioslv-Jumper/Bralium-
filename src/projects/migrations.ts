// VERSIONAMENTO DO FORMATO .rafa — cada versão nova tem uma migração; projetos antigos continuam abrindo.
//  v1 (Fase 1): cenas, clipes de imagem/texto, keyframes básicos
//  v2 (Fase 2–9): câmera, efeitos, partículas, transições, mídia, legendas, personagens, histórico de IA
//  v3 (Fase 10): marcadores na timeline, histórico de formato e estatísticas do projeto
import { APP_VERSION, baseTransform, createScene, createTrack, DEFAULT_TEXT_STYLE, defaultCamera, NO_CROP } from '../model/defaults';
import type { Project } from '../model/types';

export const CURRENT_VERSION = 3;

type Raw = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const MIGRATIONS: { from: number; to: number; run: (p: Raw) => void }[] = [
  {
    from: 1, to: 2, run: (p) => {
      p.characters ||= [];
      p.aiHistory ||= [];
      for (const t of p.tracks || []) { t.opacity ??= 100; t.blend ||= 'normal'; }
      if (!(p.tracks || []).some((t: Raw) => t.kind === 'particles')) {
        const idx = Math.max(0, p.tracks.findIndex((t: Raw) => t.kind === 'image'));
        p.tracks.splice(idx, 0, createTrack('particles', 1));
      }
      for (const s of p.scenes || []) {
        s.camera ||= defaultCamera();
        s.effects ||= [];
        s.transition ||= { type: 'none', duration: 0.5 };
        for (const c of s.clips || []) {
          c.effects ||= [];
          c.transform = { ...baseTransform(), ...(c.transform || {}) };
          if (c.type === 'text') c.style = { ...DEFAULT_TEXT_STYLE, ...c.style, weight: c.style?.weight ?? (c.style?.bold ? 700 : 400), gradient: { ...DEFAULT_TEXT_STYLE.gradient } };
          if (c.type === 'image') c.crop ||= { ...NO_CROP };
        }
      }
    },
  },
  {
    from: 2, to: 3, run: (p) => {
      p.markers ||= [];
    },
  },
];

/** Valida, migra até a versão atual e completa campos ausentes. */
export function normalizeProject(raw: Raw): Project {
  if (!raw || raw.format !== 'rafa-studio-project') throw new Error('Arquivo inválido: não é um projeto Rafa Studio.');
  const v0 = Number(raw.version) || 1;
  if (v0 > CURRENT_VERSION) throw new Error(`Este projeto foi criado por uma versão mais nova do Rafa Studio (formato v${raw.version}).`);
  const p = raw;
  p.metadata = { ...(p.metadata || {}), app: 'Rafa Studio AI', appVersion: APP_VERSION };
  p.metadata.formatHistory ||= [];
  for (let v = v0; v < CURRENT_VERSION; v++) {
    const m = MIGRATIONS.find((x) => x.from === v);
    if (!m) throw new Error(`Sem migração do formato v${v}.`);
    m.run(p);
    p.metadata.formatHistory.push({ version: m.to, at: new Date().toISOString() });
  }
  p.version = CURRENT_VERSION;
  // Completa qualquer campo ausente (arquivos editados à mão, versões intermediárias).
  p.tracks ||= []; p.assets ||= []; p.assetFolders ||= []; p.characters ||= []; p.aiHistory ||= []; p.markers ||= [];
  for (const t of p.tracks) {
    t.opacity ??= 100; t.blend ||= 'normal';
    if (t.kind === 'audio') { t.role ||= 'music'; t.volume ??= 100; t.muted ??= false; }
  }
  p.scenes = (p.scenes || []).length ? p.scenes : [createScene(1)];
  for (const s of p.scenes) {
    s.clips ||= [];
    s.camera ||= defaultCamera();
    s.camera.keyframes ||= {};
    s.camera.shakeSpeed ??= 10;
    s.effects ||= [];
    s.transition ||= { type: 'none', duration: 0.5 };
    for (const c of s.clips) {
      c.keyframes ||= {};
      c.effects ||= [];
      c.anim ||= { in: 'none', inDuration: 0.4, out: 'none', outDuration: 0.4 };
      c.transform = { ...baseTransform(), ...(c.transform || {}) };
      if (c.type === 'image' || c.type === 'video') c.crop ||= { ...NO_CROP };
      if (c.type === 'text' || c.type === 'subtitle') {
        c.style = { ...DEFAULT_TEXT_STYLE, ...c.style, gradient: { ...DEFAULT_TEXT_STYLE.gradient, ...(c.style?.gradient || {}) } };
        if (c.style.weight == null) c.style.weight = c.style.bold ? 700 : 400;
      }
      if (!p.tracks.find((t: Raw) => t.id === c.trackId && t.kind === c.type)) {
        let tr = p.tracks.find((t: Raw) => t.kind === c.type);
        if (!tr) { tr = createTrack(c.type, 1); p.tracks.push(tr); }
        c.trackId = tr.id;
      }
    }
  }
  return p as Project;
}

/** Estatísticas gravadas no arquivo ao salvar. */
export function projectStats(p: Project) {
  return {
    duration: Math.round(p.scenes.reduce((a, s) => a + s.duration, 0) * 100) / 100,
    scenes: p.scenes.length,
    clips: p.scenes.reduce((a, s) => a + s.clips.length, 0),
    assets: p.assets.length,
  };
}
