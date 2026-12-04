# Skills do Rafa AI

Skills são instruções especializadas no formato aberto **Agent Skills**: uma pasta com um `SKILL.md` que tem `name`, `description` e as instruções. O cérebro do chat vê só a lista curta. Quando o pedido combina com uma skill, ele chama `usar_skill` e segue as instruções completas. Precisam do cérebro ligado (PC ou reserva).

## Skills que vêm com o Rafa (pasta `skills/`)

| Skill | Para quê |
|---|---|
| `modelagem-3d` | Escolher entre 3D na hora, 3D no PC (com vídeo) ou Blender; montar o pedido; abrir o .glb |
| `blender-python` | Scripts do Blender completos para criar modelos sob medida e exportar .glb |
| `personagem-3d-animado` | Esqueleto, pesos, ciclos de andar/voar/pular/acenar, exportar com animação |
| `assets-para-jogos` | Limite de polígonos, PBR, LOD, exportar para Godot, Unity, Unreal e Roblox |
| `prompts-3d-por-ia` | Preparar imagem e prompt para geradores 3D por IA (TRELLIS, Hunyuan3D, Meshy, Tripo) |
| `treinar-ia` | Dataset, LoRA, métricas (loss, aprovação), modelo certo para o hardware |
| `engenharia-de-prompt` | Prompts para IAs de texto, imagem e vídeo; corrigir prompt que não funcionou |
| `roteiro-de-video` | Gancho, cenas e texto, e depois cria no Rafa Studio |
| `matematica-passo-a-passo` | Problemas com enunciado, usando a calculadora exata |
| `programacao` | Escrever, explicar e corrigir código |

Para criar uma skill nova do Rafa: crie `skills/<nome>/SKILL.md`, com o `name` igual ao nome da pasta. O build coloca ela no chat sozinho.

## Instalar do GitHub

No chat → botão **Skills** → cole o link da pasta da skill (ou do `SKILL.md`) → **Instalar**. Por exemplo, as skills do repositório `anthropics/skills`. Também dá para desligar e remover cada skill.

Limitações:
- Só as instruções são usadas. Skills que dependem de rodar scripts (Python e outros) não executam nada; o cérebro só lê o texto.
- As skills instaladas ficam salvas neste aparelho.
- Instale só skills de quem você confia, porque elas viram instruções para a IA.
