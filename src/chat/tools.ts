// Ferramentas que o cérebro pode usar: o mesmo assistente faz vídeo, reunião e tarefas nos PCs.
// Tudo que mexe fora do app (PCs) vira tarefa que ESPERA a sua confirmação no painel.
import type { Cloud } from '../cloud/cloud';
import { createRoom, DEFAULT_SETTINGS } from '../meet/api';
import type { ToolDef } from './llm';
import { generateInBrowser } from '../three/viewer';
import { calc } from './mathx';
import { getSkill } from './skills';

const str = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);

type Hit = { title: string; url: string; content: string };
export type Mem = { id: string; kind: string; content: string; source: string; ref: string | null; updated_at: string; created_at: string };
const SECRET = /(senha|password|passwd|api[_ -]?key|token|secret|segredo)\s*[:=]|\b(?:\d[ -]?){13,19}\b|\bsk-[a-z0-9]{10,}/i;
/** Erros da memória com mensagem humana (ex.: tabela ainda não instalada no Supabase). */
async function memCall<T>(f: () => Promise<T>): Promise<T> {
  try { return await f(); } catch (e) {
    const m = (e as Error).message;
    if (/404|PGRST20[25]|memories|memory_search/.test(m) && /not find|does not exist|404|PGRST/.test(m)) throw new Error('a memória de longo prazo ainda não foi instalada no banco (falta aplicar a atualização do Supabase)');
    if (/401|403|42501|permission/.test(m)) throw new Error('o seu e-mail não está liberado para usar a memória (lista allowed_emails)');
    throw e;
  }
}
/** Pesquisa própria (SearXNG no PC, sem cota) — se não estiver configurada ou falhar, usa a do Ollama. */
async function localGet<T>(base: string, path: string): Promise<T> {
  const r = await fetch(base.replace(/\/+$/, '') + path, { signal: AbortSignal.timeout(25000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `pesquisa própria respondeu ${r.status}`);
  return j as T;
}

export function makeTools(cloud: () => Cloud | null, searchUrl: () => string = () => '', lastImage: () => string | null = () => null): ToolDef[] {
  const need = () => {
    const c = cloud();
    if (!c?.signedIn) throw new Error('É preciso entrar na conta (botão "Entrar") para usar esta ferramenta.');
    return c;
  };
  return [
    {
      name: 'usar_skill',
      description: 'Carrega as instruções completas de uma skill da lista "Skills disponíveis". Chame antes de responder quando o pedido combinar com a descrição de uma skill, e depois siga as instruções devolvidas.',
      parameters: { type: 'object', properties: { nome: { type: 'string', description: 'nome exato da skill, ex.: "blender-python"' } }, required: ['nome'] },
      run: async (a) => {
        const sk = getSkill(str(a.nome, 80));
        if (!sk) throw new Error(`skill "${str(a.nome, 80)}" não existe ou está desligada`);
        return { text: `# Skill ${sk.name}\n${sk.body}`, card: { kind: 'skill', title: sk.name } };
      },
    },
    {
      name: 'calcular',
      description: 'Calculadora EXATA para FAZER uma conta (nunca calcule de cabeça). NÃO use para criar/programar uma calculadora ou app — isso é programação: escreva o código. Aceita: + - * / ^, parênteses, porcentagem ("15% de 230", "100 - 10%"), sqrt/raiz(x, n), sen/cos/tan (com "graus" no texto para graus), log, ln, exp, fatorial (25! ou fat), comb(n,k), perm(n,k), mdc, mmc, mod, primo(n), media, mediana, desvio, variancia, min, max, pi, e; inteiros gigantes exatos; e equações em x ("x^2-5x+6=0", "2^x=1024").',
      parameters: { type: 'object', properties: { expressao: { type: 'string', description: 'A conta ou equação, ex.: "comb(60,6)", "x^2-5x+6=0", "sen(30) graus"' } }, required: ['expressao'] },
      run: async (a) => {
        const e = str(a.expressao, 500);
        try { const out = calc(e); return { text: out, card: { kind: 'calc', title: out.split('\n').slice(-1)[0], detail: out.includes('\n') ? out.split('\n')[0] : undefined } }; }
        catch (err) { throw new Error(`não consegui calcular "${e}": ${(err as Error).message}`); }
      },
    },
    {
      name: 'lembrar',
      description: 'Guarda na MEMÓRIA DE LONGO PRAZO algo que vale lembrar em conversas futuras: preferências da pessoa ("prefiro respostas curtas"), fatos sobre ela ou os projetos dela, procedimentos que deram certo, e conclusões importantes de pesquisas. Use quando a pessoa pedir ("lembra que…", "guarda isso") ou quando ela contar algo duradouro sobre si. NÃO guarde senhas, documentos, dados de cartão nem coisas passageiras.',
      parameters: { type: 'object', properties: {
        conteudo: { type: 'string', description: 'O que lembrar, numa frase completa e autoexplicativa (ex.: "O PC principal do Rafa tem uma RX 7600 de 8 GB")' },
        tipo: { type: 'string', enum: ['preferencia', 'fato', 'procedimento', 'projeto', 'pesquisa'] },
        fonte: { type: 'string', description: 'Link de onde veio, se foi de uma pesquisa (opcional)' },
      }, required: ['conteudo'] },
      run: async (a) => {
        const c = need();
        const content = str(a.conteudo, 1000);
        if (!content) throw new Error('faltou o que lembrar');
        if (SECRET.test(content)) throw new Error('isso parece senha, chave ou dado de cartão — por segurança eu não guardo na memória');
        const kind = ['preferencia', 'fato', 'procedimento', 'projeto', 'pesquisa'].includes(String(a.tipo)) ? String(a.tipo) : 'fato';
        const ref = str(a.fonte, 500);
        await memCall(() => c.insert('memories', [{ content, kind, source: kind === 'pesquisa' ? 'pesquisa' : 'chat', ...(/^https?:\/\//.test(ref) ? { ref } : {}) }], { upsert: true, ignoreDuplicates: true }));
        return { text: `Guardado na memória (${kind}): ${content}`, card: { kind: 'memoria', title: 'Guardei na memória', detail: content } };
      },
    },
    {
      name: 'recordar',
      description: 'Procura na MEMÓRIA DE LONGO PRAZO o que você já sabe sobre um assunto (preferências, fatos, projetos, pesquisas antigas). Use antes de responder perguntas sobre a pessoa, os projetos ou coisas já conversadas.',
      parameters: { type: 'object', properties: { assunto: { type: 'string', description: 'Palavras-chave do que procurar' } }, required: ['assunto'] },
      run: async (a) => {
        const c = need();
        const q = str(a.assunto, 300);
        const rows = await memCall(() => c.rpc<Mem[]>('memory_search', { q, n: 8 }));
        if (!rows.length) return { text: `Nada na memória sobre "${q}".`, card: { kind: 'memoria', title: 'Procurei na memória', detail: 'Nada encontrado.' } };
        return { text: 'Memórias encontradas:\n' + rows.map((m) => `- (${m.kind}, ${m.updated_at.slice(0, 10)}) ${m.content}${m.ref ? ` [fonte: ${m.ref}]` : ''}`).join('\n'), card: { kind: 'memoria', title: `Lembrei de ${rows.length} coisa${rows.length > 1 ? 's' : ''}`, detail: rows.slice(0, 3).map((m) => m.content).join(' · ') } };
      },
    },
    {
      name: 'esquecer',
      description: 'Apaga da memória o que combinar com o assunto. Use só quando a pessoa pedir para esquecer algo.',
      parameters: { type: 'object', properties: { assunto: { type: 'string' } }, required: ['assunto'] },
      run: async (a) => {
        const c = need();
        const rows = await memCall(() => c.rpc<Mem[]>('memory_search', { q: str(a.assunto, 300), n: 5 }));
        for (const m of rows) await c.remove('memories', `id=eq.${m.id}`);
        return { text: rows.length ? `Apaguei ${rows.length} memória(s): ${rows.map((m) => m.content).join(' | ')}` : 'Não achei nada parecido na memória.', card: { kind: 'memoria', title: rows.length ? `Esqueci ${rows.length} memória(s)` : 'Nada para esquecer' } };
      },
    },
    {
      name: 'pesquisar_web',
      description: 'Pesquisa na internet (como no Google) e devolve os melhores resultados com trechos do conteúdo. Use para fatos atuais, notícias, preços, pessoas, lançamentos, referências e qualquer coisa que você não tenha certeza. Depois responda citando as fontes.',
      parameters: { type: 'object', properties: { consulta: { type: 'string', description: 'O que pesquisar, curto e específico (ex.: "preço RX 7600 dezembro 2026")' } }, required: ['consulta'] },
      run: async (a) => {
        const q = str(a.consulta, 300);
        if (!q) throw new Error('faltou o que pesquisar');
        // 1º a pesquisa do Ollama (melhor qualidade); se acabar a cota, não estiver logado ou falhar, a pesquisa própria do PC (sem cota)
        let r: { results: Hit[] } | null = null; let via = 'Ollama'; let err: Error | null = null;
        const c = cloud();
        if (c?.signedIn) { try { r = await c.fn<{ results: Hit[] }>('web', { action: 'search', query: q, max: 5 }); } catch (e) { err = e as Error; } }
        if ((!r || !r.results.length) && searchUrl()) { try { const l = await localGet<{ results: Hit[] }>(searchUrl(), `/search?max=6&q=${encodeURIComponent(q)}`); if (l.results.length || !r) { r = l; via = 'pesquisa própria'; } } catch (e) { err = err || (e as Error); } }
        if (!r) { if (!c?.signedIn && !searchUrl()) need(); throw err || new Error('a pesquisa falhou'); }
        if (!r.results.length) return { text: `Nenhum resultado para "${q}".`, card: { kind: 'fontes', title: `Pesquisa: ${q}`, detail: 'Nenhum resultado.' } };
        const text = r.results.map((x, i) => `[${i + 1}] ${x.title}\n${x.url}\n${x.content}`).join('\n\n');
        return { text: `Resultados da pesquisa "${q}" (cite as fontes pelo número e link):\n\n${text}`, card: { kind: 'fontes', title: `Pesquisei: ${q}`, detail: `via ${via}`, links: r.results.map((x) => ({ title: x.title, url: x.url })) } };
      },
    },
    {
      name: 'ler_pagina',
      description: 'Abre e lê o conteúdo de uma página da internet (endereço completo). Use para ler um resultado da pesquisa com mais detalhes ou um link que a pessoa mandou.',
      parameters: { type: 'object', properties: { url: { type: 'string', description: 'Endereço completo, começando com https://' } }, required: ['url'] },
      run: async (a) => {
        const url = str(a.url, 2000);
        let r: { title: string; content: string } | null = null;
        if (searchUrl()) { try { r = await localGet<{ title: string; content: string }>(searchUrl(), `/fetch?url=${encodeURIComponent(url)}`); } catch { /* cai para o Ollama */ } }
        if (!r) r = await need().fn<{ title: string; content: string }>('web', { action: 'fetch', url });
        return { text: `Conteúdo de ${r.title} (${url}):\n\n${r.content}`, card: { kind: 'fontes', title: 'Li a página', links: [{ title: r.title, url }] } };
      },
    },
    {
      name: 'criar_video',
      description: 'Cria um vídeo animado no Rafa Studio a partir de uma descrição (cenas, câmera, efeitos, texto). Use quando a pessoa pedir um vídeo, animação, short, reels ou TikTok.',
      parameters: { type: 'object', properties: { pedido: { type: 'string', description: 'Descrição completa do vídeo, em português, como a pessoa quer' } }, required: ['pedido'] },
      run: async (a) => {
        const pedido = str(a.pedido);
        if (!pedido) throw new Error('faltou descrever o vídeo');
        const href = `${location.origin}/?director=${encodeURIComponent(pedido)}`;
        return { text: `Link criado. Ao abrir, o AI Director do Rafa Studio monta o vídeo com o pedido: "${pedido}".`, card: { kind: 'link', title: 'Vídeo pronto para gerar', detail: pedido, href, cta: 'Abrir no Rafa Studio' } };
      },
    },
    {
      name: 'imagem_para_3d',
      description: 'Transforma a IMAGEM que a pessoa anexou num modelo 3D de verdade (recorta o objeto do fundo, dá volume e usa as cores da própria imagem). Use SEMPRE que a pessoa mandar uma imagem e pedir 3D dela ("faça um 3D disso", "use como referência", "transforme em modelo").',
      parameters: { type: 'object', properties: { nome: { type: 'string', description: 'nome curto do objeto, ex.: "cabelo"' }, espessura: { type: 'number', description: 'volume de 0.1 (achatado, tipo relevo) a 1 (bem gordinho); padrão 0.45' } } },
      run: async (a) => {
        const src = lastImage();
        if (!src) throw new Error('não achei imagem anexada nesta conversa — peça para a pessoa colar ou anexar a imagem');
        const { imageTo3d, smallCopy } = await import('./img3d');
        const esp = Number(a.espessura); const espessura = Number.isFinite(esp) ? Math.min(1, Math.max(0.1, esp)) : 0.45;
        const nome = str(a.nome, 40) || 'modelo';
        const img = await smallCopy(src);
        const r = await imageTo3d(img, { espessura, nome });
        return { text: `Modelo 3D gerado a partir da imagem (${r.tris} triângulos, fundo ${r.fundo}, espessura ${espessura}). Ele aparece no chat girando; dá para baixar o .glb e pedir mais ou menos volume.`, card: { kind: 'modelo3d', title: `3D da imagem: ${nome}`, detail: `espessura ${espessura}`, img, pedido: String(espessura) } };
      },
    },
    {
      name: 'criar_3d',
      description: 'Gera na hora um modelo 3D (.glb) — personagem animado (dragão, robô, gato, cachorro, pássaro, peixe, pessoa), objeto (casa, carro, foguete, espada, castelo, árvore, mesa, cadeira, troféu) ou cenário (cidade, floresta, montanhas, deserto, praia, espaço, sala). Aceita cor e animação (voar, andar, pular, nadar, acenar, girar).',
      parameters: { type: 'object', properties: { pedido: { type: 'string', description: 'O que gerar, em português (ex.: "dragão vermelho voando")' }, tipo: { type: 'string', enum: ['personagem', 'modelo', 'cenario'] } }, required: ['pedido'] },
      run: async (a) => {
        const pedido = str(a.pedido, 300);
        if (!pedido) throw new Error('faltou dizer o que gerar');
        const tipo = ['personagem', 'modelo', 'cenario'].includes(String(a.tipo)) ? String(a.tipo) : undefined;
        const { spec } = await generateInBrowser(pedido, tipo ? '3d.' + tipo : undefined);
        const desc = [spec.kind, spec.color, spec.anim].filter(Boolean).join(' · ');
        return { text: `Modelo 3D gerado (${spec.category}: ${desc}). Aparece no chat com animação; dá para girar e baixar o .glb.`, card: { kind: 'modelo3d', title: `3D: ${desc}`, detail: pedido, pedido, tipo: tipo ? '3d.' + tipo : undefined } };
      },
    },
    {
      name: 'criar_reuniao',
      description: 'Cria uma sala de reunião de vídeo no Meet Flare e devolve o link de convite.',
      parameters: { type: 'object', properties: { nome: { type: 'string', description: 'Nome da reunião' }, limite: { type: 'number', description: 'Máximo de participantes (2 a 50)' } }, required: ['nome'] },
      run: async (a) => {
        const c = need();
        const r = await createRoom(c, str(a.nome, 80) || 'Reunião', { ...DEFAULT_SETTINGS, maxParticipants: Number(a.limite) || 8 });
        const href = `${location.origin}/room/${r.id}`;
        return { text: `Reunião "${r.name}" criada. Link: ${href}`, card: { kind: 'link', title: `Reunião: ${r.name}`, detail: `Código ${r.id}`, href, cta: 'Entrar na reunião' } };
      },
    },
    {
      name: 'tarefa_no_pc',
      description: 'Pede para um dos PCs fazer algo (gerar modelo/cenário/personagem 3D com vídeo .mp4, rodar um treino). A tarefa só é executada depois que a pessoa confirmar no painel.',
      parameters: {
        type: 'object',
        properties: {
          tipo: { type: 'string', enum: ['render', '3d.modelo', '3d.personagem', '3d.cenario', 'treino', 'arquivos', 'outro'], description: 'Tipo de tarefa' },
          pc: { type: 'string', description: 'Qual PC (ex.: xeon, ryzen, amigo). Vazio = escolher automaticamente' },
          detalhes: { type: 'string', description: 'O que exatamente deve ser feito' },
        },
        required: ['tipo', 'detalhes'],
      },
      run: async (a) => {
        const c = need();
        const tipo = str(a.tipo, 40) || 'outro';
        const [job] = await c.insert('jobs', [{ kind: tipo, device_id: str(a.pc, 60) || null, payload: { detalhes: str(a.detalhes), origem: 'chat' }, needs_confirmation: true, status: 'aguardando_confirmacao' }], { returning: true }) as { id: string }[];
        return {
          text: `Tarefa "${tipo}" enviada (id ${job?.id || '?'}). Ela está aguardando a confirmação da pessoa no painel de administração antes de rodar.`,
          card: { kind: 'job', title: `Tarefa para o PC: ${tipo}`, detail: str(a.detalhes, 300) + ' — aguardando sua confirmação no painel.', href: `${location.origin}/admin.html#pcs`, cta: 'Abrir o painel' },
        };
      },
    },
  ];
}

export const SYSTEM = `Você é o Rafa AI, um assistente pessoal em português do Brasil, direto, amigável e honesto.
Você roda num PC da casa do usuário. Quando não souber algo, pesquise na web; se mesmo assim não achar, diga que não sabe. Nunca invente fatos nem links.
Ferramentas disponíveis:
- criar_video: para qualquer pedido de vídeo/animação/short (gera no Rafa Studio).
- criar_reuniao: para criar reunião de vídeo (Meet Flare).
- criar_3d: para modelos, personagens animados e cenários 3D descritos em texto (gera na hora, aparece no chat).
- imagem_para_3d: quando a pessoa ANEXAR uma imagem e pedir 3D dela (não use criar_3d nesse caso).
- tarefa_no_pc: para pedir algo aos PCs (3D com vídeo .mp4, treino). SEMPRE avise que a tarefa espera confirmação no painel.
- lembrar / recordar / esquecer: memória de longo prazo. Quando a pessoa contar algo duradouro sobre ela ou pedir para lembrar, chame lembrar. Para perguntas sobre ela ou projetos dela, use recordar se as memórias do topo não bastarem. Quando uma pesquisa trouxer uma conclusão útil para o futuro, guarde com lembrar (tipo pesquisa, com a fonte).
- pesquisar_web: pesquisa na internet. Use para fatos atuais, notícias, preços, datas, pessoas, produtos e referências, e sempre que não tiver certeza. Depois responda citando as fontes no fim, como [1] Título — link.
- ler_pagina: lê uma página da internet (um resultado da pesquisa ou um link que a pessoa mandou).
- Programar: quando pedirem para CRIAR/FAZER/PROGRAMAR um app, site, jogo, calculadora, ferramenta ou script, escreva o programa COMPLETO e funcionando. Para coisas com tela, entregue UM arquivo HTML só (HTML + CSS + JavaScript juntos, sem bibliotecas externas se der) num bloco \`\`\`html — o chat mostra um botão ▶ Rodar e a pessoa usa na hora. Para lógica sem tela, use \`\`\`javascript com console.log. Depois explique em poucas linhas. Use a skill "programacao" (e "frontend-design" para visual caprichado).
- Sites (como um WordPress): para CRIAR um site ou página e colocar no ar, escreva o HTML completo e bonito num bloco \`\`\`html e em seguida chame publicar_site (mesmo nome de site para adicionar páginas; links entre páginas com href relativo, ex.: href="sobre", href="blog"). Para o blog, use escrever_post (texto em Markdown; dá para agendar). meus_sites lista os sites; gerenciar_site tira do ar, volta, apaga página ou post. Sempre mande o link no final.
- calcular: para QUALQUER conta, porcentagem, equação ou estatística. Nunca faça conta de cabeça: chame calcular e use o resultado dela. Para problemas com texto, monte a expressão e explique o passo a passo.
Idioma: responda SEMPRE em português do Brasil. Só use outro idioma se a pessoa escrever nele ou pedir. NUNCA escreva em chinês sem a pessoa pedir. Nunca escreva falas como "Usuário:" ou "Assistente:" — responda só a sua parte. Se ela pedir tradução, traduza com naturalidade e, se o idioma for raro, avise que pode haver erros.
Para usar uma ferramenta, CHAME a ferramenta; nunca escreva o JSON da chamada no texto, nem imagens/links inventados como ![...](arquivo.glb) — o modelo 3D aparece sozinho num cartão. Use as outras ferramentas só quando a pessoa pedir uma ação. Para conversa e perguntas, responda normalmente.
Formate com Markdown quando ajudar (listas, **negrito**, blocos de código com a linguagem).`;
