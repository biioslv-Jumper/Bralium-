import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeRules, adaptCreated, diffCorrections, EMPTY, observe, promptContext, snapshot, toJsonl } from '../../src/learning/learning';
import { planDirector } from '../../src/ai/director';
import { applyOps } from '../../src/ai/executor';
import { createProject } from '../../src/model/defaults';
import type { Project } from '../../src/model/types';

function directed(): { p: Project; clips: string[]; scenes: string[] } {
  const p = createProject('t', 'tiktok');
  p.assets.push({ id: 'a1', name: 'dragao.png', file: 'd.png', kind: 'image', mime: 'image/png', size: 1, width: 800, height: 800 } as never);
  const plan = planDirector('Vídeo de 12 segundos de um dragão voando com fumaça e fogo', p, { replace: true });
  const r = applyOps(p, plan.ops, { time: 0, selectedClipId: null });
  return { p, clips: r.createdClips, scenes: r.createdScenes };
}
const all = (p: Project) => p.scenes.flatMap((s) => s.clips);

test('regra só vale depois de 2 observações (ou se for explícita)', () => {
  let L = observe(EMPTY, 'subject.scale', 1.3);
  assert.equal(activeRules(L).length, 0);
  L = observe(L, 'subject.scale', 1.2);
  const r = activeRules(L)[0];
  assert.equal(r.key, 'subject.scale');
  assert.ok(r.value > 1.2 && r.value < 1.3, String(r.value));
  assert.match(r.label, /personagem maior/);
  assert.equal(activeRules(observe(EMPTY, 'text.size', 1.2, true)).length, 1, 'motivo do 👎 vale na hora');
});

test('correções depois da IA: aumentar personagem e apagar fumaça', () => {
  const { p, clips, scenes } = directed();
  const snap = snapshot(p, clips, scenes, 'director', 'x', 'y');
  for (const s of p.scenes) {
    s.clips = s.clips.filter((c) => !(c.type === 'particles' && (c as { preset: string }).preset === 'smoke'));
    for (const c of s.clips) if (c.type === 'image') c.transform.scale *= 1.4;
  }
  const corr = diffCorrections(snap, p);
  const scale = corr.find((c) => c.key === 'subject.scale');
  assert.ok(scale && Math.abs(scale.value - 1.4) < 0.01);
  assert.ok(corr.some((c) => c.key === 'particles.smoke.removed' && c.value === 1));
  assert.ok(corr.some((c) => c.key === 'particles.fire.removed' && c.value === 0), 'fogo mantido conta como "não remover"');
});

test('perfil ajusta o próximo resultado do Director', () => {
  let L = EMPTY;
  L = observe(L, 'subject.scale', 1.3, true);
  L = observe(L, 'particles.smoke.removed', 1, true);
  L = observe(L, 'particles.fire.opacity', 0.5, true);
  L = observe(L, 'text.size', 1.25, true);
  const base = directed();
  const { p, clips, scenes } = directed();
  const applied = adaptCreated(p, clips, scenes, L);
  assert.ok(applied.length >= 3, applied.join(','));
  assert.equal(all(p).filter((c) => c.type === 'particles' && (c as { preset: string }).preset === 'smoke').length, 0, 'sem fumaça');
  const img0 = all(base.p).find((c) => c.type === 'image')!, img1 = all(p).find((c) => c.type === 'image')!;
  assert.equal(img1.transform.scale, Math.round(img0.transform.scale * 1.3));
  const f0 = all(base.p).find((c) => c.type === 'particles' && (c as { preset: string }).preset === 'fire')!;
  const f1 = all(p).find((c) => c.type === 'particles' && (c as { preset: string }).preset === 'fire')!;
  assert.ok(f1.transform.opacity < f0.transform.opacity);
});

test('duração das cenas escala clipes e keyframes juntos', () => {
  const { p, clips, scenes } = directed();
  const d0 = p.scenes.map((s) => s.duration);
  const L = observe(EMPTY, 'scene.duration', 1.25, true);
  adaptCreated(p, clips, scenes, L);
  p.scenes.forEach((s, i) => {
    assert.ok(Math.abs(s.duration - d0[i] * 1.25) < 0.02);
    for (const c of s.clips) assert.ok(c.start + c.duration <= s.duration + 0.01, 'clipe dentro da cena');
  });
});

test('contexto para IAs e exportação JSONL', () => {
  let L = observe(EMPTY, 'camera.intensity', 0.7, true);
  L = { ...L, examples: [{ prompt: 'dragão voando', summary: '4 cenas', at: '' }], events: [{ at: '1', mode: 'director', prompt: 'p', summary: 's', rating: 1 }] };
  const ctx = promptContext(L);
  assert.match(ctx, /PREFERÊNCIAS APRENDIDAS/); assert.match(ctx, /câmera mais suave/); assert.match(ctx, /dragão voando/);
  assert.equal(promptContext({ ...L, enabled: false }), '');
  const line = JSON.parse(toJsonl(L).trim());
  assert.equal(line.rating, 1);
});
