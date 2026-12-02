// Ferramentas que o cérebro pode usar: o mesmo assistente faz vídeo, reunião e tarefas nos PCs.
// Tudo que mexe fora do app (PCs) vira tarefa que ESPERA a sua confirmação no painel.
import type { Cloud } from '../cloud/cloud';
import { createRoom, DEFAULT_SETTINGS } from '../meet/api';
import type { ToolDef } from './llm';

const str = (v: unknown, max = 2000) => String(v ?? '').trim().slice(0, max);

export function makeTools(cloud: () => Cloud | null): ToolDef[] {
  const need = () => {
    const c = cloud();
    if (!c?.signedIn) throw new Error('É preciso entrar na conta (botão "Entrar") para usar esta ferramenta.');
    return c;
  };
  return [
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
      name: 'criar_reuniao',
      description: 'Cria uma sala de reunião de vídeo no Rafa Meet e devolve o link de convite.',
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
      description: 'Pede para um dos PCs fazer algo (renderizar vídeo, gerar modelo/cena/personagem 3D no Blender, rodar um treino, organizar arquivos). A tarefa só é executada depois que a pessoa confirmar no painel.',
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
Você roda num PC da casa do usuário. Quando não souber algo, diga que não sabe; não invente fatos.
Ferramentas disponíveis:
- criar_video: para qualquer pedido de vídeo/animação/short (gera no Rafa Studio).
- criar_reuniao: para criar reunião de vídeo (Rafa Meet).
- tarefa_no_pc: para pedir algo aos PCs (render, 3D no Blender, treino, arquivos). SEMPRE avise que a tarefa espera confirmação no painel.
Use ferramentas só quando a pessoa pedir uma ação. Para conversa e perguntas, responda normalmente.
Formate com Markdown quando ajudar (listas, **negrito**, blocos de código com a linguagem).`;
