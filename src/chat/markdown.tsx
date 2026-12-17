// Markdown seguro (gera elementos React, nunca HTML cru): títulos, listas, citações, código, negrito, itálico, links.
import React, { useState } from 'react';

function inline(s: string, key = 0): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  const re = /(`[^`\n]+`)|(\*\*[^*\n]+\*\*)|(\*[^*\n]+\*|_[^_\n]+_)|(\[[^\]\n]+\]\((https?:\/\/[^\s)]+)\))|(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g;
  let last = 0, m: RegExpExecArray | null, k = key;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const t = m[0];
    if (m[1]) out.push(<code key={k++} className="ic">{t.slice(1, -1)}</code>);
    else if (m[2]) out.push(<strong key={k++}>{inline(t.slice(2, -2), k * 100)}</strong>);
    else if (m[3]) out.push(<em key={k++}>{inline(t.slice(1, -1), k * 100)}</em>);
    else if (m[4]) out.push(<a key={k++} href={m[5]} target="_blank" rel="noreferrer noopener">{t.slice(1, t.indexOf(']'))}</a>);
    else out.push(<a key={k++} href={t} target="_blank" rel="noreferrer noopener">{t}</a>);
    last = m.index + t.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

function Code({ lang, code }: { lang: string; code: string }) {
  const [ok, setOk] = useState(false);
  return (
    <div className="codeb">
      <div className="codeh"><span>{lang || 'código'}</span><button onClick={() => navigator.clipboard.writeText(code).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); })}>{ok ? 'Copiado!' : 'Copiar'}</button></div>
      <pre><code>{code}</code></pre>
    </div>
  );
}

export function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n');
  const out: React.ReactNode[] = [];
  let i = 0, k = 0;
  while (i < lines.length) {
    const l = lines[i];
    const fence = l.match(/^```\s*([\w+-]*)/);
    if (fence) {
      const buf: string[] = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; // fecha (ou fim do texto, durante o streaming)
      out.push(<Code key={k++} lang={fence[1]} code={buf.join('\n')} />);
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) { const T = (`h${Math.min(6, h[1].length + 2)}`) as 'h3'; out.push(<T key={k++}>{inline(h[2])}</T>); i++; continue; }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      const ordered = /^\s*\d+[.)]/.test(l);
      const start = ordered ? Number(l.match(/\d+/)![0]) : 1;
      const items: string[] = [];
      // itens separados por linha em branco continuam na mesma lista (senão vira "1." em tudo)
      while (i < lines.length) {
        if (/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) { items.push(lines[i++].replace(/^\s*([-*+]|\d+[.)])\s+/, '')); continue; }
        if (!lines[i].trim() && i + 1 < lines.length && (ordered ? /^\s*\d+[.)]\s+/ : /^\s*[-*+]\s+/).test(lines[i + 1])) { i++; continue; }
        break;
      }
      out.push(ordered ? <ol key={k++} start={start > 1 ? start : undefined}>{items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ol>
        : <ul key={k++}>{items.map((it, j) => <li key={j}>{inline(it)}</li>)}</ul>);
      continue;
    }
    if (/^>\s?/.test(l)) {
      const q: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, ''));
      out.push(<blockquote key={k++}>{inline(q.join(' '))}</blockquote>);
      continue;
    }
    if (/^\s*(---|\*\*\*)\s*$/.test(l)) { out.push(<hr key={k++} />); i++; continue; }
    if (!l.trim()) { i++; continue; }
    const p: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{1,4}\s|>\s?|\s*([-*+]|\d+[.)])\s+)/.test(lines[i])) p.push(lines[i++]);
    out.push(<p key={k++}>{p.flatMap((x, j) => (j ? [<br key={'b' + j} />, ...inline(x)] : inline(x)))}</p>);
  }
  return <div className="md">{out}</div>;
}
