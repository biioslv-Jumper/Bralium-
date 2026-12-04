// Skills (formato aberto "Agent Skills": SKILL.md com name/description + instruções).
// O cérebro vê só a lista curta; quando o pedido combina, chama "usar_skill" e recebe as instruções completas.
// Skills que vêm com o Rafa ficam no app; as instaladas do GitHub ficam neste aparelho.
import BUILTIN_RAW from './skills.generated.json';

export interface Skill { name: string; description: string; body: string; source: 'rafa' | string; enabled: boolean }
const KEY = 'rafa-skills';
const MAX = 60_000;

/** Lê um SKILL.md (frontmatter YAML simples). */
export function parseSkill(md: string): { name: string; description: string; body: string } {
  const text = md.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error('não é um SKILL.md (falta o cabeçalho --- name/description ---)');
  const field = (k: string) => {
    const r = m[1].match(new RegExp(`^${k}:\\s*(.*)$`, 'm'));
    if (!r) return '';
    let v = r[1].trim();
    if (v === '|' || v === '>' || v === '>-' || v === '|-') { // valor em várias linhas
      const after = m[1].slice(m[1].indexOf(r[0]) + r[0].length).split('\n').slice(1);
      const lines: string[] = []; for (const l of after) { if (/^\s+\S/.test(l)) lines.push(l.trim()); else if (l.trim()) break; }
      v = lines.join(' ');
    }
    return v.replace(/^["']|["']$/g, '').trim();
  };
  const name = field('name').toLowerCase();
  const description = field('description');
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(name)) throw new Error('nome da skill inválido (use letras minúsculas, números e hífen)');
  if (!description) throw new Error('a skill não tem descrição');
  return { name, description: description.slice(0, 1024), body: m[2].trim().slice(0, MAX) };
}

/** Link do GitHub (página, pasta ou arquivo) → endereço do SKILL.md cru. */
export function rawSkillUrl(u: string): string {
  const url = new URL(u.trim());
  if (url.protocol !== 'https:' && !/^(localhost|127\.0\.0\.1)$/.test(url.hostname)) throw new Error('use um link https');
  if (url.hostname === 'raw.githubusercontent.com') return url.pathname.endsWith('.md') ? url.toString() : url.toString().replace(/\/?$/, '/SKILL.md');
  if (url.hostname === 'github.com') {
    // github.com/dono/repo/(blob|tree)/ramo/caminho
    const p = url.pathname.split('/').filter(Boolean);
    if (p.length < 2) throw new Error('link do GitHub incompleto');
    const [owner, repo, kind, branch, ...rest] = p;
    if (!kind) return `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/SKILL.md`;
    if (kind !== 'blob' && kind !== 'tree') throw new Error('abra a pasta da skill ou o arquivo SKILL.md no GitHub e copie esse link');
    const path = rest.join('/');
    return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path.endsWith('.md') ? path : (path ? path + '/' : '') + 'SKILL.md'}`;
  }
  return /\.md$/i.test(url.pathname) ? url.toString() : url.toString().replace(/\/?$/, '/SKILL.md'); // outro site: arquivo .md direto ou pasta
}

const builtin = (): Skill[] => (BUILTIN_RAW as { name: string; description: string; body: string }[]).map((s) => ({ ...s, source: 'rafa', enabled: true }));

interface Saved { installed: Skill[]; off: string[] }
function load(): Saved { try { const j = JSON.parse(localStorage.getItem(KEY) || '{}'); return { installed: Array.isArray(j.installed) ? j.installed : [], off: Array.isArray(j.off) ? j.off : [] }; } catch { return { installed: [], off: [] }; } }
function save(s: Saved) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* armazenamento cheio/bloqueado */ } }

export function allSkills(): Skill[] {
  const s = load();
  const mine = s.installed.map((x) => ({ ...x, enabled: !s.off.includes(x.name) }));
  const names = new Set(mine.map((x) => x.name));
  return [...builtin().filter((b) => !names.has(b.name)).map((b) => ({ ...b, enabled: !s.off.includes(b.name) })), ...mine];
}
export const enabledSkills = () => allSkills().filter((s) => s.enabled);
export function setEnabled(name: string, on: boolean) { const s = load(); s.off = s.off.filter((n) => n !== name); if (!on) s.off.push(name); save(s); }
export function removeSkill(name: string) { const s = load(); s.installed = s.installed.filter((x) => x.name !== name); s.off = s.off.filter((n) => n !== name); save(s); }

export async function installFromUrl(link: string): Promise<Skill> {
  const raw = rawSkillUrl(link);
  const r = await fetch(raw, { redirect: 'follow' });
  if (!r.ok) throw new Error(r.status === 404 ? 'não achei o SKILL.md nesse link (abra a pasta da skill no GitHub e copie o link dela)' : `erro ${r.status} ao baixar`);
  const text = await r.text();
  if (text.length > MAX * 2) throw new Error('skill grande demais');
  const p = parseSkill(text);
  const sk: Skill = { ...p, source: raw, enabled: true };
  const s = load();
  s.installed = [...s.installed.filter((x) => x.name !== sk.name), sk];
  s.off = s.off.filter((n) => n !== sk.name);
  save(s);
  return sk;
}

/** Texto que vai no system: lista curta das skills ligadas. */
export function skillsPrompt(): string {
  const on = enabledSkills();
  if (!on.length) return '';
  return `\n\nSkills disponíveis (instruções especializadas). Quando o pedido combinar com uma delas, chame a ferramenta usar_skill com o nome ANTES de responder e siga as instruções que ela devolver:\n${on.map((s) => `- ${s.name}: ${s.description}`).join('\n')}`;
}

export function getSkill(name: string): Skill | null {
  const n = String(name || '').trim().toLowerCase();
  return enabledSkills().find((s) => s.name === n) || null;
}
