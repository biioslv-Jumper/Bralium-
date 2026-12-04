---
name: prompts-3d-por-ia
description: Use quando a pessoa quiser gerar um 3D detalhado por IA (texto-para-3D ou imagem-para-3D, ex.: TRELLIS, Hunyuan3D, Meshy, Tripo) ou preparar uma imagem de referência para isso.
---

# Gerar 3D detalhado com IA

O gerador do Rafa faz formas simples. Para algo detalhado (personagem de desenho, objeto real, mascote), use um gerador 3D por IA. Existem opções abertas (TRELLIS, Hunyuan3D — precisam de placa NVIDIA com 16 GB+ ou rodar na nuvem) e serviços prontos (Meshy, Tripo — têm planos grátis limitados). Confira o preço/termos atuais antes de indicar.

## Imagem-para-3D (dá o melhor resultado)
A imagem de referência decide tudo:
- **Um só objeto**, inteiro no quadro, centralizado, sem cortar pés/pontas.
- **Vista frontal ou 3/4**, câmera na altura do meio do objeto, sem perspectiva exagerada.
- **Fundo liso** (branco ou cinza claro), sem sombra forte no chão.
- **Luz suave e uniforme**, sem reflexos fortes.
- Personagem em **pose T ou A** (braços abertos) se for animar depois.
- Resolução boa (1024 px+), sem marca d'água.

## Texto-para-3D: estrutura do prompt
`[objeto principal], [estilo], [materiais e cores], [detalhes importantes], [pose/forma], fundo neutro`
Ex.: "dragão filhote fofo, estilo cartoon 3D, escamas vermelhas e barriga creme, asas abertas pequenas, chifres curtos, pose sentada, fundo neutro".
- Evite cenas com muitas coisas — gere uma por vez.
- Diga o estilo: "low-poly", "cartoon 3D", "realista", "miniatura de brinquedo".
- Peça "pose T" para personagens que vão ser animados.

## Depois de gerar
1. Baixe em .glb.
2. Abra no Blender: confira escala, origem e número de triângulos (skill `assets-para-jogos`).
3. Se for animar um humanoide: Mixamo (rig automático) → exporta .fbx com animação.
4. Pode reduzir polígonos com o modificador Decimate.

## Direitos
Não gere personagens famosos/marcas de terceiros. Para uso comercial, confira a licença do gerador usado.
