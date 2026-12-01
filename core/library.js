'use strict';
// Biblioteca global (entre projetos): personagens e templates, com as imagens/áudios que eles usam.
// ~/RafaStudio/Biblioteca/<tipo>/<id>/{item.json, arquivos…}
const fs = require('fs');
const path = require('path');
const { dirs } = require('./paths');

const KINDS = ['characters', 'templates'];

function libDir(kind) {
  if (!KINDS.includes(kind)) throw new Error('Tipo de biblioteca inválido');
  const d = path.join(dirs().base, 'Biblioteca', kind);
  fs.mkdirSync(d, { recursive: true });
  return d;
}

function safeId(id) { return String(id).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64); }

function list(kind) {
  const d = libDir(kind);
  return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => {
    try {
      const j = JSON.parse(fs.readFileSync(path.join(d, e.name, 'item.json'), 'utf8'));
      return { id: e.name, name: j.name, description: j.description || '', savedAt: j.savedAt, preview: j.preview || null, fields: j.fields || [] };
    } catch (_) { return null; }
  }).filter(Boolean).sort((a, b) => String(b.savedAt).localeCompare(String(a.savedAt)));
}

/** Salva um item com os arquivos de assets que ele referencia (copiados da pasta do projeto). */
function save(kind, { item, assets, assetsDir, isAllowed }) {
  if (!isAllowed(assetsDir)) throw new Error('Pasta de assets não autorizada.');
  const id = safeId(item.id);
  const d = path.join(libDir(kind), id);
  fs.mkdirSync(d, { recursive: true });
  for (const a of assets || []) {
    const src = path.join(assetsDir, path.basename(a.file));
    if (fs.existsSync(src)) fs.copyFileSync(src, path.join(d, path.basename(a.file)));
  }
  fs.writeFileSync(path.join(d, 'item.json'), JSON.stringify({ ...item, assets, savedAt: new Date().toISOString() }, null, 2));
  return { id };
}

/** Copia um item da biblioteca para a pasta de assets do projeto atual. */
function load(kind, { id, assetsDir, isAllowed }) {
  if (!isAllowed(assetsDir)) throw new Error('Pasta de assets não autorizada.');
  const d = path.join(libDir(kind), safeId(id));
  const j = JSON.parse(fs.readFileSync(path.join(d, 'item.json'), 'utf8'));
  for (const a of j.assets || []) {
    const src = path.join(d, path.basename(a.file));
    const dst = path.join(assetsDir, path.basename(a.file));
    if (fs.existsSync(src) && !fs.existsSync(dst)) fs.copyFileSync(src, dst);
  }
  return j;
}

function remove(kind, id) {
  const d = path.join(libDir(kind), safeId(id));
  if (fs.existsSync(d)) fs.rmSync(d, { recursive: true, force: true });
  return { ok: true };
}

module.exports = { list, save, load, remove };
