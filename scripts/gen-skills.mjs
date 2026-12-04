// Junta as skills da pasta skills/ (SKILL.md) num JSON que vai dentro do chat.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'skills');
const out = [];
for (const d of readdirSync(dir).sort()) {
  const f = join(dir, d, 'SKILL.md');
  if (!existsSync(f)) continue;
  const m = readFileSync(f, 'utf8').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error(`${f}: sem cabeçalho`);
  const get = (k) => (m[1].match(new RegExp(`^${k}:\\s*(.*)$`, 'm')) || [])[1]?.trim();
  const name = get('name'), description = get('description');
  if (!name || !description || name !== d) throw new Error(`${f}: name/description inválidos (name deve ser "${d}")`);
  out.push({ name, description, body: m[2].trim() });
}
writeFileSync(join(root, 'src/chat/skills.generated.json'), JSON.stringify(out, null, 1) + '\n');
console.log(`${out.length} skills embutidas no chat`);
