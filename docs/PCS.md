# IA nos seus PCs (e no do seu amigo)

O Rafa Studio aprende o seu gosto sozinho (aba **Configurações → Aprendizado**). Os PCs entram para dar
**mais cérebro** (um modelo de texto rodando em casa, sem pagar API) e, depois, para **treinar** com os dados
que o app junta.

## Quem faz o quê

| PC | Hardware | Função |
|---|---|---|
| PC do amigo | Ryzen 5 5500 · RX 6600 8 GB · 16 GB | **Cérebro de texto**: Ollama com um modelo de 7–8B, sempre ligado |
| Seu PC principal | Ryzen 5 5500 · RX 7600 8 GB · 16 GB (ideal 32 GB) | **Imagens e treino**: gerar poses do personagem e treinar LoRA de madrugada |
| Xeon | RX 550 · 8 GB | **Render/exportação** pelo processador |
| i3 | 4 GB | backup dos projetos e vídeos |

## Passo 1 — Cérebro de texto (PC do amigo)

1. Instale o **Ubuntu 24.04** (recomendado para placas AMD) ou use Windows.
2. Instale o Ollama: `curl -fsSL https://ollama.com/install.sh | sh`
3. A RX 6600 não está na lista oficial do ROCm; no Linux, force o alvo compatível:
   ```bash
   sudo systemctl edit ollama
   # adicione:
   [Service]
   Environment="HSA_OVERRIDE_GFX_VERSION=10.3.0"
   Environment="OLLAMA_HOST=0.0.0.0"
   Environment="OLLAMA_ORIGINS=*"
   ```
   `sudo systemctl restart ollama`. (No Windows o Ollama usa Vulkan automaticamente.)
4. Baixe um modelo que cabe em 8 GB e responde bem em português: `ollama pull qwen2.5:7b`
5. Teste: `ollama run qwen2.5:7b "Diga oi"`

## Passo 2 — Ligar os PCs ao celular (Tailscale)

O app no celular roda em **HTTPS** (Vercel), então o PC também precisa de um endereço HTTPS.
O Tailscale faz isso de graça e sem abrir portas no roteador:

1. Crie uma conta em tailscale.com e instale o Tailscale **no PC do amigo e no seu celular** (mesma conta).
2. No painel do Tailscale (admin → DNS), ative **MagicDNS** e **HTTPS Certificates**.
3. No PC do amigo: `sudo tailscale serve --bg 11434`
   Ele mostra um endereço como `https://pc-amigo.seu-tailnet.ts.net`.
4. No app: **Configurações → IA → Ollama** → URL = esse endereço, Modelo = `qwen2.5:7b`.
   Depois escolha **Ollama** como IA de texto ativa.

Pronto: o AI Director e o chat passam a usar o modelo do PC, **com o seu perfil de preferências junto em cada pedido**.

## Passo 3 — Imagens e treino (seu PC com RX 7600)

- Instale o **ComfyUI** (Linux + ROCm) para gerar imagens com SD 1.5 / SDXL.
- Treino de LoRA do personagem: 20–40 imagens aprovadas → algumas horas de madrugada.
- Os dados do app (**Configurações → Aprendizado → Exportar dados de treino**, arquivo `.jsonl`) guardam
  cada pedido, o que a IA fez, a sua nota e as correções — é a base para treinar.

> A integração automática do app com o gerador de imagens e o treino noturno é a próxima etapa.

## Se não conectar

- "Failed to fetch" ou erro de CORS: confira o `OLLAMA_ORIGINS=*` e reinicie o Ollama.
- O celular precisa estar com o Tailscale **ligado**.
- Teste no navegador do celular: abrir `https://pc-amigo…ts.net/api/tags` deve listar os modelos.

## Dicas

- Combine com o seu amigo os horários (o PC gasta energia e esquenta quando a IA trabalha).
- Se o PC do amigo estiver desligado, o app avisa e usa o interpretador local — nada trava.
- **32 GB de RAM** no seu PC principal é o melhor upgrade para rodar imagem e texto juntos.
