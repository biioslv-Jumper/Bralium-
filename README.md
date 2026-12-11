# Rafa Studio AI 1.0

Estúdio local de criação de vídeos e animações para **TikTok, YouTube Shorts, Instagram Reels e YouTube** — editor com timeline, keyframes, câmera virtual, efeitos, partículas, áudio, legendas, personagens, AI Director, chat que edita o projeto, gerador de Shorts, edição automática, templates e produção em lote. Tudo roda no seu computador; IA externa é opcional.

```bash
npm install     # uma vez (baixa Electron, FFmpeg e dependências)
npm start       # app desktop
npm run web     # alternativa no navegador: http://127.0.0.1:5177
npm test        # testes de unidade + ponta a ponta
```

## Documentação
- [Instalação e execução](docs/INSTALACAO.md) · [Arquitetura](docs/ARQUITETURA.md) · [Desenvolvimento e testes](docs/DESENVOLVIMENTO.md)
- [Exportação e FFmpeg](docs/EXPORTACAO.md) · [Configuração de IA](docs/IA.md) · [Plugins](docs/PLUGINS.md) · [Solução de problemas](docs/TROUBLESHOOTING.md)

## O que tem em cada fase
| Fase | Recursos |
|---|---|
| 1 | Projetos `.rafa`, cenas, assets, timeline, prévia, keyframes, texto, exportação MP4, desfazer, salvamento automático |
| 2 | Keyframes de tudo (mover/copiar/colar/duplicar), 8 curvas, alças na prévia com ímã e alinhamento, câmera virtual + presets, 10 efeitos animáveis, partículas, transições, texto avançado, camadas |
| 3 | Áudio (música/voz/efeitos/ambiente, waveform, fades, volume), vídeo (corte, velocidade, reverso, crop), legendas animadas e sincronizadas, SRT, narração TTS, gravação de voz, fila de exportação, 4K |
| 4–6 | AI Director, chat que edita o projeto, providers (Local, Ollama, OpenAI, Anthropic, Google, Stability, compatível com OpenAI, Whisper) |
| 7–9 | Personagens (poses, expressões, animações, lip sync, biblioteca), referências visuais, rig FK/IK (base), gerador de Shorts, legendas por reconhecimento de fala, edição automática, 10 templates + templates do usuário, produção em lote |
| 10–11 | Configurações completas, temas, atalhos configuráveis, menus, notificações, logs e diagnóstico, plugins validados, formato v3 com migração e backup, modos de desempenho, **Modo Estúdio IA** |

## Limitações conhecidas
- Sem provider de LLM, o Director e o chat usam um **interpretador local por regras** (entende pedidos de edição comuns; não é IA generativa).
- Geração de música, efeitos sonoros e vídeo por IA: arquitetura pronta, sem provider integrado.
- Rig com ossos: matemática FK/IK pronta; desenho de personagens recortados por osso ainda não.
- Lip sync pelo volume da fala (não por fonemas). Durante transições a cena anterior fica congelada no último quadro.
- O app desktop (Electron) e o instalador do Windows não puderam ser executados no ambiente de desenvolvimento; todos os testes automáticos rodam no modo navegador, que usa a mesma interface e o mesmo serviço local.

## Versão celular (web / Vercel)

O mesmo editor roda no navegador do celular, sem servidor: projetos no aparelho, exportação MP4 com WebCodecs, interface de toque e instalação na tela inicial. Veja [docs/MOBILE.md](docs/MOBILE.md) para publicar na Vercel em poucos cliques.

## Aprendizado e IA nos seus PCs

O app aprende o seu gosto com as notas 👍/👎 e com as correções que você faz depois da IA (Configurações → Aprendizado). Para rodar a IA de texto num PC da sua casa e treinar com os seus dados, veja [docs/PCS.md](docs/PCS.md).

## Nuvem e painel de administração

Supabase (login só para e-mails liberados) + painel em `/admin.html` com o que a IA aprendeu, mudanças, tempo de treino, sugestões e tarefas dos PCs. Veja [docs/NUVEM.md](docs/NUVEM.md).

## Meet Flare (reuniões de vídeo)

*Conecte. Colabore. Compartilhe.* Vídeo, áudio, tela, chat, mão levantada, reações e moderação, com o servidor de mídia LiveKit (SFU): `/meet`. Arquitetura, configuração, testes e o plano por etapas em [docs/MEET.md](docs/MEET.md).

## Rafa AI (chat)

Chat estilo ChatGPT com o cérebro no seu PC (Ollama), streaming e ferramentas (vídeo, reunião, tarefas nos PCs com confirmação): `/chat`. Veja [docs/CHAT.md](docs/CHAT.md).
