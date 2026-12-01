# Solução de problemas

| Problema | O que fazer |
|---|---|
| **"FFmpeg não encontrado"** | `npm install` de novo; ou instale o FFmpeg (ver EXPORTACAO.md); ou defina `RAFA_FFMPEG`. |
| `npm start` não abre a janela | Use `npm run web` e abra http://127.0.0.1:5177; envie a mensagem de erro do terminal. |
| Prévia lenta | Configurações → Desempenho → **Econômico**, ou prévia "baixa" na barra de reprodução. |
| Vídeo importado não abre | AVI/MKV/HEVC são convertidos automaticamente; se falhar, veja Configurações → Diagnóstico. |
| Sem narração | Windows: instale vozes em Configurações do Windows → Hora e idioma → Fala. Linux: `sudo apt install espeak-ng`. |
| Provider de IA falha | Configurações → IA → "Testar conexão". O Director/chat voltam ao interpretador local automaticamente. |
| Programa fechou sem salvar | Ao abrir de novo, aparece "Recuperar projeto". Projetos salvos também têm `.rafa.bak`. |
| Porta 5177 ocupada | `RAFA_PORT=5180 npm run web` |
| Relatar um problema | Configurações → Diagnóstico → **Copiar relatório** (inclui logs recentes, sem chaves de API). |
