# Cérebro universal do Rafa AI

Faz o site da IA usar a **placa de vídeo deste PC** para todo mundo que entrar com um e-mail liberado, sem ninguém precisar colocar endereço.
Se o PC estiver desligado, a IA passa sozinha para a **nuvem do Ollama**.

## Instalar (uma vez)
1. Deixe o **Ollama** aberto, com o modelo baixado (ex.: `ollama pull qwen2.5:7b`).
2. Dê dois cliques em **`instalar-cerebro-universal.bat`**.
   - Na primeira vez, o Tailscale pode mostrar um link para **ativar o Funnel**: abra, ative e rode o arquivo de novo.
3. Vai abrir o Bloco de Notas com **2 segredos**. Cole os dois no Supabase em **Edge Functions → Secrets** (`PC_BRAIN_URL` e `PC_BRAIN_TOKEN`).
4. Pronto. Abra https://rafa-studio-ai.vercel.app/chat, toque em **Entrar** e converse.

## Segurança
- O Ollama continua fechado. Só o **porteiro** fica na internet, e ele exige a senha (`token.txt`) que só o Supabase conhece.
- O porteiro só deixa **conversar** e **listar modelos**. Não deixa baixar, apagar nem trocar modelos.
- No site, só usa quem **entrar com um e-mail liberado** (painel → e-mails liberados).
- Para trocar a senha: apague `token.txt`, rode o instalador de novo e atualize `PC_BRAIN_TOKEN` no Supabase.
- Para desligar: `tailscale funnel --https=10000 off` e feche a janela do porteiro.
