# Arquitetura

```
electron/        Processo principal: janela, protocolo rafa://, diálogos, cofre de chaves (safeStorage)
web/server.js    Modo navegador: a mesma API do serviço local via HTTP (só 127.0.0.1)
core/            SERVIÇO LOCAL (Node)
  service.js       fachada usada pelo Electron (IPC) e pelo servidor web
  exporter.js      exportação em 2 passadas (quadros → vídeo; vídeo + mixagem → MP4/plugin)
  ffmpeg.js        localização do FFmpeg · media.js conversão, detecção de fala, energia do áudio
  tts.js           narração com as vozes do sistema · ai.js providers de IA (texto, imagem, TTS, STT)
  settings.js      configurações + chaves · library.js biblioteca · plugins.js carregamento/validação
  logs.js          logs em arquivo · system.js CPU/RAM/GPU/VRAM/disco
src/             INTERFACE E EDITOR (React + TypeScript, compilado com esbuild)
  model/           tipos do projeto (.rafa), operações puras (cenas, clipes, corte, mover)
  projects/        versionamento do formato e migrações (v1 → v2 → v3)
  animation/       propriedades animáveis e keyframes (clipes, câmera, efeitos, texto, volume)
  camera/          câmera virtual e presets · effects/ registro e aplicação de efeitos
  particles/       partículas determinísticas · text/ layout e desenho de texto
  engine/          motor de renderização (prévia = exportação), transições, legendas, mídia, cache
  audio/           mixagem (prévia e exportação), waveform, WAV
  subtitles/       tempos por palavra e SRT · characters/ personagens, lip sync, rig (FK/IK)
  autoedit/        edição automática · templates/ templates e gerador de Shorts
  ai/              AI DIRECTOR, CHAT, linguagem de comandos (ops), executor, contexto, providers
  plugins/         registro das contribuições de plugins
  export/          exportação quadro a quadro e fila
  store/           estado, histórico (desfazer/refazer) e ações
  ui/              componentes
  utils/           logs, desempenho, aparência, atalhos
plugins/         plugins que acompanham o programa (exemplo)
tests/           unit/ (node:test) e e2e-*.mjs (Playwright + Chrome)
docs/            esta documentação
```

## Princípios
- **Um motor de renderização** (`src/engine/render.ts`) para prévia e exportação: o que você vê é o que sai no MP4.
- **Projeto = JSON puro** e serializável; todas as alterações passam por `commit()` (histórico de desfazer).
- **EDITOR × AI DIRECTOR × AI PROVIDERS separados**: a IA gera *operações* (`src/ai/types.ts`) que o executor aplica com as mesmas funções do editor. Trocar de modelo não muda o editor.
- **Determinismo**: partículas, tremores e glitches são funções do tempo — seek, prévia e exportação dão o mesmo quadro.
- **Serviço local isolado**: a interface não acessa o disco diretamente; caminhos são autorizados por pasta/arquivo.

## Modelo de dados (.rafa v3)
```
Project
 ├── settings (formato, resolução, fps)       ├── tracks (camadas: tipo, ordem, opacidade, mesclagem, mudo)
 ├── scenes[]                                 ├── assets[] (+ referências visuais)
 │    ├── clips[] (imagem, texto, partículas, vídeo, áudio, legenda) — transform, keyframes, efeitos, animações
 │    ├── camera (transform + keyframes)      ├── characters[] (poses, expressões, rig)
 │    ├── effects[] (ajuste da cena)          ├── markers[] · aiHistory[]
 │    └── transition                          └── metadata (versão do app, histórico do formato, estatísticas)
```
