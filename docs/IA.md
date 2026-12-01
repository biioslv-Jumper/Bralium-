# Configuração de IA

Abra **Configurações → IA**. Cada capacidade tem um provider ativo:

| Capacidade | Opções |
|---|---|
| Texto (AI Director, chat, roteiros de Shorts) | Interpretador local (padrão, offline), Ollama, OpenAI, Anthropic, Google, Personalizado |
| Imagem | OpenAI, Stability, Personalizado |
| Voz (TTS) | Vozes do sistema (padrão, offline), OpenAI |
| Transcrição (legendas automáticas) | Whisper local (whisper.cpp), OpenAI, Personalizado |

- **Interpretador local**: entende comandos em português por regras (veja os exemplos no chat). Não é IA generativa e não inventa fatos.
- **Ollama** (IA local, grátis): instale em https://ollama.com, rode `ollama pull llama3.1` e escolha "Ollama".
- **APIs**: cole a chave; ela fica no serviço local (no app desktop, criptografada pelo Windows/macOS) e nunca volta para a interface.
- **Personalizado**: qualquer servidor compatível com a API da OpenAI (LM Studio, vLLM, OpenRouter, Groq…).
- **Whisper local**: baixe o whisper.cpp e um modelo `ggml-*.bin`, e informe os dois caminhos.

## Segurança
A IA só gera **operações de projeto** (validadas; operações desconhecidas são descartadas). Cada ação da IA é um passo de desfazer e fica no histórico de IA. Operações fora do projeto (exportar arquivos) pedem confirmação (desligável em Configurações → Geral). A IA não executa comandos do sistema.

## Ainda sem provider
Geração de música, efeitos sonoros e vídeo: a arquitetura (capacidades `music`, `sfx`, `video`) existe, mas nenhum provider foi integrado.
