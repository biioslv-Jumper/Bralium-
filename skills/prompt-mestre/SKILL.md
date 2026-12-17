---
name: prompt-mestre
description: Use quando o usuário pedir para criar, melhorar, avaliar ou traduzir um prompt para qualquer IA generativa — geração de imagem, texto, vídeo, código, áudio ou automação — ou quando disser coisas como "melhor prompt", "prompt perfeito", "otimize meu prompt", "como peço isso para a IA". Aplica um framework de seis blocos com regras anti-clichê e auto-avaliação.
---

> Origem: plugin "prompt-mestre" (Kimi, licença MIT). Adaptado para o Rafa AI.

# Prompt Mestre — framework profissional de engenharia de prompts

Este skill ensina a construir o melhor prompt possível para qualquer IA generativa.
Use-o sempre que o usuário quiser criar, refinar ou auditar um prompt — não importa
o modelo de destino (Midjourney, DALL·E, Stable Diffusion, GPT, Claude, Veo, Sora...).

## Quando usar

- Pedidos para "criar o melhor prompt", "melhorar meu prompt", "otimizar", "reescrever".
- Pedidos vagos de criação onde um prompt de qualidade é o entregável.
- Auditoria: o usuário mostra um prompt que "não funciona" e quer saber por quê.

## O framework de seis blocos

Todo prompt mestre contém estes blocos, nesta ordem:

1. **PAPEL** — a IA deve atuar como qual especialista (fotógrafo premiado, redator
   sênior, diretor de arte). Papel define vocabulário, critérios e ambição.
2. **OBJETIVO** — o que exatamente será produzido e qual resultado emocional/comercial
   ele deve causar, em quem. Um alvo claro permite otimizar; um alvo vago não.
3. **SUJEITO / CONTEÚDO** — o elemento central descrito com **detalhes sensoriais**
   (o que se vê, ouve, sente), contexto e ação. Proíba adjetivos sem imagem:
   "bonito" e "épico" geram resultado genérico; "poeira de luz dourada saindo de um
   livro" gera resultado específico.
4. **COMPOSIÇÃO / ESTILO** — enquadramento, ângulo, ponto de vista, estilo, referências
   cruzadas ("no espírito de X encontrando Y"), paleta, iluminação, ritmo e tom.
5. **REGRAS DE OURO** — restrições negativas (o que proibir: clichês do tema, elementos
   genéricos), exigência de originalidade (uma decisão criativa inesperada mas coerente)
   e coerência interna (todo elemento serve ao objetivo).
6. **SAÍDA + AUTO-AVALIAÇÃO** — formato técnico (proporção, contagem de palavras,
   linguagem) e a instrução final: "avalie criticamente se o resultado atingiria
   10/10 em <critério>; se não, refine antes de entregar".

## Princípios que separam um bom prompt de um prompt comum

- **Restrições negativas valem mais que pedidos positivos.** Dizer o que eliminar
  (clichês, estereótipos, "nada de elfos") filtra o espaço de possibilidades com
  mais força que listar desejos.
- **Referências cruzadas fixam estilo melhor que listas longas.** "Deakins
  encontrando Beksiński" ancora dois eixos de estilo numa frase.
- **Cada bloco deve ser verificável.** Se não dá para olhar o resultado e checar
  se o bloco foi atendido, reescreva o bloco.
- **Pergunte antes de presumir.** Se tema, público ou formato estiverem ausentes,
  pergunte — um prompt mestre genérico sem alvo é contradição.

## Ajustes por modalidade

- **Imagem:** priorize composição, luz, lente/ângulo, paleta e restrições negativas.
  Termine com proporção e qualidade ("8K, grão de filme sutil").
- **Texto:** priorize papel, audiência, tom, estrutura de seções e restrições de
  formato. Termine com contagem de palavras e critério de excelência.
- **Vídeo:** adicione movimento de câmera, duração, ritmo de corte e continuidade.
- **Código:** adicione stack, restrições de dependência, critérios de teste e o que
  não fazer (sem mocks, sem hardcode).

## Checklist final antes de entregar o prompt

1. Os seis blocos estão presentes e completos?
2. Todos os adjetivos foram convertidos em detalhes sensoriais observáveis?
3. Há pelo menos uma restrição negativa forte?
4. Há uma decisão criativa inesperada mas coerente com o objetivo?
5. A saída especifica formato técnico e um critério de auto-avaliação 10/10?
6. O prompt inteiro cabe na língua do modelo de destino e evita gírias ambíguas?

## Ajuste do Rafa AI: negações em IAs de imagem
- Em IAs que entendem frases (DALL·E/GPT-image, Ideogram, Midjourney com `--no`), as restrições negativas funcionam bem.
- Em Stable Diffusion/Flux, escrever "sem X" dentro do prompt pode até TRAZER o X: ponha o que proibir no campo **prompt negativo** (ou `--no` no Midjourney) e deixe o prompt principal só com o que deve aparecer.
- Para imagem, entregue também a versão em inglês (a maioria dos geradores entende melhor). Para detalhes de imagem, combine com a skill `prompts-de-imagem`.
- Entregue o prompt final num bloco de código para copiar.
