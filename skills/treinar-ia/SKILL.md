---
name: treinar-ia
description: Use quando a pessoa perguntar como a IA aprende, como treinar/ajustar o modelo (LoRA, Modelfile, dataset), como avaliar se melhorou ou que modelo usar no hardware dela.
---

# Treinar e melhorar a IA (do jeito do Rafa)

## O que existe no Rafa AI
- **Aprendizado contínuo**: cada 👍/👎 (com motivo) vira dado. O painel mostra o que aprendeu.
- **Treino por exemplos** (painel → Treinos → Treinar): cria o modelo `rafa-ai` no Ollama com as preferências e respostas aprovadas. Rápido, roda em qualquer PC.
- **Treino LoRA**: ajusta pesos de verdade. Precisa de Python + PyTorch (ROCm no Linux para placas AMD) e de muitos 👍 (dezenas, melhor centenas).

## Dataset bom > modelo grande
- Qualidade: respostas que você realmente aprovaria. 100 exemplos bons valem mais que 1.000 médios.
- Variedade: perguntas diferentes, não 50 versões da mesma.
- Motivo no 👎: "muito longo", "errou a conta" — vira regra do que evitar.
- Separe uns 10% para avaliar (o treino LoRA do Rafa já faz isso: `eval_loss`).

## Lendo as métricas
- `loss` caindo = está aprendendo os exemplos. `eval_loss` subindo enquanto `loss` cai = decorando (overfitting) → menos épocas ou mais dados.
- **Aprovação** (painel) é a métrica que importa: % de 👍 nas últimas respostas. Compare antes/depois de trocar de modelo.

## Hardware da casa (8 GB de vídeo)
- Conversa: modelos 7–8B quantizados (qwen2.5:7b) cabem nos 8 GB.
- LoRA: modelos de 1–3B com LoRA rank 8–16 cabem; 7B exige técnicas de 4 bits (QLoRA), mais difíceis em placa AMD.
- Sem placa (i3, Oracle): só modelos 1.5–3B, para conversar, não treinar.

## Ao responder
Explique simples, com analogia se ajudar ("LoRA é como um adesivo de ajuste em cima do modelo"), e termine com o próximo passo prático no painel.
