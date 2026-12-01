// Compila a interface (React + TypeScript) para dist/ usando esbuild.
import { build } from 'esbuild';
import { copyFileSync, mkdirSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'dist');
mkdirSync(out, { recursive: true });

const t0 = Date.now();
await build({
  entryPoints: [join(root, 'src/main.tsx')],
  bundle: true,
  outfile: join(out, 'app.js'),
  format: 'iife',
  target: ['chrome120'],
  jsx: 'automatic',
  minify: process.argv.includes('--minify'),
  sourcemap: true,
  define: { 'process.env.NODE_ENV': '"production"' },
  logLevel: 'warning',
});
copyFileSync(join(root, 'src/index.html'), join(out, 'index.html'));
copyFileSync(join(root, 'src/styles.css'), join(out, 'styles.css'));
console.log(`Interface compilada em dist/ (${Date.now() - t0} ms)`);
