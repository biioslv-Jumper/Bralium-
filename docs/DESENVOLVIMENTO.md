# Desenvolvimento e testes

```bash
npm run build        # compila src/ → dist/ (esbuild, < 1 s)
npm run web          # servidor local + interface no navegador
npm start            # app desktop (Electron)
npm run test:unit    # 43 testes de unidade (modelo, animação, câmera, efeitos, IA, auto edição, templates…)
npm run test:e2e     # 6 suítes ponta a ponta no Chrome (Playwright), incluindo exportações reais
npm test             # tudo
```

## Suítes ponta a ponta
| Arquivo | Cobre |
|---|---|
| `tests/e2e.mjs` | Fase 1: criar projeto, importar, keyframes, texto, salvar/abrir, exportar MP4 |
| `tests/e2e-phase2.mjs` | Fase 2: keyframes avançados, alças, ímã, câmera, efeitos, partículas, transições, camadas |
| `tests/e2e-phase3.mjs` | Fase 3: vídeo, áudio, waveform, legendas, TTS, AVI, fila, exportação 1080p/vertical/quadrado/4K |
| `tests/e2e-ai.mjs` | Fases 4–6: Director, chat, providers (servidor simulado compatível com OpenAI) |
| `tests/e2e-phase789.mjs` | Fases 7–9: personagens, lip sync, referências, auto edição, Shorts, STT, templates, lote |
| `tests/e2e-phase1011.mjs` | Fases 10–11: configurações, atalhos, menus, plugins, logs, desempenho, migração, Estúdio IA |

Variáveis úteis: `RAFA_HOME` (pasta de dados), `RAFA_PORT`, `RAFA_FFMPEG`, `CHROME` (navegador dos testes), `RAFA_TTS_TEST=1` (gera um tom no lugar da voz — só para testes).

## Como adicionar…
- **um efeito**: `src/effects/registry.ts` (declaração) + `src/effects/apply.ts` (desenho) — ou um plugin.
- **uma operação de IA**: tipo em `src/ai/types.ts`, execução em `src/ai/executor.ts`, documentação em `src/ai/providers/llm.ts`.
- **um provider de IA**: `core/ai.js` (chamada) + `src/ai/providers/registry.ts` (descrição/campos).
- **uma versão do formato**: nova migração em `src/projects/migrations.ts`.
