# Auditoria e evolução do Rafa AI — 16/12/2026

Base: os 5 materiais enviados (Prompt Mestre de 12 fases, Personal AI Core, Arquiteto Supremo, Auditar e Evoluir, modelos de prompt de imagem) cruzados com o código **e** com o que está de fato no ar (Supabase e Vercel). Regra seguida: **não reconstruir o que já funciona**.

## 1. Diagnóstico da IA original

O Rafa AI não é um chatbot simples: é um ecossistema com 6 partes que já conversam entre si.

| Parte | Onde | Tecnologia |
|---|---|---|
| Chat (cérebro no PC) | `src/chat` · `/chat` | React 19 + TS (esbuild), Ollama no PC via Tailscale (API OpenAI) |
| Rafa Studio (editor de vídeo com AI Director) | `src`, `core`, `electron` | React + Node + FFmpeg + Electron |
| Meet Flare (reuniões) | `src/meet` · `/meet` | LiveKit Cloud (SFU) + Supabase |
| Painel / aprendizado | `src/admin`, `src/learning` | Supabase (RLS por e-mail liberado) |
| Agente dos PCs | `pc-agent` + função `agent` | Node; tarefas com confirmação; gerador 3D procedural |
| Conector MCP (usar no Claude) | função `mcp` | MCP sobre HTTP, chave com hash |
| Nuvem | Supabase `kxpetzooilnriciwijmo` | Postgres + RLS, Auth, Storage, Edge Functions (Deno) |

**Modelos de IA integrados:** qualquer modelo do Ollama no PC (padrão `qwen2.5:7b`/`qwen3:8b`), reserva configurável, modelo de visão (`gemma3:4b`), busca do Ollama. Não há chave de IA paga no código.

## 2. Verificação do que está NO AR (não só no código)

| Item | Código | No ar | Situação |
|---|---|---|---|
| Lista `allowed_emails` | ✔ | **0 linhas** | **Crítico**: pesquisa, tarefas, avaliações e painel recusam todo mundo |
| Migração 004 (agente dos PCs) | ✔ | **não aplicada** | pareamento e tarefas dos PCs quebram em produção |
| Migração 005 (conector MCP) | ✔ | **não aplicada** | conector do Claude não funciona em produção |
| Função `ice-servers` | apagada | **ainda publicada** | sobra do Meet antigo; inofensiva, pode ser apagada no painel |
| `meet_get_room` (security definer, anônimo) | ✔ | aviso do Supabase | **intencional**: convidado sem conta precisa ver a sala (só devolve campos públicos) |
| Proteção contra senha vazada | — | desligada | ligar em Auth → Settings (recomendado) |
| Testes automatizados | 68 unitários + 14 suítes ponta a ponta | — | **todos passando** (lista no item 8) |

## 3. Ideias de cada material

| Material | Ideias aproveitáveis |
|---|---|
| Prompt Mestre (12 fases) | segurança por padrão, estados de carregamento/erro, LGPD (exportar/apagar), avaliação de IA, custos transparentes, regressão |
| Personal AI Core | memória de longo prazo (preferências, fatos, procedimentos, projetos), voz, visão, planejamento com estados, níveis de permissão 0–4, agentes especializados, fallback de modelo, diagnóstico |
| Arquiteto Supremo | autocrítica antes de entregar, comparar abordagens, explicitar riscos |
| Auditar e Evoluir | este processo (inventário → cruzamento → plano → implementação gradual → regressão → relatório) |
| Prompts de imagem | estrutura profissional de prompt (sujeito, composição, luz, regras anti-clichê, autoavaliação) |

## 4. Matriz: ideias × IA existente

| Funcionalidade | Origem | Situação antes | Problema | Melhoria | Prioridade |
|---|---|---|---|---|---|
| Liberação do dono | (auditoria) | Existente, **quebrada no ar** | tabela vazia | liberar o e-mail do dono | **P0** |
| Agente dos PCs / conector MCP | Core §7, §13 | Existente, **incompleta no ar** | migrações não aplicadas | aplicar 004/005 | **P0** |
| Chat com streaming, cancelar, refazer | Mestre F5 | Existente e funcional | — | preservar | — |
| Indicador "pensando / pesquisando / executando" | Mestre F5 | Existente e funcional | — | preservar | — |
| Ferramentas com confirmação humana | Mestre F5, Core §16 | Existente e funcional | — | preservar | — |
| Pesquisa na web com fontes | Core §12 | Existente, precisava melhorar | cota grátis | Ollama + pesquisa própria no PC (reserva sem cota) | feito |
| Anexos (imagem, PDF, Office, código) | Core §6, §15 | Existente (recém-feito) | — | preservar | — |
| **Memória de longo prazo** | Core §4, Mestre F5 | **Ausente** | a IA esquecia tudo entre conversas | tabela `memories` + ferramentas `lembrar/recordar/esquecer` + recuperação automática + painel | **P1** |
| **Voz** (falar e ouvir) | Core §8 | **Ausente** | — | microfone (reconhecimento do navegador) + leitura em voz alta | **P1** |
| **Cérebro reserva na nuvem** | Core §2 (fallback) | Incompleto (pedia servidor Oracle) | complicado e manual | função `cerebro` → nuvem do Ollama com a mesma chave | **P1** |
| Prompts de imagem | material 5 | Ausente | — | skill `prompts-de-imagem` | **P2** |
| Planejamento com estados (PLANNING, RUNNING…) | Core §3 | Parcial (até 6 rodadas de ferramentas) | sem plano explícito nem retomada | planejador + tarefas longas persistidas | P2 |
| Busca semântica (embeddings/pgvector) | Core §4 | Ausente | a busca atual é por palavras | embeddings com `nomic-embed-text` no PC + pgvector | P2 |
| Níveis de permissão 0–4 | Core §16 | Parcial (confirmação por tarefa) | sem configuração por ferramenta | política por ferramenta no painel | P2 |
| Painel de diagnóstico (modelos, PC, cota) | Core §19 | Parcial (ponto verde, testar) | — | página de saúde | P2 |
| Controle do computador (mouse/teclado) | Core §7 | Ausente | arriscado | só com execução supervisionada no agente do PC | P3 |
| Multiagentes especializados | Core §10 | Ausente | o modelo 7–8B do PC não comporta bem | depois de planejamento e memória semântica | P3 |
| Palavra de ativação / conversa contínua | Core §8 | Ausente | — | depois da voz básica | P3 |
| Reescrever em Python/FastAPI + Redis + Qdrant | Core §17 | — | **Incompatível**: trocaria a stack que funciona | **descartado** (regra "não mudar tecnologia por preferência") | — |
| PRD/12 fases com aprovação a cada fase | Mestre | — | o produto já existe | aproveitado só como checklist de qualidade | — |

## 5. O que foi implementado nesta rodada

**A. Correções**
- Banco: liberação do dono e migrações 004/005 preparadas numa atualização única (`supabase/migrations/004…006` + liberação do e-mail). **Pendente da sua aprovação** — o modo automático bloqueou a aplicação sem o seu "sim".
- `004_agente_pcs.sql` agora pode ser reaplicada sem erro (a inclusão no Realtime virou condicional).

**B/C. Novas capacidades**
1. **Memória de longo prazo** (`006_memoria.sql`, `src/chat/tools.ts`, `src/chat/Chat.tsx`)
   - Tipos: preferência, fato, procedimento, projeto, pesquisa. Cada registro guarda origem, fonte (link), confiança, uso, criação, atualização e validade.
   - **Sem duplicatas** (índice único por texto normalizado) e **cada pessoa só vê as próprias** (RLS).
   - Busca em português no Postgres (sem custo de IA); as preferências entram sempre.
   - Ferramentas `lembrar`, `recordar` e `esquecer`, mais recuperação automática a cada mensagem.
   - Painel "🧠 Memória da IA": procurar, ensinar à mão e apagar.
   - Recusa guardar senha, chave ou número de cartão.
2. **Voz** (`src/chat/voice.ts`)
   - Botão de microfone (pt-BR) que envia sozinho quando você para de falar; a resposta de uma pergunta falada é lida em voz alta.
   - Botão "🔈 Ouvir" em cada resposta e "Voz" no topo para ler tudo.
   - Falar de novo interrompe a leitura. Mensagens claras para microfone bloqueado ou sem internet.
3. **Cérebro reserva na nuvem do Ollama** (função `cerebro`)
   - Usa a mesma `OLLAMA_API_KEY` já cadastrada; a chave nunca vai para o navegador.
   - Só funciona para quem está logado e liberado, e os limites e erros aparecem em português.
   - Na tela do cérebro, o botão **"☁️ Usar a nuvem do Ollama"** configura a reserva; "Testar reserva" lista os modelos.
4. **Visão na nuvem** (função `visao`, baseada no `visionService.js`): imagens são vistas pela nuvem (padrão: `qwen3-vl:235b` da nuvem do Ollama com a `OLLAMA_API_KEY`; ou qualquer API compatível via `VISION_BASE_URL`/`VISION_API_KEY`/`VISION_MODEL`). Só PNG/JPEG/WEBP/GIF até 5 MB, com tempo limite. Se a nuvem falhar, o chat usa o modelo de visão do PC; se esse também faltar, usa o **olho embutido** (`src/chat/eye.ts`): Florence-2 rodando no próprio navegador via Transformers.js (WebGPU na placa de vídeo, ou WASM), sem login, sem PC e sem chave — baixa ~250 MB na 1ª vez e fica guardado.
5. **Skill `prompts-de-imagem`**: transforma os modelos de prompt enviados numa habilidade da IA, com estrutura, regras anti-clichê, autoavaliação e exemplo (a biblioteca nas raízes).

## 6. Pendente (próximas rodadas)
- **P0 — aplicar a atualização do banco** (precisa do seu "pode aplicar").
- P2 — planejador de tarefas com estados e retomada; busca semântica com embeddings; permissões por ferramenta; página de diagnóstico.
- P3 — controle supervisionado do computador pelo agente do PC; agentes especializados; palavra de ativação.
- Limpeza: apagar a função `ice-servers` e ligar a proteção de senha vazada (painel do Supabase).

## 7. Riscos e limites honestos
- A memória é **por palavras**: "placa de vídeo" acha "RX 7600" só se a memória tiver essas palavras. A busca semântica (P2) resolve.
- A voz usa o reconhecimento do navegador: funciona no Chrome e no Edge (no Chrome passa pelo serviço de voz do Google) e não funciona no Firefox.
- O modelo do PC (7–8B) é bem mais fraco que os grandes: ele pode escolher não usar uma ferramenta. As instruções e a recuperação de chamadas escritas no texto reduzem isso, mas não zeram.
- A nuvem do Ollama no plano grátis tem limite de uso.

## 8. Testes (regressão completa nesta rodada)

| Suíte | Resultado |
|---|---|
| Unitários (68: IA, aprendizado, LiveKit, calculadora, modelo, fases, skills, web, **cérebro**) | ✔ todos |
| e2e editor (fases 1–11), aprendizado, nuvem, mobile | ✔ todos |
| e2e Meet Flare | ✔ todos |
| e2e chat (+ **memória**, **voz**, anexos, pesquisa, chinês, ferramenta escrita no texto) | ✔ todos |
| e2e agente, conector MCP, 3D | ✔ todos |

## 9. Antes × depois

| Área | Antes | Depois | Resultado |
|---|---|---|---|
| Acesso do dono | ninguém liberado no ar | e-mail do dono liberado (ao aprovar) | pesquisa, tarefas e painel voltam a funcionar |
| Memória | esquecia tudo entre conversas | memória de longo prazo com painel | lembra preferências, fatos e pesquisas |
| Voz | só texto | fala e ouve em português | conversa sem digitar |
| Reserva | servidor Oracle manual | nuvem do Ollama com um clique | responde com o PC desligado |
| Pesquisa | só cota grátis | Ollama + pesquisa própria sem cota | não fica sem pesquisar |
| Prompts de imagem | — | skill profissional | prompts melhores para geradores |
| Ver imagens | precisava do gemma3:4b no PC | nuvem → PC → olho embutido no navegador | sempre consegue ver, até sem login e sem PC (+ análise instantânea por Canvas: cores hex, silhueta, contornos) |
