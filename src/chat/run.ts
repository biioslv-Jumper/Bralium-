// Transforma um bloco de código da resposta em um programa que roda no chat (iframe isolado, /runner.html).
export type Runnable = { kind: 'html' | 'js'; title: string };

export function runnable(lang: string, code: string): Runnable | null {
  const l = lang.toLowerCase();
  const c = code.trim();
  if (!c) return null;
  if (l === 'html' || l === 'htm' || l === 'xhtml' || (!l && /^<!doctype html|^<html[\s>]/i.test(c))) return { kind: 'html', title: (c.match(/<title>([^<]{1,80})<\/title>/i) || [])[1] || 'programa' };
  if ((l === 'js' || l === 'javascript') && !/\brequire\s*\(|\bprocess\.|\bimport\s.*from\s*['"](?:node:)?(?:fs|path|http|child_process)['"]|\bmodule\.exports/.test(c)) return { kind: 'js', title: 'script' };
  return null;
}

const esc = (s: string) => s.replace(/<\/script/gi, '<\\/script');

/** Página HTML completa para rodar. JS solto ganha um console visível. */
export function toPage(r: Runnable, code: string): string {
  if (r.kind === 'html') return /<html[\s>]|<!doctype/i.test(code) ? code : `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head><body>${code}</body></html>`;
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><style>body{margin:0;background:#0b0f1a;color:#e6e9f2;font:14px/1.5 ui-monospace,monospace}#o{padding:12px;white-space:pre-wrap}.e{color:#ff8a8a}</style></head><body><div id="o"></div><script>
(function(){var o=document.getElementById('o');function w(c,a){var d=document.createElement('div');if(c)d.className=c;d.textContent=Array.prototype.map.call(a,function(x){try{return typeof x==='string'?x:JSON.stringify(x,null,2)}catch(e){return String(x)}}).join(' ');o.appendChild(d)}
console.log=function(){w('',arguments)};console.info=console.log;console.warn=function(){w('e',arguments)};console.error=function(){w('e',arguments)};
addEventListener('error',function(e){w('e',['Erro: '+e.message+(e.lineno?' (linha '+e.lineno+')':'')])});})();
<\/script><script>
${esc(code)}
<\/script></body></html>`;
}

export function downloadName(r: Runnable): string {
  const base = r.title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'programa';
  return `${base}.html`;
}
