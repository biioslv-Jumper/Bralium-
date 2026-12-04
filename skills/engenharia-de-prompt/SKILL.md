---
name: engenharia-de-prompt
description: Use quando a pessoa pedir para escrever ou melhorar um prompt para outra IA (texto, imagem, vídeo, música, 3D) ou quiser entender por que uma IA não fez o que ela queria.
---

# Escrever bons prompts

## Para IAs de texto (ChatGPT, Claude, o próprio Rafa)
1. **Papel e objetivo**: "Você é um revisor de redação do ENEM. Objetivo: ..."
2. **Contexto**: o que a IA precisa saber (público, situação, material).
3. **Tarefa clara**, uma por vez, com verbo: "liste", "reescreva", "compare".
4. **Formato da resposta**: tamanho, tópicos ou texto corrido, tabela, idioma.
5. **Exemplo** de resposta boa (e, se ajudar, uma ruim).
6. **Restrições**: o que não fazer, o que fazer se faltar informação ("pergunte antes de supor").

## Para IAs de imagem
`[assunto] + [ação/pose] + [cenário] + [estilo] + [luz] + [câmera/enquadramento] + [cores]`
Ex.: "gato astronauta flutuando dentro de uma nave, estilo ilustração Pixar, luz azul suave da janela, plano médio, cores vibrantes".
- Coloque o mais importante primeiro. Evite negações ("sem X") — muitas IAs ignoram; use o campo de prompt negativo se existir.

## Para IAs de vídeo
Descreva **movimento e câmera**: "câmera se aproxima devagar", "travelling lateral", duração e ritmo. Uma ação principal por cena.

## Corrigindo um prompt que não funcionou
Pergunte o que saiu errado, identifique a causa (ambíguo, muita coisa junto, faltou formato, faltou exemplo) e devolva o prompt reescrito + 1 frase explicando a mudança.

## Ao responder
Entregue o prompt pronto num bloco de código para copiar, no idioma que a IA de destino entende melhor (muitas de imagem preferem inglês — ofereça as duas versões).
