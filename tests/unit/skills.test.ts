import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseSkill, rawSkillUrl } from '../../src/chat/skills';
import BUILTIN from '../../src/chat/skills.generated.json';

test('lê SKILL.md (frontmatter simples e em várias linhas)', () => {
  const s = parseSkill('---\nname: Minha-Skill\ndescription: "Faz X quando Y"\n---\n# Título\nTexto');
  assert.equal(s.name, 'minha-skill'); assert.equal(s.description, 'Faz X quando Y'); assert.equal(s.body, '# Título\nTexto');
  const m = parseSkill('---\nname: abc\ndescription: >\n  linha um\n  linha dois\nlicense: MIT\n---\ncorpo');
  assert.equal(m.description, 'linha um linha dois');
  assert.throws(() => parseSkill('# sem cabeçalho'), /SKILL\.md/);
  assert.throws(() => parseSkill('---\nname: nome com espaço\ndescription: x\n---\n'), /inválido/);
  assert.throws(() => parseSkill('---\nname: ok\n---\n'), /descrição/);
});
test('converte links do GitHub para o SKILL.md cru', () => {
  assert.equal(rawSkillUrl('https://github.com/anthropics/skills/tree/main/skills/pdf'), 'https://raw.githubusercontent.com/anthropics/skills/main/skills/pdf/SKILL.md');
  assert.equal(rawSkillUrl('https://github.com/a/b/blob/dev/x/SKILL.md'), 'https://raw.githubusercontent.com/a/b/dev/x/SKILL.md');
  assert.equal(rawSkillUrl('https://github.com/a/b'), 'https://raw.githubusercontent.com/a/b/HEAD/SKILL.md');
  assert.equal(rawSkillUrl('https://raw.githubusercontent.com/a/b/main/s'), 'https://raw.githubusercontent.com/a/b/main/s/SKILL.md');
  assert.throws(() => rawSkillUrl('http://exemplo.com/SKILL.md'), /https/);
  assert.throws(() => rawSkillUrl('https://github.com/a/b/issues/3'), /pasta da skill/);
});
test('skills embutidas válidas e com 3D', () => {
  assert.ok(BUILTIN.length >= 10);
  for (const s of BUILTIN) { assert.ok(parseSkill(`---\nname: ${s.name}\ndescription: ${s.description}\n---\n${s.body}`)); assert.ok(s.body.length > 300 && s.body.length < 60_000, s.name); }
  for (const n of ['modelagem-3d', 'blender-python', 'personagem-3d-animado', 'assets-para-jogos', 'prompts-3d-por-ia', 'treinar-ia', 'engenharia-de-prompt', 'frontend-design', 'mcp-builder', 'theme-factory']) assert.ok(BUILTIN.some((s) => s.name === n), n);
});
