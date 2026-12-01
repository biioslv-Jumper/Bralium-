# Rafa Studio AI — v0.1 (Fase 1)

Estúdio local de criação de vídeos e animações para TikTok, Shorts, Reels e YouTube.
Tudo roda no seu computador: sem API paga e sem internet (exceto para instalar as dependências uma vez).

## Como executar

Requisitos: **Node.js 20 ou mais novo** (https://nodejs.org).

```bash
cd rafa-studio-ai
npm install        # instala Electron, React, esbuild e o FFmpeg (ffmpeg-static)
npm start          # compila a interface e abre o aplicativo desktop
```

Modo alternativo, no navegador (mesmo editor, mesmo motor, usado nos testes):

```bash
npm run web        # abre em http://127.0.0.1:5177
```

Testes:

```bash
npm run test:unit  # modelo, keyframes, easing, cenas, corte
npm run test:e2e   # fluxo completo no Chrome, incluindo exportação MP4 real
```

## Onde ficam os arquivos

`~/RafaStudio/` (no Windows: `C:\Users\<você>\RafaStudio\`)

| Pasta | Conteúdo |
|---|---|
| `Projetos/` | `Nome.rafa` (projeto em JSON) + `Nome_assets/` (arquivos importados) |
| `Exportacoes/` | vídeos MP4 exportados |
| `.workspace/` | assets de projetos ainda não salvos |
| `.recovery/` | recuperação automática |
| `plugins/` | reservado para plugins (Fase 5) |

## O que já funciona (Fase 1)

- **Projetos:** novo (TikTok, Shorts, Reels, YouTube, Quadrado; 24/30/60 fps), abrir, salvar, salvar como, formato `.rafa`, salvamento automático com indicador "Salvo há X segundos" e recuperação após fechamento inesperado.
- **Cenas:** adicionar, duplicar, excluir, reordenar (arrastar ou setas), renomear, duração, cor de fundo, miniatura.
- **Assets:** importar PNG/JPG/WEBP/SVG/GIF/MP4/MOV/WEBM/MP3/WAV/OGG por botão ou arrastando para a janela; prévia, renomear, pastas, excluir, reutilizar a mesma imagem várias vezes.
- **Timeline:** régua, cursor, zoom (botões ou Ctrl+roda), rolagem, faixas de imagem e texto (criar, renomear, ocultar, bloquear, reordenar camadas, excluir), mover clipes (inclusive entre cenas e faixas), aparar pelas bordas, cortar (Ctrl+B), duplicar, excluir, ímã, losangos de keyframe clicáveis, duração da cena pela borda.
- **Keyframes:** posição X/Y, escala, rotação e opacidade, com curvas Linear, Ease In, Ease Out, Ease In Out, Cubic, Back e Elastic.
- **Prévia:** play/pause, início/fim, quadro a quadro, barra de tempo, contador de quadros, arrastar elementos direto na prévia (com ímã no centro), guias de área segura. Usa resolução reduzida para ficar fluida.
- **Texto:** fonte, tamanho, cor, negrito/itálico, alinhamento, contorno, sombra, caixa de fundo, quebra automática, 5 estilos prontos (incluindo um para legendas de Shorts/TikTok).
- **Animações de entrada/saída:** Fade, Slide (4 direções), Zoom, Pop, Bounce, Typewriter.
- **Exportação MP4:** H.264 + AAC, yuv420p, faststart; qualidade alta/média/rápida; resolução cheia ou rascunho; progresso real com tempo restante; cancelar; mostra onde o arquivo foi salvo e já toca o vídeo.
- **Desfazer/Refazer** de todas as edições (150 passos).
- **Recursos do sistema:** CPU, RAM, GPU, VRAM (quando detectável) e FFmpeg.

## Atalhos

| Tecla | Ação |
|---|---|
| Espaço | Play/Pause |
| Ctrl+S | Salvar |
| Ctrl+Z / Ctrl+Shift+Z | Desfazer / Refazer |
| Ctrl+E | Exportar |
| Ctrl+D | Duplicar |
| Ctrl+B | Cortar no cursor |
| Delete | Excluir |
| ← / → (Shift = 10) | Quadro anterior/próximo |
| Home / End | Início / fim |

## Arquitetura

```
electron/   main.js (janela, protocolo rafa://, diálogos), preload.js (ponte segura)
web/        server.js — modo navegador (mesma API via HTTP, só em 127.0.0.1)
core/       serviço local Node: projetos, assets, recuperação, FFmpeg, exportação, sistema
src/
  model/    tipos do projeto, operações puras (cenas, clipes, keyframes), easing
  engine/   render.ts — motor único usado pela prévia E pela exportação; cache de imagens
  store/    estado + histórico (desfazer/refazer) e ações do editor
  host/     interface entre a UI e o sistema (Electron IPC ou HTTP)
  export/   renderização quadro a quadro → FFmpeg
  ui/       React: TopBar, Sidebar, Preview, Timeline, Inspector, Modals
plugins/    reservado (Fase 5)
tests/      unit/ (node:test) e e2e.mjs (Playwright + Chrome)
```

Decisões principais:

- **Electron + React + TypeScript**, compilados com esbuild (build em menos de 1 s).
- **Canvas 2D** para prévia e exportação, com o mesmo código, então o que aparece na prévia é o que sai no MP4.
- **Exportação:** cada quadro é renderizado em tamanho cheio, codificado em JPEG (95%) e enviado por pipe ao FFmpeg, que gera H.264 (libx264) + faixa AAC silenciosa (algumas redes rejeitam vídeo sem áudio).
- **Posições** em pixels do quadro, com (0,0) no centro, o que facilita trocar o formato. Escala 100% = imagem cabendo no quadro.
- **Separação Editor / AI Director / AI Providers** prevista: o modelo é puro e serializável, então o futuro AI Director só precisará gerar/alterar esse JSON pelas mesmas funções de `src/model/project.ts`.

## Limitações conhecidas (Fase 1)

- Vídeo e áudio importados ficam no projeto e podem ser pré-visualizados no painel de Assets, mas **ainda não entram na timeline** (Fase 3).
- Fontes: usa as fontes instaladas no sistema; se uma fonte não existir, o navegador usa outra parecida.
- VRAM só é detectada em placas NVIDIA (nvidia-smi), via WMI no Windows ou system_profiler no macOS.
- O app desktop (Electron) foi escrito, mas os testes automáticos rodaram no modo navegador, que usa o mesmo serviço e a mesma interface.

## Solução de problemas

- **"FFmpeg não encontrado":** rode `npm install` de novo (instala `ffmpeg-static`), instale o FFmpeg no sistema, ou defina `RAFA_FFMPEG=C:\caminho\ffmpeg.exe`.
- **Mudar a pasta de dados:** defina a variável `RAFA_HOME`.
- **Porta 5177 ocupada (modo navegador):** `RAFA_PORT=5180 npm run web`.
