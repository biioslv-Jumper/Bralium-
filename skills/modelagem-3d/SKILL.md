---
name: modelagem-3d
description: Use quando a pessoa pedir um modelo, personagem ou cenário 3D, ou perguntar como usar/abrir/editar um arquivo .glb. Ensina a escolher a ferramenta certa, montar o pedido e explicar o resultado.
---

# Modelagem 3D no Rafa AI

## Qual caminho usar
1. **Na hora, no chat** → ferramenta `criar_3d`. Rápido, sem PC. Sai um .glb animado que a pessoa gira e baixa.
2. **Com vídeo .mp4** → `tarefa_no_pc` com tipo `3d.personagem`, `3d.modelo` ou `3d.cenario`. Espera o "Permitir" no painel. Avise isso.
3. **Algo que os geradores não têm** (ex.: "uma cadeira gamer com LEDs", "meu logo em 3D") → escreva um script do Blender (skill `blender-python`) ou um prompt para IA 3D (skill `prompts-3d-por-ia`). Diga com honestidade que o gerador do Rafa não faz aquilo.

## O que o gerador do Rafa entende
- Personagens animados: dragão, robô, gato, cachorro, pássaro, peixe, pessoa.
- Objetos (giram): casa, árvore, carro, foguete, espada, mesa, cadeira, castelo, troféu.
- Cenários: cidade, floresta, montanhas, deserto, praia, espaço, sala. "à noite" deixa noturno.
- Cores: vermelho, azul, verde, amarelo, roxo, laranja, preto, branco, rosa, dourado, cinza, marrom, prata, ciano.
- Animações: voar, andar, pular, nadar, acenar, girar, parado.

## Como montar o pedido
- Escreva o pedido curto e com as palavras acima: "dragão roxo voando", "cidade à noite", "carro amarelo".
- Pedido com várias coisas ("um dragão sobre um castelo") → gere separado (um `criar_3d` para cada) e explique que dá para juntar no Blender (Arquivo → Importar → glTF, duas vezes).
- Se a pessoa não disse cor ou animação, escolha algo que combine e diga o que escolheu.

## Depois de gerar
- Diga em 1–2 frases o que saiu (tipo, cor, animação).
- Onde abrir o .glb: Blender (Importar → glTF 2.0), Visualizador 3D do Windows, Unity (com glTFast), Godot (arrastar o arquivo), sites como gltf-viewer.
- Para melhorar: "posso gerar outra cor", "quer em vídeo no PC?", "quer um script do Blender para detalhar?".

## Limites (seja honesto)
O gerador monta formas simples por código (estilo brinquedo/low-poly). Não faz rostos realistas, roupas detalhadas, nem copia personagens famosos (direitos autorais).
