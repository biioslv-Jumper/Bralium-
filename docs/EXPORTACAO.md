# Exportação e FFmpeg

- Formatos: **MP4 (H.264 + AAC 48 kHz, yuv420p, faststart)** e formatos de plugins (ex.: WebM VP9 + Opus, GIF).
- Presets: TikTok/Shorts/Reels (1080×1920), YouTube (1920×1080), Quadrado (1080×1080), YouTube 4K (3840×2160).
- Qualidade: Alta (CRF 18), Média (21), Rápida (24). Resolução cheia ou rascunho (metade).
- **Fila**: várias exportações em sequência, com progresso, tempo estimado, cancelar, abrir pasta e histórico.
- Como funciona: cada quadro é desenhado pelo mesmo motor da prévia, codificado em JPEG e enviado ao FFmpeg; o áudio é mixado (volumes, fades, keyframes) e juntado em uma 2ª passada.

## FFmpeg
O programa procura, nesta ordem: variável `RAFA_FFMPEG` → pacote `ffmpeg-static` (instalado pelo `npm install`) → `ffmpeg` do sistema.
- **Windows**: `npm install` resolve. Alternativa: `winget install Gyan.FFmpeg`.
- **macOS**: `brew install ffmpeg`. **Linux**: `sudo apt install ffmpeg`.
O painel **Sistema** e **Configurações → Diagnóstico** mostram se o FFmpeg foi encontrado e se tem H.264.
