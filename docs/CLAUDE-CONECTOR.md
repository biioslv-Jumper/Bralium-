# Conector do Claude (etapa 5)

Permite que o Claude (no claude.ai, no app ou no Claude Code) use a sua ferramenta pelo protocolo MCP.

## Ligar

1. No painel → aba **Claude** → **Gerar link do conector**. Copie o link: ele funciona como senha e só aparece uma vez.
2. **claude.ai / app:** Configurações → Conectores → *Adicionar conector personalizado* → cole o link → Adicionar. Depois, na conversa, ative o "Rafa AI" no menu de ferramentas.
3. **Claude Code:** `claude mcp add --transport http rafa-ai <link>`

## O que o Claude consegue fazer

| Ferramenta | O que faz |
|---|---|
| `rafa_status` | Mostra os PCs online e offline, as tarefas, os treinos e a taxa de aprovação |
| `rafa_listar_tarefas` / `rafa_ver_tarefa` | Lista as tarefas e mostra detalhes, com links temporários (1 h) para os arquivos .glb/.png/.mp4 |
| `rafa_pedir_tarefa` | Pede 3D ou treino aos PCs. **A tarefa fica aguardando o seu Permitir no painel** |
| `rafa_aprendizado` / `rafa_treinos` | Mostra o que a IA aprendeu e quanto tempo treinou |
| `rafa_sugerir` / `rafa_registrar_mudanca` | Escreve nas abas Sugestões e Mudanças |
| `rafa_link_video` | Gera o link que abre o Rafa Studio já criando o vídeo |

## Segurança

- O Claude **não consegue aprovar tarefas** e **não roda comandos** nos PCs.
- No Supabase fica só o hash da chave. Dá para ter várias chaves, e o botão **Revogar** corta o acesso na hora.
- A chave de serviço do Supabase fica só dentro da Edge Function `mcp`.
