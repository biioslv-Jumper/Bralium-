// Conversa com o "cérebro" (Ollama no PC, ou qualquer servidor compatível com a API da OpenAI):
// resposta em streaming (SSE) e chamadas de ferramentas (function calling) com laço automático.
export interface ChatMsg { role: 'system' | 'user' | 'assistant' | 'tool'; content: string; tool_calls?: ToolCall[]; tool_call_id?: string; name?: string }
export interface ToolCall { id: string; type: 'function'; function: { name: string; arguments: string } }
export interface ToolDef { name: string; description: string; parameters: Record<string, unknown>; run: (args: Record<string, unknown>) => Promise<{ text: string; card?: ToolCard }> }
export interface ToolCard { kind: 'link' | 'job' | 'erro' | 'modelo3d' | 'calc' | 'skill' | 'fontes' | 'memoria'; title: string; links?: { title: string; url: string }[]; detail?: string; href?: string; cta?: string; pedido?: string; tipo?: string; img?: string }
export interface Brain { url: string; model: string; key?: string; apikey?: string }
const auth = (b: Brain): Record<string, string> => ({ ...(b.key ? { authorization: `Bearer ${b.key}` } : {}), ...(b.apikey ? { apikey: b.apikey } : {}) });

const base = (u: string) => u.replace(/\/+$/, '').replace(/\/v1$/, '');

export async function testBrain(b: Brain): Promise<{ ok: boolean; models: string[]; error?: string }> {
  try {
    const r = await fetch(base(b.url) + '/v1/models', { headers: auth(b) });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    return { ok: true, models: (j.data || []).map((m: { id: string }) => m.id) };
  } catch (e) {
    return { ok: false, models: [], error: explain(e) };
  }
}

/** O que o modelo treinado aprendeu (parte "### Aprendido…" do system do Modelfile, via /api/show do Ollama). */
export async function learnedOf(b: Brain): Promise<string> {
  try {
    const r = await fetch(base(b.url) + '/api/show', { method: 'POST', headers: { 'content-type': 'application/json', ...auth(b) }, body: JSON.stringify({ model: b.model }) });
    if (!r.ok) return '';
    const sys = String((await r.json()).system || '');
    const i = sys.indexOf('### Aprendido com as suas avaliações');
    return i < 0 ? '' : sys.slice(i, i + 3000).trim();
  } catch { return ''; }
}

export function explain(e: unknown): string {
  const m = (e as Error)?.message || String(e);
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) {
    return location.protocol === 'https:' && /^http:/.test(m) ? 'O endereço do cérebro precisa ser HTTPS.' : 'Não consegui falar com o cérebro. O PC está ligado, com o Ollama aberto e o Tailscale ativo?';
  }
  if (/404/.test(m)) return 'O modelo não existe no PC. Confira o nome (ex.: qwen2.5:7b) ou rode "ollama pull" no PC.';
  return m;
}

/** Envia a conversa; vai chamando as ferramentas que o modelo pedir e devolve tudo por eventos. */
export async function converse(b: Brain, history: ChatMsg[], tools: ToolDef[], on: {
  token: (t: string) => void;
  think?: (t: string) => void;
  fixText?: (clean: string) => void;
  toolStart: (name: string, args: Record<string, unknown>) => void;
  toolEnd: (name: string, out: { text: string; card?: ToolCard }) => void;
}, signal: AbortSignal): Promise<ChatMsg[]> {
  const msgs = [...history];
  const added: ChatMsg[] = [];
  for (let round = 0; round < 6; round++) {
    const r = await fetch(base(b.url) + '/v1/chat/completions', {
      method: 'POST', signal,
      headers: { 'content-type': 'application/json', ...auth(b) },
      body: JSON.stringify({
        model: b.model, stream: true, messages: msgs, temperature: 0.6,
        ...(tools.length ? { tools: tools.map((t) => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } })) } : {}),
      }),
    });
    if (!r.ok || !r.body) throw new Error(`HTTP ${r.status}: ${(await r.text().catch(() => '')).slice(0, 200)}`);
    let text = '';
    let inThink = false;
    const calls: ToolCall[] = [];
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (data === '[DONE]') continue;
        let j; try { j = JSON.parse(data); } catch { continue; }
        const d = j.choices?.[0]?.delta || {};
        const th = d.reasoning || d.reasoning_content;
        if (th) on.think?.(th);
        if (d.content) {
          // modelos que pensam dentro do texto (<think>…</think>): separa o raciocínio da resposta
          let c: string = d.content;
          if (inThink || c.includes('<think>')) {
            c = c.replace('<think>', () => { inThink = true; return ''; });
            const end = c.indexOf('</think>');
            if (end >= 0) { on.think?.(c.slice(0, end)); inThink = false; c = c.slice(end + 8).replace(/^\s+/, ''); }
            else { on.think?.(c); c = ''; }
          }
          if (c) { text += c; on.token(c); }
        }
        for (const tc of d.tool_calls || []) {
          const k = tc.index ?? calls.length;
          const c = calls[k] || (calls[k] = { id: tc.id || `call_${round}_${k}`, type: 'function', function: { name: '', arguments: '' } });
          if (tc.id) c.id = tc.id;
          if (tc.function?.name) c.function.name += tc.function.name;
          if (tc.function?.arguments) c.function.arguments += typeof tc.function.arguments === 'string' ? tc.function.arguments : JSON.stringify(tc.function.arguments);
        }
      }
    }
    // alguns modelos (qwen3, hermes) às vezes escrevem a chamada da ferramenta no TEXTO em vez de chamá-la: recupera e executa
    if (!calls.length && tools.length) {
      const rec = textToolCalls(text, tools.map((t) => t.name));
      if (rec.calls.length) { text = rec.text; rec.calls.forEach((c, k) => calls.push({ id: `call_txt_${round}_${k}`, type: 'function', function: { name: c.name, arguments: JSON.stringify(c.arguments) } })); on.fixText?.(rec.text); }
    }
    // defeito do Qwen: o marcador interno <tool_call> às vezes sai escrito como "Ronaldo" numa linha sozinha
    if (/^[ \t]*Ronaldo[ \t]*$/m.test(text)) { text = text.replace(/^[ \t]*Ronaldo[ \t]*$\n?/gm, '').replace(/\n{3,}/g, '\n\n').trim(); on.fixText?.(text); }
    // 3D "fingido" (link .glb inventado no texto): troca pelo modelo 3D de verdade
    if (!calls.length && tools.some((t) => t.name === 'criar_3d')) {
      const f = fakeModel3d(text);
      if (f) {
        text = f.text; on.fixText?.(f.text);
        const jaGerou = added.some((m) => m.tool_calls?.some((c) => c.function.name === 'criar_3d'));
        if (!jaGerou) calls.push({ id: `call_3d_${round}`, type: 'function', function: { name: 'criar_3d', arguments: JSON.stringify({ pedido: f.pedido }) } });
      }
    }
    const assistant: ChatMsg = { role: 'assistant', content: text, ...(calls.length ? { tool_calls: calls } : {}) };
    msgs.push(assistant); added.push(assistant);
    if (!calls.length) return added;
    for (const c of calls) {
      const tool = tools.find((t) => t.name === c.function.name);
      let args: Record<string, unknown> = {};
      try { args = c.function.arguments ? JSON.parse(c.function.arguments) : {}; } catch { /* argumentos inválidos */ }
      on.toolStart(c.function.name, args);
      let out: { text: string; card?: ToolCard };
      try { out = tool ? await tool.run(args) : { text: `Ferramenta desconhecida: ${c.function.name}` }; }
      catch (e) { out = { text: 'Erro: ' + (e as Error).message, card: { kind: 'erro', title: 'A ferramenta falhou', detail: (e as Error).message } }; }
      on.toolEnd(c.function.name, out);
      const tm: ChatMsg = { role: 'tool', tool_call_id: c.id, name: c.function.name, content: out.text };
      msgs.push(tm); added.push(tm);
    }
  }
  return added;
}

/** Acha chamadas de ferramenta escritas como texto: <tool_call>{...}</tool_call> ou {"name": "...", "arguments": {...}}. */
/** O modelo às vezes "finge" que gerou um 3D escrevendo ![...](arquivo.glb). Tira o link falso e devolve o pedido para chamar criar_3d de verdade. */
export function fakeModel3d(text: string): { text: string; pedido: string } | null {
  const re = /!?\[([^\]]*)\]\(\s*<?([^)\s>]+\.(?:glb|gltf|obj|fbx|stl))>?\s*\)/gi;
  const hits = [...text.matchAll(re)];
  if (!hits.length) return null;
  const [, alt, file] = hits[0];
  const pedido = (alt.trim() || file.split('/').pop()!.replace(/\.\w+$/, '').replace(/[_-]+/g, ' '))
    .replace(/^\s*(?:o\s+)?modelo\s*3d\s*(?:d[aeo]s?\s+)?/i, '').replace(/\b3d\b/gi, '').replace(/\s+/g, ' ').trim();
  const clean = text.replace(re, '').replace(/\n{3,}/g, '\n\n').trim();
  return { text: clean, pedido: pedido || '3D' };
}

export function textToolCalls(text: string, names: string[]): { text: string; calls: { name: string; arguments: Record<string, unknown> }[] } {
  const calls: { name: string; arguments: Record<string, unknown> }[] = [];
  let out = text;
  for (let guard = 0; guard < 5; guard++) {
    const m = out.match(/\{\s*"name"\s*:\s*"([\w-]+)"/);
    if (!m || m.index === undefined || !names.includes(m[1])) break;
    // fecha as chaves para achar o fim do JSON
    let depth = 0, end = -1, inStr = false, esc = false;
    for (let i = m.index; i < out.length; i++) {
      const ch = out[i];
      if (inStr) { if (esc) esc = false; else if (ch === '\\') esc = true; else if (ch === '"') inStr = false; continue; }
      if (ch === '"') inStr = true; else if (ch === '{') depth++; else if (ch === '}' && --depth === 0) { end = i + 1; break; }
    }
    if (end < 0) break;
    try {
      const j = JSON.parse(out.slice(m.index, end));
      const args = typeof j.arguments === 'string' ? JSON.parse(j.arguments) : j.arguments || j.parameters || {};
      calls.push({ name: j.name, arguments: args });
      out = out.slice(0, m.index) + out.slice(end);
    } catch { break; }
  }
  if (calls.length) out = out.replace(/<\/?tool_call>/g, '').replace(/\n{3,}/g, '\n\n').trim();
  return { text: out, calls };
}
