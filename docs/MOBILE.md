# Rafa Studio AI no celular (versão web / Vercel)

A versão mobile é o **mesmo editor**, compilado para rodar 100% no navegador, sem servidor:

| Desktop (Electron) | Celular / web (Vercel) |
|---|---|
| Projetos e mídia em pastas no disco | Projetos e mídia no **IndexedDB** do aparelho |
| Exportação com FFmpeg (libx264 + AAC) | Exportação com **WebCodecs** (H.264 do aparelho + AAC; Opus onde não há AAC) e muxer MP4 próprio |
| Análise de áudio com FFmpeg | Análise de áudio com Web Audio (mesmo resultado) |
| IA via serviço local | IA direto do navegador para OpenAI / Anthropic / Google / servidor compatível (chave salva só no aparelho) |
| "Mostrar na pasta" | **Baixar / compartilhar** (galeria, WhatsApp, TikTok…) |

Interface de toque: prévia em cima, timeline compacta (pinça = zoom), abas embaixo
(Cenas, Mídia, Texto, IA, Efeitos, Mais), painéis e Inspector em gavetas, alças maiores para o dedo.
Pode ser instalado na tela inicial (PWA) e abre offline.

## Publicar na Vercel (escolha um)

**A) Pelo GitHub (recomendado, atualiza sozinho a cada push)**
1. Crie um repositório e envie esta pasta (`git push`).
2. Em vercel.com → *Add New… → Project* → importe o repositório.
3. Não mude nada: o `vercel.json` já define instalação, build (`node scripts/build.mjs --target=browser`) e a pasta `dist-web`.
4. *Deploy*. O link `https://<projeto>.vercel.app` já funciona no celular.

**B) Pelo terminal, sem GitHub**
```bash
npm install
npm run build:web
npx vercel deploy dist-web --prod
```

## Testar localmente
```bash
npm run build:web
npx serve dist-web        # ou: python3 -m http.server -d dist-web
npm run test:mobile       # teste ponta a ponta em celular emulado (exporta e confere o MP4 com ffprobe)
```

## Compatibilidade
- **Android**: Chrome 94+ (recomendado). Exporta H.264 + AAC.
- **iPhone/iPad**: Safari 16.4+ (iOS 16.4+). Para não perder projetos, use *Compartilhar → Adicionar à Tela de Início*
  (o Safari pode limpar dados de sites não instalados após semanas sem uso).
- Navegadores sem WebCodecs editam normalmente, mas não exportam (o app avisa).

## Limitações honestas da versão web
- Sem FFmpeg: AVI/MKV não abrem (converta antes) e os formatos de plugin WebM/GIF ficam só no desktop.
- Narração offline (vozes do sistema) indisponível no navegador; use a voz da OpenAI ou grave sua voz.
- Ollama e Whisper local não são acessíveis de um site HTTPS.
- Exportação usa a CPU/GPU do aparelho: vídeos 1080×1920 de 30 s levam de ~30 s a alguns minutos, conforme o celular.
- Os projetos ficam no aparelho; para levar ao computador, exporte o vídeo (sincronização na nuvem não faz parte desta versão).
