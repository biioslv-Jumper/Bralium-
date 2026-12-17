// Anexos do chat: imagens (vistas por um modelo de visão), PDF, Word, Excel, PowerPoint, textos/códigos e modelos 3D.
// Tudo é lido AQUI no navegador — o arquivo não sai do seu aparelho; só o texto extraído vai para o cérebro.

export type AttKind = 'imagem' | 'pdf' | 'documento' | 'planilha' | 'apresentacao' | 'texto' | '3d' | 'outro';
export interface Att {
  id: string; name: string; kind: AttKind; size: number;
  thumb?: string;          // miniatura pequena (fica salva na conversa)
  text?: string;           // conteúdo extraído (ou a descrição da imagem)
  truncated?: boolean;
  error?: string;
  image?: string;          // imagem para o modelo de visão (não é salva)
  glb?: Uint8Array;        // modelo 3D (não é salvo)
}

export const MAX_TEXT = 12000;       // por arquivo (o cérebro do PC tem memória de conversa limitada)
export const MAX_FILE = 25 * 1024 * 1024;
export const ACCEPT = 'image/*,.pdf,.docx,.xlsx,.pptx,.txt,.md,.csv,.tsv,.json,.xml,.html,.htm,.js,.ts,.tsx,.jsx,.py,.lua,.luau,.java,.c,.cpp,.cs,.go,.rs,.php,.rb,.sh,.bat,.ps1,.sql,.yml,.yaml,.ini,.log,.srt,.glb,.gltf,.obj';
const TEXT_EXT = /\.(txt|md|csv|tsv|json|xml|html?|js|ts|tsx|jsx|py|lua|luau|java|c|cpp|h|cs|go|rs|php|rb|sh|bat|ps1|sql|ya?ml|ini|log|srt|gltf|obj)$/i;

const uid = () => Math.random().toString(36).slice(2, 10);
const cap = (s: string) => { const t = s.replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); return t.length > MAX_TEXT ? { text: t.slice(0, MAX_TEXT), truncated: true } : { text: t, truncated: false }; };
export const kindOf = (f: { name: string; type?: string }): AttKind =>
  /^image\//.test(f.type || '') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name) ? 'imagem'
    : /\.pdf$/i.test(f.name) ? 'pdf' : /\.docx$/i.test(f.name) ? 'documento' : /\.xlsx$/i.test(f.name) ? 'planilha'
    : /\.pptx$/i.test(f.name) ? 'apresentacao' : /\.(glb)$/i.test(f.name) ? '3d' : TEXT_EXT.test(f.name) || /^text\//.test(f.type || '') ? 'texto' : 'outro';

// ---------- imagens ----------
async function loadImg(file: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode(); return img; } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
function scaled(img: HTMLImageElement, max: number, q = 0.85) {
  const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}

// ---------- ZIP (docx/xlsx/pptx são zips) — leitor mínimo com o descompactador do próprio navegador ----------
export async function unzip(buf: ArrayBuffer, want: (name: string) => boolean): Promise<Map<string, string>> {
  const u8 = new Uint8Array(buf), dv = new DataView(buf), out = new Map<string, string>();
  let eocd = -1;
  for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('arquivo compactado inválido');
  const count = dv.getUint16(eocd + 10, true); let p = dv.getUint32(eocd + 16, true);
  const dec = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= u8.length; n++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), local = dv.getUint32(p + 42, true);
    const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + elen + clen;
    if (!want(name)) continue;
    const start = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const data = u8.subarray(start, start + csize);
    if (method === 0) out.set(name, dec.decode(data));
    else if (method === 8) out.set(name, await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
  }
  return out;
}
const xmlText = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');

export async function readDocx(buf: ArrayBuffer) {
  const f = await unzip(buf, (n) => n === 'word/document.xml');
  const xml = f.get('word/document.xml'); if (!xml) throw new Error('não achei o texto do Word');
  return xml.split(/<\/w:p>/).map((p) => xmlText((p.match(/<w:t[^>]*>[^<]*<\/w:t>|<w:tab\/>/g) || []).map((t) => (t === '<w:tab/>' ? '\t' : t.replace(/<[^>]+>/g, ''))).join(''))).join('\n');
}
export async function readXlsx(buf: ArrayBuffer) {
  const f = await unzip(buf, (n) => n === 'xl/sharedStrings.xml' || n === 'xl/workbook.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  const shared = (f.get('xl/sharedStrings.xml')?.split(/<\/si>/) || []).map((si) => xmlText((si.match(/<t[^>]*>[^<]*<\/t>/g) || []).map((t) => t.replace(/<[^>]+>/g, '')).join('')));
  const names = [...(f.get('xl/workbook.xml') || '').matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => xmlText(m[1]));
  const sheets = [...f.keys()].filter((k) => k.includes('worksheets')).sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  return sheets.map((k, i) => {
    const rows = (f.get(k)!.match(/<row[^>]*>[\s\S]*?<\/row>/g) || []).map((row) => (row.match(/<c [^>]*?(?:\/>|>[\s\S]*?<\/c>)/g) || []).map((c) => {
      const v = (c.match(/<v>([\s\S]*?)<\/v>/) || c.match(/<t[^>]*>([\s\S]*?)<\/t>/) || [])[1] ?? '';
      return /t="s"/.test(c) ? shared[Number(v)] ?? '' : xmlText(v);
    }).join('\t'));
    return `## Planilha: ${names[i] || 'Planilha ' + (i + 1)}\n${rows.join('\n')}`;
  }).join('\n\n');
}
export async function readPptx(buf: ArrayBuffer) {
  const f = await unzip(buf, (n) => /^ppt\/slides\/slide\d+\.xml$/.test(n));
  return [...f.keys()].sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]))
    .map((k, i) => `## Slide ${i + 1}\n` + f.get(k)!.split(/<\/a:p>/).map((p) => xmlText((p.match(/<a:t>[^<]*<\/a:t>/g) || []).map((t) => t.replace(/<[^>]+>/g, '')).join(''))).filter(Boolean).join('\n')).join('\n\n');
}

// ---------- PDF (pdf.js, baixado só quando precisa) ----------
const PDFJS = '4.10.38';
type PdfJs = { getDocument(o: { data: Uint8Array }): { promise: Promise<{ numPages: number; getPage(n: number): Promise<{ getTextContent(): Promise<{ items: { str?: string; hasEOL?: boolean }[] }> }> }> }; GlobalWorkerOptions: { workerSrc: string } };
let pdfjs: Promise<PdfJs> | null = null;
function loadPdfJs(): Promise<PdfJs> {
  const imp = (u: string) => import(/* @vite-ignore */ u) as Promise<PdfJs>;
  return (pdfjs ||= (async () => {
    for (const base of ['/vendor/pdfjs/', `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS}/build/`]) {
      try { const m = await imp(base + 'pdf.min.mjs'); m.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.mjs'; return m; } catch { /* tenta o próximo */ }
    }
    pdfjs = null;
    throw new Error('não consegui carregar o leitor de PDF');
  })());
}
export async function readPdf(buf: ArrayBuffer) {
  const lib = await loadPdfJs();
  const doc = await lib.getDocument({ data: new Uint8Array(buf) }).promise;
  const pages: string[] = []; let total = 0;
  for (let i = 1; i <= doc.numPages && total < MAX_TEXT + 2000; i++) {
    const c = await (await doc.getPage(i)).getTextContent();
    const t = c.items.map((it) => (it.str || '') + (it.hasEOL ? '\n' : ' ')).join('').trim();
    pages.push(`## Página ${i}\n${t}`); total += t.length;
  }
  if (!pages.join('').replace(/## Página \d+/g, '').trim()) throw new Error('o PDF não tem texto (parece digitalizado/imagem). Mande as páginas como imagem.');
  return pages.join('\n\n') + (doc.numPages > pages.length ? `\n\n(…mais ${doc.numPages - pages.length} páginas não lidas)` : '');
}

/** Lê um arquivo e devolve o anexo pronto (texto extraído, miniatura…). Nunca lança: erros vão em att.error. */
export async function readAttachment(file: File): Promise<Att> {
  const kind = kindOf(file);
  const a: Att = { id: uid(), name: file.name || 'arquivo', kind, size: file.size };
  try {
    if (file.size > MAX_FILE) throw new Error('arquivo grande demais (máximo 25 MB)');
    if (kind === 'imagem') { const img = await loadImg(file); a.thumb = scaled(img, 160, 0.7); a.image = scaled(img, 1280); return a; }
    if (kind === '3d') { a.glb = new Uint8Array(await file.arrayBuffer()); return a; }
    const buf = kind === 'texto' ? null : await file.arrayBuffer();
    const raw = kind === 'texto' ? await file.text() : kind === 'pdf' ? await readPdf(buf!) : kind === 'documento' ? await readDocx(buf!) : kind === 'planilha' ? await readXlsx(buf!) : kind === 'apresentacao' ? await readPptx(buf!) : '';
    if (kind === 'outro') throw new Error('tipo de arquivo que eu ainda não leio');
    Object.assign(a, cap(raw));
    if (!a.text) throw new Error('não achei texto nesse arquivo');
  } catch (e) { a.error = (e as Error).message; }
  return a;
}

/** Texto que vai para o cérebro junto da mensagem. */
export function attContext(atts: Att[] = []) {
  return atts.filter((a) => !a.error && (a.text || a.kind === '3d')).map((a) => {
    const head = `[Anexo: ${a.name}${a.kind === 'imagem' ? ' — descrição da imagem feita pelo modelo de visão' : ''}${a.truncated ? ' — cortado, só o começo' : ''}]`;
    return `${head}\n${a.kind === '3d' ? a.text || 'Modelo 3D .glb (aparece no chat para girar).' : a.text}`;
  }).join('\n\n');
}

const visionPrompt = (question: string) => `Descreva esta imagem em português do Brasil, com detalhes úteis (objetos, pessoas, cores, estilo, ambiente). Transcreva TODO texto visível. Se for print de tela, diga o que está na tela.${question ? ` A pessoa perguntou: "${question.slice(0, 400)}" — foque no que ajuda a responder.` : ''}`;

/** Visão na NUVEM (função "visao" do Supabase): não precisa do modelo de visão no PC. */
export async function describeImageCloud(fnUrl: string, token: string, anonKey: string, image: string, question: string, signal?: AbortSignal): Promise<string> {
  const r = await fetch(fnUrl, { method: 'POST', signal, headers: { 'content-type': 'application/json', apikey: anonKey, authorization: `Bearer ${token}` }, body: JSON.stringify({ imageBase64: image, prompt: visionPrompt(question) }) });
  const j = await r.json().catch(() => ({} as { error?: string }));
  if (!r.ok) throw new Error(`visão na nuvem: ${j.error || `erro ${r.status}`}`);
  const t = String(j.description || '').trim();
  if (!t) throw new Error('visão na nuvem: resposta vazia');
  return t.slice(0, 4000);
}

/** Pede ao modelo de visão do PC (ex.: gemma3:4b, qwen2.5vl:7b) para descrever a imagem em português. */
export async function describeImage(brain: { url: string; key?: string }, model: string, image: string, question: string, signal?: AbortSignal): Promise<string> {
  const r = await fetch(brain.url.replace(/\/+$/, '').replace(/\/v1$/, '') + '/v1/chat/completions', {
    method: 'POST', signal, headers: { 'content-type': 'application/json', ...(brain.key ? { authorization: `Bearer ${brain.key}` } : {}) },
    body: JSON.stringify({ model, stream: false, temperature: 0.2, messages: [{ role: 'user', content: [
      { type: 'text', text: visionPrompt(question) },
      { type: 'image_url', image_url: { url: image } },
    ] }] }),
  });
  if (r.status === 404) throw new Error(`o modelo de visão "${model}" não está instalado no PC. Rode no PC: ollama pull ${model}`);
  if (!r.ok) throw new Error(`o modelo de visão respondeu ${r.status}: ${(await r.text().catch(() => '')).slice(0, 160)}`);
  const j = await r.json();
  const t = String(j.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  if (!t) throw new Error('o modelo de visão não respondeu nada');
  return t.slice(0, 4000);
}
