// Compila a interface (React + TypeScript) para dist/ usando esbuild.
import { build } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
await import('./gen-skills.mjs'); // skills/ → src/chat/skills.generated.json

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
// --target=browser → versão que roda 100% no navegador (celular / Vercel), em dist-web/.
const target = process.argv.includes('--target=browser') ? 'browser' : 'app';
const out = join(root, target === 'browser' ? 'dist-web' : 'dist');
mkdirSync(out, { recursive: true });

const t0 = Date.now();
await build({
  entryPoints: [join(root, 'src/main.tsx')],
  bundle: true,
  outfile: join(out, 'app.js'),
  format: 'iife',
  jsx: 'automatic',
  minify: process.argv.includes('--minify') || target === 'browser',
  sourcemap: target !== 'browser',
  target: target === 'browser' ? ['chrome110', 'safari16'] : ['chrome120'],
  define: { 'process.env.NODE_ENV': '"production"', __RAFA_TARGET__: JSON.stringify(target), __SUPABASE_URL__: JSON.stringify(process.env.RAFA_SUPABASE_URL || ''), __SUPABASE_KEY__: JSON.stringify(process.env.RAFA_SUPABASE_KEY || '') },
  loader: { '.json': 'json' },
  logLevel: 'warning',
});
copyFileSync(join(root, 'src/styles.css'), join(out, 'styles.css'));
// Painel de administração (página separada: admin.html)
await build({
  entryPoints: [join(root, 'src/admin/main.tsx')], bundle: true, outfile: join(out, 'admin.js'), format: 'iife', jsx: 'automatic',
  minify: true, target: ['chrome110', 'safari16'], logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"', __SUPABASE_URL__: JSON.stringify(process.env.RAFA_SUPABASE_URL || ''), __SUPABASE_KEY__: JSON.stringify(process.env.RAFA_SUPABASE_KEY || '') },
});
copyFileSync(join(root, 'src/admin/admin.html'), join(out, 'admin.html'));
// Meet Flare (reuniões de vídeo): meet.html + /room/:id
await build({
  entryPoints: [join(root, 'src/meet/main.tsx')], bundle: true, outfile: join(out, 'meet.js'), format: 'iife', jsx: 'automatic',
  minify: true, target: ['chrome110', 'safari16', 'firefox115'], logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"', __SUPABASE_URL__: JSON.stringify(process.env.RAFA_SUPABASE_URL || ''), __SUPABASE_KEY__: JSON.stringify(process.env.RAFA_SUPABASE_KEY || '') },
});
copyFileSync(join(root, 'src/meet/meet.html'), join(out, 'meet.html'));
copyFileSync(join(root, 'src/meet/meet.webmanifest'), join(out, 'meet.webmanifest'));
for (const f of readdirSync(join(root, 'src/meet/assets'))) copyFileSync(join(root, 'src/meet/assets', f), join(out, f));
// LiveKit (cliente de mídia do Meet Flare): copiado do node_modules; sem ele o Meet usa a cópia fixa do jsDelivr
mkdirSync(join(out, 'vendor'), { recursive: true });
const lkUmd = join(root, 'node_modules/livekit-client/dist/livekit-client.umd.js');
if (existsSync(lkUmd)) copyFileSync(lkUmd, join(out, 'vendor/livekit-client.umd.js'));
// pdf.js (leitura de PDF anexado no chat): copiado do node_modules; sem ele o chat usa a mesma versão do jsDelivr
const pdfDir = join(root, 'node_modules/pdfjs-dist/build');
if (existsSync(join(pdfDir, 'pdf.min.mjs'))) { mkdirSync(join(out, 'vendor/pdfjs'), { recursive: true }); for (const f of ['pdf.min.mjs', 'pdf.worker.min.mjs']) copyFileSync(join(pdfDir, f), join(out, 'vendor/pdfjs', f)); }
// Rafa AI (chat): chat.html
await build({
  entryPoints: [join(root, 'src/chat/main.tsx')], bundle: true, outfile: join(out, 'chat.js'), format: 'iife', jsx: 'automatic',
  minify: true, target: ['chrome110', 'safari16', 'firefox115'], logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"', __SUPABASE_URL__: JSON.stringify(process.env.RAFA_SUPABASE_URL || ''), __SUPABASE_KEY__: JSON.stringify(process.env.RAFA_SUPABASE_KEY || '') },
});
copyFileSync(join(root, 'src/chat/chat.html'), join(out, 'chat.html'));
// Sites publicados pela IA: /s/<nome>/...
await build({
  entryPoints: [join(root, 'src/site/main.ts')], bundle: true, outfile: join(out, 'site.js'), format: 'iife',
  minify: true, target: ['chrome110', 'safari16', 'firefox115'], logLevel: 'warning',
  define: { __SUPABASE_URL__: JSON.stringify(process.env.RAFA_SUPABASE_URL || ''), __SUPABASE_KEY__: JSON.stringify(process.env.RAFA_SUPABASE_KEY || '') },
});
copyFileSync(join(root, 'src/site/site.html'), join(out, 'site.html'));

copyFileSync(join(root, 'src/chat/chat.css'), join(out, 'chat.css'));
copyFileSync(join(root, 'src/meet/meet.css'), join(out, 'meet.css'));
if (!readdirSync(out).includes('icon.svg')) copyFileSync(join(root, 'web-static/icon.svg'), join(out, 'icon.svg'));
copyFileSync(join(root, 'src/admin/admin.css'), join(out, 'admin.css'));
copyFileSync(join(root, 'scripts/oracle-setup.sh'), join(out, 'oracle-setup.sh'));
// Agente dos PCs num arquivo só (baixado pelo painel), já com o endereço da nuvem (chave publicável — nunca a de serviço)
await build({
  entryPoints: [join(root, 'pc-agent/agent.js')], bundle: true, outfile: join(out, 'rafa-agent.js'), platform: 'node', format: 'cjs', target: 'node18', logLevel: 'warning', loader: { '.py': 'text' },
  define: { __RAFA_URL__: JSON.stringify(process.env.RAFA_SUPABASE_URL || ''), __RAFA_KEY__: JSON.stringify(process.env.RAFA_SUPABASE_KEY || '') },
});
if (target === 'browser') {
  // CSP do navegador: sem rafa://, com blob: (mídia local) e https: (APIs de IA escolhidas pelo usuário).
  const html = readFileSync(join(root, 'src/index.html'), 'utf8')
    .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src 'self' blob: data: https:; media-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self' blob: data: https:; worker-src 'self'; manifest-src 'self'" />`)
    .replace('<meta name="viewport" content="width=device-width, initial-scale=1" />', `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content" />
  <meta name="theme-color" content="#0d0d12" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
  <meta name="apple-mobile-web-app-title" content="Rafa Studio" />
  <meta name="description" content="Crie vídeos animados para TikTok, Shorts e Reels direto no celular." />
  <link rel="manifest" href="manifest.webmanifest" />
  <link rel="apple-touch-icon" href="icon-192.png" />`)
    .replace('<link rel="icon" href="data:," />', '<link rel="icon" href="icon.svg" type="image/svg+xml" />')
;
  writeFileSync(join(out, 'index.html'), html);
  for (const f of readdirSync(join(root, 'web-static'))) copyFileSync(join(root, 'web-static', f), join(out, f));
  // versão do cache do service worker = hash do bundle (atualiza o app instalado a cada deploy)
  const sw = readFileSync(join(out, 'sw.js'), 'utf8').replace('__BUILD__', String(Date.now()));
  writeFileSync(join(out, 'sw.js'), sw);
} else {
  copyFileSync(join(root, 'src/index.html'), join(out, 'index.html'));
}
console.log(`Interface compilada em ${target === 'browser' ? 'dist-web' : 'dist'}/ (${Date.now() - t0} ms)`);
