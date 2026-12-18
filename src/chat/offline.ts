// Modo sem cérebro: quando nenhum PC com o Ollama está ligado, o chat ainda entende comandos diretos
// e usa as ferramentas (vídeo, reunião, 3D, tarefa no PC). Só não conversa livremente.
import { looksLikeMath } from './mathx';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export interface OfflineRoute { tool: string; args: Record<string, unknown> }

export function routeOffline(text: string, hasImage = false): OfflineRoute | null {
  const t = norm(text);
  const has = (re: RegExp) => re.test(t);
  const is3d = has(/\b(3d|3 d|modelo|modelos|personagem|cenario|boneco|objeto|glb|tridimensional|escultura|miniatura|low ?poly|roblox|blender)\b/);
  // imagem anexada + 3D: transforma a própria imagem em modelo (não precisa de cérebro)
  if (hasImage && (is3d || has(/\b(referencia|transforma|converte|vira|virar)\b/))) return { tool: 'imagem_para_3d', args: { nome: (text.match(/(?:de|do|da|dess[ea]|dest[ea])\s+([\wÀ-ÿ]{3,20})/i)?.[1] || 'modelo').toLowerCase() } };
  if (!is3d && looksLikeMath(text)) return { tool: 'calcular', args: { expressao: text } };
  const question = /^\s*(o que|oque|como|por ?que|porque|qual|quais|quando|onde|da pra|consegue|sera)\b/.test(t) && /\?\s*$/.test(text);
  const want = has(/\b(cri[ae]|cria|crie|faz|faca|fazer|gera|gere|gerar|monta|monte|quero|queria|preciso|abre|abra|marca|marque|me (da|de|faz|manda)|manda|desenha|desenhe|modela|modele|desenvolv\w*|constro\w*|construa|produz\w*|elabor\w*|transforma|converte|bota|coloca|mostra|mostre|pode|poderia|tenta|tente)/) || t.split(/\s+/).length <= 6;
  if (!want && !(is3d && !question)) return null;
  if (has(/\b(reuniao|reunioes|chamada|call|meet|videochamada|sala de video)\b/)) {
    const m = text.match(/(?:reuni[aã]o|chamada|call|sala)\s+(?:de|do|da|sobre|para|chamada|com)?\s*["“]?([^"”\n]{2,60})/i);
    return { tool: 'criar_reuniao', args: { nome: (m?.[1] || 'Reunião').trim().replace(/[.!?]+$/, '') } };
  }
  if (is3d && !question) {
    const tipo = has(/\b(cenario|paisagem|cidade|floresta|praia|deserto|montanha|espaco)\b/) ? 'cenario' : has(/\b(personagem|boneco|dragao|robo|gato|cachorro|passaro|peixe|pessoa)\b/) ? 'personagem' : 'modelo';
    if (has(/\b(no pc|nos pcs|no computador|no ryzen|no xeon|renderiza|video do|em video|mp4)\b/)) {
      const pc = (t.match(/\b(ryzen|xeon|i3|amigo)\b/) || [])[1] || '';
      return { tool: 'tarefa_no_pc', args: { tipo: '3d.' + tipo, detalhes: text, pc } };
    }
    return { tool: 'criar_3d', args: { pedido: text, tipo } };
  }
  if (has(/\b(video|animacao|animado|short|shorts|reels|tiktok|clipe)\b/)) return { tool: 'criar_video', args: { pedido: text } };
  return null;
}

export const OFFLINE_HELP = `**Modo sem cérebro** — nenhum PC com a IA está ligado agora, então não consigo conversar livremente. Mas ainda consigo fazer na hora:

- **Vídeo:** "faz um vídeo de um foguete subindo com fumaça"
- **3D:** "cria um dragão vermelho voando em 3D", "gera um cenário de cidade à noite", "modelo 3D de um castelo"
- **3D no PC** (com vídeo .mp4): "gera um gato andando em 3D no PC"
- **Reunião:** "cria uma reunião chamada Projeto"
- **Contas exatas:** "quanto é 15% de 230", "25!", "resolver x^2-5x+6=0", "mdc(12, 18)", "sen(30 graus)"

Para conversar de verdade, ligue o Ollama num PC e toque em **Conectar cérebro** lá em cima.`;
