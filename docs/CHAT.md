# Rafa AI — chat (estilo ChatGPT) com o cérebro no seu PC

Endereço: **https://rafa-studio-ai.vercel.app/chat**

## Como funciona
- O **cérebro** é um modelo aberto rodando no **Ollama** do PC (ex.: `qwen2.5:7b`), acessado pelo **Tailscale** em HTTPS.
  O chat fala com a API compatível com a OpenAI do Ollama (`/v1/chat/completions`), com **streaming**.
- **Ferramentas** (o modelo decide quando usar):
  | Ferramenta | O que faz |
  |---|---|
  | `criar_video` | gera um link que abre o Rafa Studio e roda o AI Director com o pedido |
  | `criar_reuniao` | cria uma sala no Meet Flare e devolve o link de convite |
  | `tarefa_no_pc` | cria uma tarefa (render, 3D, treino, arquivos) que **espera sua confirmação no painel** |
- **Aprendizado:** 👍/👎 (com motivo) em cada resposta vai para o painel (Aprendizado) e para os dados de treino (JSONL).
- Conversas ficam **no aparelho** (privacidade). Login (mesmo e-mail do painel) só é preciso para reunião, tarefas e avaliações.

## Conectar o PC
1. Siga `docs/PCS.md` (Ollama + `OLLAMA_ORIGINS=*` + `tailscale serve --bg 11434`).
2. No chat, toque no botão do cérebro (topo) → Endereço `https://pc-amigo.SEU-TAILNET.ts.net` → Modelo `qwen2.5:7b` → **Testar** → **Salvar**.
3. O ponto verde indica que o PC respondeu.

Modelos com ferramentas que funcionam bem em 8 GB de vídeo: `qwen2.5:7b` (recomendado), `llama3.1:8b`.

## Recursos
Streaming com botão **Parar** · **Refazer** · **editar** a pergunta e refazer dali · Markdown seguro (listas, negrito, links, código com **Copiar**) ·
várias conversas (barra lateral / gaveta no celular) · tema claro/escuro · aviso amigável quando o PC está desligado.

## Limitações honestas
- A qualidade depende do modelo do PC: um 7–8B é bom para conversa e para usar as ferramentas, mas **bem abaixo de Claude/GPT/Grok** em raciocínio longo.
- Pesquisa na web pelo Ollama (função `web`, segredo `OLLAMA_API_KEY`; precisa estar logado no chat). Anexos: imagens (descritas por um modelo de visão do PC, padrão `gemma3:4b`), PDF, Word, Excel, PowerPoint, textos e códigos — lidos no navegador; dá para colar (Ctrl+V) e arrastar.
- O app do celular só alcança o PC com o **Tailscale ligado** no celular.

## Contas e idiomas

- **Calculadora exata (ferramenta `calcular`):** o cérebro é instruído a nunca fazer conta de cabeça. Ela cobre:
  - porcentagem;
  - potência e raiz;
  - trigonometria (em graus se escrever "graus");
  - log;
  - fatorial, combinação e arranjo com inteiros gigantes exatos;
  - MDC, MMC e mod;
  - média, mediana e desvio;
  - equações em x: exatas no 1º e no 2º grau (inclusive raízes complexas) e numéricas nas outras.

  Funciona até sem cérebro.
- **Idiomas:** responde no idioma em que você escrever e traduz quando pedir. O qwen2.5 vai bem em cerca de 30 idiomas. Em idiomas raros ele pode errar, e avisa.
