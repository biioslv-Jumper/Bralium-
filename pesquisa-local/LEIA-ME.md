# Pesquisa própria do Rafa AI (sem cota)

Roda no seu PC um **SearXNG**, um buscador que junta os resultados do Google, Bing, DuckDuckGo, Wikipedia e outros,
mais uma pequena **ponte** (`busca.js`) que o chat usa para pesquisar e para ler páginas.
Não tem chave nem limite de uso da sua parte.

> Honestidade: se a IA fizer centenas de pesquisas seguidas, o Google ou o Bing podem bloquear o seu IP por um tempo.
> O SearXNG continua respondendo com os outros buscadores. Para uso normal, isso não acontece.

## O que precisa
- **Docker Desktop** para Windows: https://www.docker.com/products/docker-desktop/ (instale, reinicie o PC e abra o Docker uma vez).
- O **Tailscale** que você já usa para o cérebro.

## Passo a passo (Windows)
1. Baixe esta pasta `pesquisa-local` (o GitHub tem um botão **Code → Download ZIP**; dentro do ZIP, use só esta pasta) e coloque em
   `C:\rafa\pesquisa-local`.
2. Abra `searxng\settings.yml` no Bloco de Notas e troque `TROQUE_ESTA_CHAVE_POR_QUALQUER_TEXTO_LONGO` por qualquer texto longo
   (ex.: letras e números misturados). Salve.
3. Abra o **PowerShell** nessa pasta e rode:
   ```
   cd C:\rafa\pesquisa-local
   docker compose up -d
   ```
   A primeira vez baixa as imagens (alguns minutos).
4. Teste no navegador do PC: http://localhost:8890/search?q=teste. Tem que aparecer um texto com `"results"`.
5. Libere para o chat pelo Tailscale (PowerShell **como administrador**):
   ```
   tailscale serve --bg --https=8443 8890
   ```
   O endereço fica: `https://SEU-PC.SEU-TAILNET.ts.net:8443` (o mesmo do cérebro, com `:8443` no fim).
6. No chat: botão do cérebro → **Pesquisa própria** → cole o endereço → **Testar pesquisa** → **Salvar**.

Pronto: a IA passa a pesquisar e ler páginas pelo seu PC. Se ele estiver desligado, ela volta a usar a pesquisa do Ollama.

## Ligar e desligar
- Os dois serviços voltam sozinhos quando o Docker abre (`restart: unless-stopped`). Deixe o Docker iniciar com o Windows.
- Desligar: `docker compose down` nesta pasta.
- Atualizar o SearXNG: `docker compose pull` e depois `docker compose up -d`.

## Segurança
- A ponte só fica acessível neste PC (`127.0.0.1:8890`) e, pelo Tailscale, nos seus aparelhos.
- Ela só abre endereços **públicos** da internet: recusa a sua rede de casa (192.168…, 10…, localhost), para ninguém usar a IA
  para fuçar o seu roteador ou outros PCs.
