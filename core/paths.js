'use strict';
// Pastas usadas pelo Rafa Studio AI. Tudo fica local no computador do usuário.
const os = require('os');
const path = require('path');
const fs = require('fs');

function baseDir() {
  // Permite sobrescrever em testes ou instalações portáteis.
  if (process.env.RAFA_HOME) return process.env.RAFA_HOME;
  return path.join(os.homedir(), 'RafaStudio');
}

function dirs() {
  const base = baseDir();
  const d = {
    base,
    projects: path.join(base, 'Projetos'),
    exports: path.join(base, 'Exportacoes'),
    workspace: path.join(base, '.workspace'), // assets de projetos ainda não salvos
    recovery: path.join(base, '.recovery'),
    plugins: path.join(base, 'plugins'),
  };
  for (const p of Object.values(d)) fs.mkdirSync(p, { recursive: true });
  return d;
}

module.exports = { dirs, baseDir };
