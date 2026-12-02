# Nuvem (Supabase) e painel de administração

## 1. Projeto no Supabase
1. Crie um projeto (região São Paulo) em supabase.com.
2. **SQL Editor** → rode, em ordem, `supabase/migrations/001_rafa_ai.sql` e `002_funcoes_privadas.sql`.
3. Libere os e-mails que podem entrar (você e seu amigo):
   ```sql
   insert into public.allowed_emails (email) values ('voce@email.com'), ('amigo@email.com');
   ```

## 2. Login por e-mail
- **Authentication → URL Configuration**: Site URL = `https://rafa-studio-ai.vercel.app`
  e, em Redirect URLs, adicione `https://rafa-studio-ai.vercel.app/**`.
- **Authentication → Email Templates → Magic Link**: inclua o código para entrar pelo app desktop:
  `Seu código: {{ .Token }}` (o link continua funcionando no celular).

## 3. Conectar
- **Rafa Studio** → Configurações → **Nuvem e painel** → URL + chave pública (Project Settings → API) → e-mail → código.
- **Painel**: `https://rafa-studio-ai.vercel.app/admin.html` (mesma URL/chave, mesmo login).
- Opcional: na Vercel, defina `RAFA_SUPABASE_URL` e `RAFA_SUPABASE_KEY` para não precisar digitar a URL/chave.

## O que o painel mostra
| Aba | Conteúdo |
|---|---|
| Visão geral | ações de IA, aprovação, preferências ativas, **tempo total de treino**, aparelhos online, atividade de 14 dias |
| Aprendizado | o que a IA aprendeu, **histórico de mudanças** do aprendizado, últimas ações avaliadas |
| Treinos | cada treino nos PCs: modelo, PC, **duração**, exemplos usados, resultado (loss) |
| Mudanças | linha do tempo (app, modelo, treino, PCs, deploys + o que a IA aprendeu/esqueceu) |
| Sugestões | sugestões automáticas (motivos repetidos, aprovação baixa, pronto para treinar, PC sem sinal, tarefas falhando) |
| PCs e tarefas | aparelhos conectados e fila de tarefas — o que for arriscado espera você tocar em **Permitir** |

Segurança: as tabelas usam RLS — só e-mails em `allowed_emails` leem ou gravam qualquer coisa.
A chave pública pode ficar no app; nunca coloque a chave `service_role` no app ou no painel.
