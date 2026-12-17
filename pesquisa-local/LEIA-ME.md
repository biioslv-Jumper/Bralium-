# Pesquisa própria do Rafa AI (sem cota)

Uma pequena **ponte** (`busca.js`) roda no seu PC e o chat usa ela para pesquisar e para ler páginas.
Não tem chave nem limite de uso da sua parte.

> Honestidade: se a IA fizer centenas de pesquisas seguidas, o Google ou o Bing (ou o DuckDuckGo) podem bloquear o seu IP por um tempo.
> No modo direto, espere alguns minutos; com o SearXNG, ele continua com os outros buscadores. Para uso normal, isso não acontece.

## Opção A — sem Docker (mais simples, não precisa mexer na BIOS)
Pesquisa no **DuckDuckGo** (e no **Bing**, se o DuckDuckGo não responder) e na **Wikipédia** direto do seu PC. Só precisa do **Node.js**.

**Atalho:** `instalar-tudo.bat` faz os passos 1, 3, 5 e o início automático de uma vez. `reiniciar-busca.bat` reinicia a pesquisa depois de atualizar o `busca.js`.

O chat usa primeiro a pesquisa do Ollama (melhor qualidade) e passa para esta sozinho quando a cota acaba ou dá erro. Para **ler páginas**, usa esta primeiro (sem limite).

1. Instale o **Node.js LTS**: https://nodejs.org (botão LTS → instalar com tudo padrão).
2. Extraia esta pasta em `C:\rafa\pesquisa-local`.
3. Dê dois cliques em **`iniciar-busca.bat`**. Abre uma janela preta escrita *"pronto em http://localhost:8890 — modo direto"*.
   Deixe essa janela aberta (pode minimizar).
4. Teste no navegador do PC: http://localhost:8890/search?q=teste. Tem que aparecer um texto com `"results"`.
5. No PowerShell **como administrador**:
   ```
   tailscale serve --bg --https=8443 8890
   ```
6. No chat: botão do cérebro → **Pesquisa própria** → `https://SEU-PC.SEU-TAILNET.ts.net:8443` → **Testar pesquisa** → **Salvar**.

**Abrir sozinho quando o PC ligar:** aperte `Windows + R`, digite `shell:startup`, Enter, e coloque ali um **atalho** do
`iniciar-busca.bat` (botão direito no arquivo → Criar atalho → arraste o atalho para essa pasta).

## Opção B — com Docker (SearXNG, junta mais buscadores)
Precisa da **virtualização ligada na BIOS** (SVM Mode nos Ryzen) e do **Docker Desktop**.

1. Extraia esta pasta em `C:\rafa\pesquisa-local`.
2. Abra `searxng\settings.yml` no Bloco de Notas e troque `TROQUE_ESTA_CHAVE_POR_QUALQUER_TEXTO_LONGO` por qualquer texto longo. Salve.
3. No PowerShell, nesta pasta: `docker compose up -d` (a primeira vez baixa as imagens).
4. Siga os passos 4 a 6 da opção A (não precisa do `iniciar-busca.bat`).

Use **só uma** das opções (as duas usam a porta 8890).

## Ligar e desligar
- Opção A: fechar a janela preta desliga; abrir o `iniciar-busca.bat` liga.
- Opção B: os serviços voltam sozinhos quando o Docker abre. Desligar: `docker compose down`. Atualizar: `docker compose pull` e `docker compose up -d`.

## Segurança
- A ponte só fica acessível neste PC (`localhost:8890`) e, pelo Tailscale, nos seus aparelhos.
- Ela só abre endereços **públicos** da internet: recusa a sua rede de casa (192.168…, 10…, localhost), para ninguém usar a IA
  para fuçar o seu roteador ou outros PCs.
