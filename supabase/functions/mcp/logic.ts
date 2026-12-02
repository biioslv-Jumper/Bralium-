// Conector MCP do Rafa AI: deixa o Claude (claude.ai, app ou Claude Code) usar a sua ferramenta.
// Protocolo: MCP "Streamable HTTP" sem sessão (POST com JSON-RPC, resposta em JSON).
// Segurança: chave própria (só o hash fica no banco, revogável no painel); o Claude NÃO aprova tarefas —
// tudo que ele pede aos PCs fica "aguardando confirmação" no painel.

export interface KeyRow { id: string; created_by: string | null; revoked: boolean; label: string }
export interface McpStore {
  keyByHash(hash: string): Promise<KeyRow | null>;
  touchKey(id: string): Promise<void>;
  devices(): Promise<Record<string, any>[]>;
  jobs(limit: number, status?: string): Promise<Record<string, any>[]>;
  jobById(id: string): Promise<Record<string, any> | null>;
  createJob(row: Record<string, unknown>): Promise<{ id: string }>;
  signedUrl(path: string): Promise<string>;
  rules(): Promise<Record<string, any>[]>;
  events(limit: number): Promise<Record<string, any>[]>;
  runs(limit: number): Promise<Record<string, any>[]>;
  addSuggestion(row: Record<string, unknown>): Promise<void>;
  addChange(row: Record<string, unknown>): Promise<void>;
}
export interface HttpReq { method: string; path: string; headers: Record<string, string | undefined>; body: string }
export interface HttpRes { status: number; body?: string; headers?: Record<string, string> }

const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const INFO = { name: 'rafa-ai', title: 'Rafa AI', version: '1.0.0' };
const APP_URL = 'https://rafa-studio-ai.vercel.app';

export async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
const str = (v: unknown, n = 2000) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const ago = (iso?: string | null) => { if (!iso) return 'nunca'; const s = (Date.now() - Date.parse(iso)) / 1000; return s < 90 ? 'agora' : s < 5400 ? `${Math.round(s / 60)} min atrás` : s < 129600 ? `${Math.round(s / 3600)} h atrás` : `${Math.round(s / 86400)} dias atrás`; };
const dur = (s?: number | null) => (s == null ? '—' : s < 90 ? `${Math.round(s)} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
const online = (d: Record<string, any>) => !!d.last_seen && Date.now() - Date.parse(d.last_seen) < 3 * 60000 && d.status !== 'offline';

interface Tool { name: string; title: string; description: string; inputSchema: Record<string, unknown>; annotations: Record<string, unknown>; run: (a: Record<string, unknown>, ctx: { key: KeyRow }) => Promise<string> }

export function tools(store: McpStore): Tool[] {
  const ro = { readOnlyHint: true, destructiveHint: false, openWorldHint: false };
  return [
    {
      name: 'rafa_status', title: 'Status do Rafa AI', annotations: ro,
      description: 'Visão geral: PCs (online/offline, papéis, hardware), tarefas aguardando confirmação ou rodando, treinos recentes e taxa de aprovação das respostas.',
      inputSchema: { type: 'object', properties: {} },
      run: async () => {
        const [devs, jobs, runs, evs] = await Promise.all([store.devices(), store.jobs(100), store.runs(5), store.events(50)]);
        const rated = evs.filter((e) => e.rating === 1 || e.rating === -1);
        const lines = ['PCs:', ...(devs.length ? devs.map((d) => `- ${d.name} (${d.id}): ${online(d) ? 'online' : 'offline'}, visto ${ago(d.last_seen)}; papéis: ${(d.roles || []).join(', ') || '—'}${d.specs?.cpu ? `; ${d.specs.cpu}` : ''}`) : ['- nenhum']),
          `Tarefas: ${jobs.filter((j) => j.status === 'aguardando_confirmacao').length} aguardando confirmação, ${jobs.filter((j) => j.status === 'pendente').length} na fila, ${jobs.filter((j) => j.status === 'executando').length} executando, ${jobs.filter((j) => j.status === 'feito').length} feitas (últimas 100).`,
          `Treinos recentes: ${runs.length ? runs.map((r) => `${r.model} ${r.status} (${dur(r.duration_s)})`).join('; ') : 'nenhum'}.`,
          `Aprovação das últimas ${rated.length} avaliações: ${rated.length ? Math.round((100 * rated.filter((e) => e.rating === 1).length) / rated.length) + '%' : 'sem dados'}.`];
        return lines.join('\n');
      },
    },
    {
      name: 'rafa_listar_tarefas', title: 'Listar tarefas', annotations: ro,
      description: 'Lista as tarefas dos PCs (3D, treino…), das mais novas para as mais antigas.',
      inputSchema: { type: 'object', properties: { status: { type: 'string', enum: ['aguardando_confirmacao', 'pendente', 'executando', 'feito', 'erro', 'cancelado'] }, limite: { type: 'number', minimum: 1, maximum: 50 } } },
      run: async (a) => {
        const js = await store.jobs(Math.min(50, Number(a.limite) || 15), str(a.status, 30) || undefined);
        if (!js.length) return 'Nenhuma tarefa.';
        return js.map((j) => `- ${j.id} · ${j.kind} · ${j.status}${j.status === 'executando' ? ` ${j.progress || 0}%` : ''} · ${ago(j.created_at)}${j.device_id ? ` · PC ${j.device_id}` : ''} — ${str(j.payload?.detalhes, 120)}`).join('\n');
      },
    },
    {
      name: 'rafa_ver_tarefa', title: 'Ver tarefa', annotations: ro,
      description: 'Detalhes de uma tarefa: progresso, registro e links temporários (1 h) para os arquivos gerados (.glb, .png, .mp4, .json).',
      inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
      run: async (a) => {
        const j = await store.jobById(str(a.id, 60));
        if (!j) return 'Tarefa não encontrada.';
        const files = (j.result?.files || []) as { name: string; path: string; type: string }[];
        const links = await Promise.all(files.map(async (f) => `- ${f.name}: ${await store.signedUrl(f.path).catch(() => '(link indisponível)')}`));
        return [`Tarefa ${j.id} (${j.kind}) — ${j.status}${j.progress != null ? ` · ${j.progress}%` : ''}`, `Pedido: ${str(j.payload?.detalhes, 500)}`, j.claimed_by ? `PC: ${j.claimed_by}` : '', j.log ? `Registro:\n${String(j.log).slice(-1200)}` : '', j.result?.erro ? `Erro: ${j.result.erro}` : '', j.result?.metricas ? `Métricas: ${JSON.stringify(j.result.metricas)}` : '', files.length ? `Arquivos:\n${links.join('\n')}` : ''].filter(Boolean).join('\n');
      },
    },
    {
      name: 'rafa_pedir_tarefa', title: 'Pedir tarefa aos PCs', annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      description: 'Pede algo aos PCs: gerar 3D (personagem animado, objeto ou cenário, com prévia e vídeo) ou treinar o modelo com as avaliações. A tarefa fica AGUARDANDO A CONFIRMAÇÃO da pessoa no painel — avise isso. Personagens: dragão, robô, gato, cachorro, pássaro, peixe, pessoa; objetos: casa, árvore, carro, foguete, espada, mesa, cadeira, castelo, troféu; cenários: cidade, floresta, montanhas, deserto, praia, espaço, sala; cores e animações (voar, andar, pular, nadar, acenar).',
      inputSchema: { type: 'object', properties: { tipo: { type: 'string', enum: ['3d.personagem', '3d.modelo', '3d.cenario', 'treino'] }, detalhes: { type: 'string', description: 'O pedido em português, ex.: "dragão vermelho voando"' }, pc: { type: 'string', description: 'Opcional: id ou nome do PC' }, modo: { type: 'string', enum: ['exemplos', 'lora'], description: 'Só para treino' } }, required: ['tipo', 'detalhes'] },
      run: async (a, ctx) => {
        const tipo = str(a.tipo, 20);
        if (!['3d.personagem', '3d.modelo', '3d.cenario', 'treino'].includes(tipo)) throw new Error('tipo inválido');
        const detalhes = str(a.detalhes, 500);
        if (!detalhes) throw new Error('faltou o pedido (detalhes)');
        const payload: Record<string, unknown> = { detalhes, origem: 'claude' };
        if (tipo === 'treino') payload.modo = a.modo === 'lora' ? 'lora' : 'exemplos';
        const j = await store.createJob({ kind: tipo, device_id: str(a.pc, 60) || null, payload, needs_confirmation: true, status: 'aguardando_confirmacao', created_by: `${ctx.key.created_by || '?'} (via Claude)` });
        return `Tarefa ${j.id} criada (${tipo}). Ela só roda depois que a pessoa tocar em "Permitir" no painel: ${APP_URL}/admin.html#pcs . Use rafa_ver_tarefa para acompanhar.`;
      },
    },
    {
      name: 'rafa_aprendizado', title: 'O que a IA aprendeu', annotations: ro,
      description: 'Preferências aprendidas com as avaliações (👍/👎), os motivos das reprovações recentes e números do aprendizado. Use para adaptar sugestões ao gosto da pessoa.',
      inputSchema: { type: 'object', properties: {} },
      run: async () => {
        const [rules, evs] = await Promise.all([store.rules(), store.events(300)]);
        const bad = evs.filter((e) => e.rating === -1 && (e.note || (e.tags || []).length)).slice(0, 15);
        return [`Avaliações (últimas ${evs.length}): ${evs.filter((e) => e.rating === 1).length} 👍, ${evs.filter((e) => e.rating === -1).length} 👎.`,
          'Preferências ativas:', ...(rules.length ? rules.map((r) => `- ${r.label} (${r.n || 1}x${r.explicit ? ', dita pela pessoa' : ''})`) : ['- nenhuma ainda']),
          'Reprovações recentes:', ...(bad.length ? bad.map((e) => `- [${e.app}] "${str(e.prompt, 80)}": ${[...(e.tags || []), e.note].filter(Boolean).join(', ')}`) : ['- nenhuma'])].join('\n');
      },
    },
    {
      name: 'rafa_treinos', title: 'Treinos nos PCs', annotations: ro,
      description: 'Histórico de treinos: modelo, PC, duração (quanto tempo ficou aprendendo), quantidade de exemplos e métricas (loss, aprovação).',
      inputSchema: { type: 'object', properties: { limite: { type: 'number', minimum: 1, maximum: 50 } } },
      run: async (a) => {
        const rs = await store.runs(Math.min(50, Number(a.limite) || 10));
        if (!rs.length) return 'Nenhum treino ainda.';
        const total = rs.reduce((s, r) => s + (r.duration_s || 0), 0);
        return [`Tempo total (nesta lista): ${dur(total)}`, ...rs.map((r) => `- ${r.model} · ${r.kind} · ${r.status} · ${dur(r.duration_s)} · PC ${r.device_id || '—'} · ${r.dataset_size ?? '—'} exemplos · ${Object.entries(r.metrics || {}).map(([k, v]) => `${k}=${v}`).join(' ')}${r.notes ? ` — ${r.notes}` : ''}`)].join('\n');
      },
    },
    {
      name: 'rafa_sugerir', title: 'Deixar sugestão no painel', annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description: 'Registra uma sugestão de melhoria na aba Sugestões do painel (fonte: Claude).',
      inputSchema: { type: 'object', properties: { titulo: { type: 'string' }, detalhes: { type: 'string' } }, required: ['titulo'] },
      run: async (a) => {
        const titulo = str(a.titulo, 160); if (!titulo) throw new Error('faltou o título');
        await store.addSuggestion({ source: 'claude', title: titulo, details: str(a.detalhes, 2000) || null, fingerprint: 'claude:' + (await sha256(titulo.toLowerCase())).slice(0, 16) });
        return 'Sugestão registrada no painel (aba Sugestões).';
      },
    },
    {
      name: 'rafa_registrar_mudanca', title: 'Registrar mudança', annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
      description: 'Anota uma mudança na linha do tempo do painel (app, modelo, treino, PC, deploy).',
      inputSchema: { type: 'object', properties: { titulo: { type: 'string' }, detalhes: { type: 'string' }, tipo: { type: 'string', enum: ['app', 'modelo', 'treino', 'pc', 'deploy'] } }, required: ['titulo'] },
      run: async (a, ctx) => {
        const titulo = str(a.titulo, 200); if (!titulo) throw new Error('faltou o título');
        const tipo = ['app', 'modelo', 'treino', 'pc', 'deploy'].includes(String(a.tipo)) ? String(a.tipo) : 'app';
        await store.addChange({ kind: tipo, title: titulo, details: str(a.detalhes, 2000) || null, author: `${ctx.key.created_by || '?'} (via Claude)` });
        return 'Mudança registrada no painel (aba Mudanças).';
      },
    },
    {
      name: 'rafa_link_video', title: 'Link para criar vídeo', annotations: { readOnlyHint: true, openWorldHint: false },
      description: 'Monta o link que abre o Rafa Studio e cria o vídeo animado com o AI Director a partir de uma descrição.',
      inputSchema: { type: 'object', properties: { pedido: { type: 'string' } }, required: ['pedido'] },
      run: async (a) => { const p = str(a.pedido, 1000); if (!p) throw new Error('faltou descrever o vídeo'); return `Abra para gerar o vídeo: ${APP_URL}/?director=${encodeURIComponent(p)}`; },
    },
  ];
}

type Rpc = { jsonrpc?: string; id?: string | number | null; method?: string; params?: Record<string, any> };
const err = (id: Rpc['id'], code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

async function rpc(store: McpStore, m: Rpc, key: KeyRow): Promise<unknown | null> {
  if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return err(m?.id, -32600, 'Requisição JSON-RPC inválida');
  const isNote = m.id === undefined || m.id === null;
  if (m.method.startsWith('notifications/')) return null;
  const ok = (result: unknown) => ({ jsonrpc: '2.0', id: m.id, result });
  switch (m.method) {
    case 'initialize': {
      const want = String(m.params?.protocolVersion || '');
      return ok({ protocolVersion: VERSIONS.includes(want) ? want : VERSIONS[0], capabilities: { tools: { listChanged: false } }, serverInfo: INFO,
        instructions: 'Ferramentas do Rafa AI (PCs da pessoa, 3D, treino, aprendizado, painel). Tarefas para os PCs sempre esperam a confirmação da pessoa no painel; avise isso. Responda em português do Brasil.' });
    }
    case 'ping': return ok({});
    case 'tools/list': return ok({ tools: tools(store).map(({ run: _r, ...t }) => t) });
    case 'resources/list': return ok({ resources: [] });
    case 'resources/templates/list': return ok({ resourceTemplates: [] });
    case 'prompts/list': return ok({ prompts: [] });
    case 'tools/call': {
      const t = tools(store).find((x) => x.name === m.params?.name);
      if (!t) return err(m.id, -32602, `Ferramenta desconhecida: ${m.params?.name}`);
      try { return ok({ content: [{ type: 'text', text: await t.run(m.params?.arguments || {}, { key }) }], isError: false }); }
      catch (e) { return ok({ content: [{ type: 'text', text: `Erro: ${(e as Error).message}` }], isError: true }); }
    }
    default: return isNote ? null : err(m.id, -32601, `Método não suportado: ${m.method}`);
  }
}

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type, mcp-protocol-version, mcp-session-id, accept', 'access-control-allow-methods': 'POST, GET, DELETE, OPTIONS', 'access-control-expose-headers': 'mcp-session-id' };

/** Porta HTTP do conector (usada pela Edge Function e pelos testes). */
export async function httpHandler(store: McpStore, req: HttpReq): Promise<HttpRes> {
  const json = (status: number, obj: unknown): HttpRes => ({ status, body: JSON.stringify(obj), headers: { ...CORS, 'content-type': 'application/json' } });
  if (req.method === 'OPTIONS') return { status: 204, headers: CORS };
  const fromPath = req.path.match(/\/k\/(rk_[a-f0-9]{40,80})(?:\/|$)/)?.[1];
  const fromHeader = (req.headers.authorization || '').match(/^Bearer\s+(rk_[a-f0-9]{40,80})$/)?.[1];
  const raw = fromPath || fromHeader;
  if (!raw) return json(401, err(null, -32001, 'Falta a chave do conector. Gere uma no painel (aba Claude) e use a URL completa.'));
  const key = await store.keyByHash(await sha256(raw));
  if (!key || key.revoked) return json(401, err(null, -32001, 'Chave do conector inválida ou revogada. Gere outra no painel.'));
  if (req.method === 'GET') return { status: 405, headers: { ...CORS, allow: 'POST' } }; // sem fluxo SSE: tudo responde direto no POST
  if (req.method === 'DELETE') return { status: 405, headers: CORS };
  if (req.method !== 'POST') return { status: 405, headers: CORS };
  let msg: Rpc | Rpc[];
  try { msg = JSON.parse(req.body || ''); } catch { return json(400, err(null, -32700, 'JSON inválido')); }
  store.touchKey(key.id).catch(() => {});
  if (Array.isArray(msg)) {
    const out = (await Promise.all(msg.map((m) => rpc(store, m, key)))).filter((x) => x !== null);
    return out.length ? json(200, out) : { status: 202, headers: CORS };
  }
  const r = await rpc(store, msg, key);
  return r === null ? { status: 202, headers: CORS } : json(200, r);
}
